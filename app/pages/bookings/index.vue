<template>
  <div class="space-y-4">
    <!-- Calendar header for default/compact modes -->
    <template v-if="isLineCalendarMode">
      <CalendarLineCalendar
        :day-counts="dayCounts"
        :selected-date="selectedDate"
        :sticky-header="stickyCalendar"
        @select="onDateSelect"
      />

      <!-- Session cards grouped by date -->
      <div v-if="loading" class="flex justify-center py-8" aria-live="polite">
        <span class="loading loading-spinner loading-md" />
      </div>

      <div v-else-if="!groupedSessions.length" class="text-center py-8 text-base-content/60" aria-live="polite">
        No sessions for this date.
      </div>

      <div v-else class="space-y-4 px-3" aria-live="polite">
        <div v-for="group in groupedSessions" :key="group.date">
          <h3 class="text-sm font-semibold text-base-content/70 mb-2">{{ formatDate(group.date) }}</h3>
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

    <!-- Monthly calendar -->
    <CalendarMonthlyCalendar
      v-else-if="viewMode === 'monthly'"
      :sessions="calendarSessions"
      :selected-date="selectedDate"
      @select-date="onDateSelect"
      @select-event="goToSession"
    />

    <!-- Monthly list calendar -->
    <CalendarMonthlyListCalendar
      v-else-if="viewMode === 'monthlyList'"
      :sessions="calendarSessions"
      :selected-date="selectedDate"
      @select-date="onDateSelect"
      @select-event="goToSession"
    />

    <!-- Weekly calendar -->
    <CalendarWeeklyCalendar
      v-else-if="viewMode === 'weekly'"
      :sessions="calendarSessions"
      :selected-date="selectedDate"
      @select-date="onDateSelect"
      @select-event="goToSession"
    />
  </div>
</template>

<script setup>
/**
 * Bookings calendar view page.
 * Delegates to calendar components based on viewMode.
 * Sidebar contextual controls: view switcher, filters, toggles.
 *
 * Validates: Requirements 11.1, 11.2, 11.5, 11.6, 11.7, 11.20, 28.9, 28.12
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

const { dayCounts, fetchDayCounts, dateRange } = useLineCalendar()
const { setContextualControls } = useSidebar()
const { services, fetchServices } = useServices()

// Filter state
const staffFilter = ref('')
const serviceFilter = ref('')
const showCancelled = ref(false)
const autoTag = ref(false)
const stickyHeader = ref(true)
const stickyCalendar = ref(true)

const isLineCalendarMode = computed(() =>
  viewMode.value === 'default' || viewMode.value === 'compact'
)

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

async function loadData() {
  const d = new Date(selectedDate.value)
  let start, end

  if (viewMode.value === 'monthly' || viewMode.value === 'monthlyList') {
    // Fetch the entire month (plus a few buffer days for edge display)
    start = new Date(d.getFullYear(), d.getMonth(), 1)
    start.setDate(start.getDate() - 7)
    end = new Date(d.getFullYear(), d.getMonth() + 1, 0)
    end.setDate(end.getDate() + 7)
  } else if (viewMode.value === 'weekly') {
    // Fetch the full week around the selected date
    const day = d.getDay()
    start = new Date(d)
    start.setDate(start.getDate() - day)
    end = new Date(start)
    end.setDate(end.getDate() + 6)
  } else {
    // Default / compact — line calendar range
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

// Set up sidebar contextual controls
onMounted(async () => {
  await fetchServices()

  setContextualControls([
    {
      id: 'view-mode',
      label: 'View Mode',
      type: 'select',
      value: viewMode.value,
      options: [
        { label: 'Default', value: 'default' },
        { label: 'Compact', value: 'compact' },
        { label: 'Monthly', value: 'monthly' },
        { label: 'Monthly List', value: 'monthlyList' },
        { label: 'Weekly', value: 'weekly' },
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
      id: 'auto-tag',
      label: 'Auto-tag Assign',
      type: 'toggle',
      value: autoTag.value,
      onChange: (val) => { autoTag.value = val },
    },
    {
      id: 'sticky-header',
      label: 'Sticky Header',
      type: 'toggle',
      value: stickyHeader.value,
      onChange: (val) => { stickyHeader.value = val },
    },
    {
      id: 'sticky-calendar',
      label: 'Sticky Calendar',
      type: 'toggle',
      value: stickyCalendar.value,
      onChange: (val) => { stickyCalendar.value = val },
    },
  ])

  // Initial data load
  await fetchDayCounts(dateRange.value.start, dateRange.value.end)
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
</script>
