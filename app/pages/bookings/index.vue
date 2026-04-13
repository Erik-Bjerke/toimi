<template>
  <div :class="isListMode ? 'space-y-4' : ''">
    <!-- ═══ LIST & COMPACT modes: LineDayPicker + session cards ═══ -->
    <template v-if="isListMode">
      <CalendarLineDayPicker
        :day-counts="dayCounts"
        :selected-date="selectedDate"
        :sticky-header="stickyCalendar"
        @select="onDateSelect"
      />

      <!-- Loading -->
      <div v-if="loading" class="flex justify-center py-12" aria-live="polite">
        <span class="loading loading-spinner loading-md text-primary" />
      </div>

      <!-- Empty state -->
      <div v-else-if="!groupedSessions.length" class="card bg-base-100 shadow-sm mx-3" aria-live="polite">
        <div class="card-body items-center text-center py-12">
          <div class="w-12 h-12 rounded-full bg-base-200 flex items-center justify-center mb-2">
            <Icon name="heroicons:calendar-days" class="w-6 h-6 text-base-content/30" />
          </div>
          <p class="text-sm text-base-content/50">No sessions for this date.</p>
        </div>
      </div>

      <!-- Session cards grouped by date -->
      <div v-else class="space-y-4 px-3" aria-live="polite">
        <div v-for="group in groupedSessions" :key="group.date">
          <h3 class="text-xs font-semibold text-base-content/50 uppercase tracking-wider mb-2">{{ formatDate(group.date) }}</h3>
          <div class="space-y-2">
            <template v-if="viewMode === 'compact'">
              <BookingCompactBookingCard
                v-for="s in group.sessions"
                :key="s.id"
                :session="s"
                @click="goToSession"
              />
            </template>
            <template v-else>
              <BookingCard
                v-for="s in group.sessions"
                :key="s.id"
                :session="s"
                @click="goToSession"
              />
            </template>
          </div>
        </div>
      </div>
    </template>

    <!-- ═══ CALENDAR mode: full vue-cal with all views ═══ -->
    <CalendarView
      v-else
      :sessions="calendarSessions"
      :selected-date="selectedDate"
      initial-view="month"
      @select-date="onDateSelect"
      @select-event="goToSession"
      @view-change="onCalendarViewChange"
    />
  </div>
</template>

<script setup>
/**
 * Bookings page — 3 view modes:
 *   - List: LineDayPicker + full BookingCards
 *   - Compact: LineDayPicker + CompactBookingCards
 *   - Calendar: vue-cal with day/days/week/month/year views
 */
definePageMeta({
  layout: 'default',
  middleware: ['auth'],
})

const router = useRouter()

const {
  calendarSessions,
  selectedDate,
  viewMode,
  loading,
  fetchCalendarData,
  setViewMode,
  setSelectedDate,
} = useCalendar()

const { dayCounts, fetchDayCounts, dateRange } = useLineDayPicker()
const { setContextualControls } = useSidebar()
const { services, fetchServices } = useServices()
const { canAccess, PERMISSIONS } = usePermissions()

const canView = computed(() => canAccess(PERMISSIONS.BOOKINGS.VIEW))

// Filter state
const staffFilter = ref('')
const serviceFilter = ref('')
const showCancelled = ref(false)
const stickyCalendar = ref(true)

// Refetch data when company changes
useCompanyReactive(() => {
  if (canView.value) {
    loadData()
    fetchServices()
  }
})

const isListMode = computed(() => viewMode.value === 'list' || viewMode.value === 'compact')

/** Group sessions by date for list views */
const groupedSessions = computed(() => {
  const filtered = calendarSessions.value.filter((s) => {
    if (!showCancelled.value && s.status === 'cancelled') return false
    if (staffFilter.value && s.assigned_staff !== staffFilter.value) return false
    if (serviceFilter.value && s.service_id !== serviceFilter.value) return false
    return true
  })

  const groups = {}
  for (const s of filtered) {
    const date = s.date || (s.start_time ? s.start_time.slice(0, 10) : selectedDate.value)
    if (!groups[date]) groups[date] = { date, sessions: [] }
    groups[date].sessions.push(s)
  }
  return Object.values(groups).sort((a, b) => a.date.localeCompare(b.date))
})

function onDateSelect(date) {
  setSelectedDate(date)
  loadData()
}

function goToSession(session) {
  router.push(`/bookings/${session.id}`)
}

function formatDate(dateStr) {
  if (!dateStr) return ''
  return new Date(dateStr + 'T00:00:00').toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
}

const calendarSubView = ref('month')

async function loadData() {
  const d = new Date(selectedDate.value)
  let start, end

  if (viewMode.value === 'calendar') {
    // Fetch range based on the active vue-cal sub-view
    if (calendarSubView.value === 'year' || calendarSubView.value === 'years') {
      start = new Date(d.getFullYear(), 0, 1)
      end = new Date(d.getFullYear(), 11, 31)
    } else if (calendarSubView.value === 'month') {
      start = new Date(d.getFullYear(), d.getMonth() - 1, 1)
      end = new Date(d.getFullYear(), d.getMonth() + 2, 0)
    } else if (calendarSubView.value === 'week' || calendarSubView.value === 'days') {
      const day = d.getDay()
      start = new Date(d)
      start.setDate(start.getDate() - day - 7)
      end = new Date(d)
      end.setDate(end.getDate() + (6 - day) + 7)
    } else {
      // day view
      start = new Date(d)
      start.setDate(start.getDate() - 1)
      end = new Date(d)
      end.setDate(end.getDate() + 1)
    }
  } else {
    // List/compact — line day picker range
    start = new Date(d)
    start.setDate(start.getDate() - 1)
    end = new Date(d)
    end.setDate(end.getDate() + 30)
  }

  await fetchCalendarData(
    start.toISOString().slice(0, 10),
    end.toISOString().slice(0, 10),
    {
      staffId: staffFilter.value || undefined,
      serviceId: serviceFilter.value || undefined,
    }
  )
}

function onCalendarViewChange(view) {
  calendarSubView.value = view
  loadData()
}

// Sidebar contextual controls
onMounted(async () => {
  await fetchServices()

  setContextualControls([
    {
      id: 'view-mode',
      label: 'View Mode',
      type: 'select',
      value: viewMode.value,
      options: [
        { label: 'List', value: 'list' },
        { label: 'Compact', value: 'compact' },
        { label: 'Calendar', value: 'calendar' },
      ],
      onChange: (val) => setViewMode(val),
    },
    {
      id: 'staff-filter',
      label: 'Staff',
      type: 'select',
      value: '',
      options: [{ label: 'All Staff', value: '' }],
      onChange: (val) => { staffFilter.value = val; loadData() },
    },
    {
      id: 'service-filter',
      label: 'Service',
      type: 'select',
      value: '',
      options: [
        { label: 'All Services', value: '' },
        ...services.value.map((s) => ({ label: s.name, value: s.id })),
      ],
      onChange: (val) => { serviceFilter.value = val; loadData() },
    },
    {
      id: 'show-cancelled',
      label: 'Show Cancelled',
      type: 'toggle',
      value: showCancelled.value,
      onChange: (val) => { showCancelled.value = val },
    },
    {
      id: 'sticky-calendar',
      label: 'Sticky Day Picker',
      type: 'toggle',
      value: stickyCalendar.value,
      onChange: (val) => { stickyCalendar.value = val },
    },
  ])

  // Initial data load
  if (isListMode.value) {
    await fetchDayCounts(dateRange.value.start, dateRange.value.end)
  }
  await loadData()
})

onBeforeUnmount(() => {
  const { clearContextualControls } = useSidebar()
  clearContextualControls()
})

// Reload when date, view mode, or filters change
watch([selectedDate, viewMode, staffFilter, serviceFilter], () => {
  loadData()
})

// Fetch day counts when switching to list mode
watch(isListMode, async (isList) => {
  if (isList) {
    await fetchDayCounts(dateRange.value.start, dateRange.value.end)
  }
})
</script>
