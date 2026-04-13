<template>
  <div class="weekly-calendar">
    <VueCal
      active-view="week"
      :events="calEvents"
      :selected-date="parsedDate"
      :hide-view-selector="true"
      :disable-views="['years', 'year', 'month']"
      :time="true"
      :time-from="7 * 60"
      :time-to="21 * 60"
      :time-step="30"
      :transitions="true"
      locale="en"
      @cell-click="onCellClick"
      @event-focus="onEventClick"
    >
      <template #event="{ event }">
        <div class="flex flex-col gap-0.5 px-1.5 py-1 h-full overflow-hidden">
          <div class="flex items-center gap-1 min-w-0">
            <span
              class="w-1.5 h-1.5 rounded-full shrink-0"
              :style="{ backgroundColor: event._session?.service_color || 'currentColor' }"
            />
            <span class="text-[11px] font-semibold truncate leading-tight">{{ event.title }}</span>
          </div>
          <span class="text-[10px] opacity-70 leading-tight">{{ formatTime(event.start) }} – {{ formatTime(event.end) }}</span>
          <span v-if="event._session?.assigned_staff_name" class="text-[10px] opacity-50 truncate leading-tight">{{ event._session.assigned_staff_name }}</span>
        </div>
      </template>
    </VueCal>
  </div>
</template>

<script setup>
/**
 * WeeklyCalendar — vue-cal wrapper for weekly view.
 * Maps sessions to vue-cal events with service color coding.
 *
 * Validates: Requirements 11.1, 11.6
 */
import VueCal from 'vue-cal'
import 'vue-cal/dist/vuecal.css'

const props = defineProps({
  sessions: { type: Array, default: () => [] },
  selectedDate: { type: String, default: '' },
})

const emit = defineEmits(['select-date', 'select-event'])

const SERVICE_COLORS = [
  'service-color-0',
  'service-color-1',
  'service-color-2',
  'service-color-3',
  'service-color-4',
  'service-color-5',
  'service-color-6',
]

const parsedDate = computed(() => props.selectedDate || '')

const calEvents = computed(() => {
  const colorMap = new Map()
  let colorIdx = 0

  return props.sessions.map((session) => {
    const serviceId = session.service_id || ''
    if (!colorMap.has(serviceId)) {
      colorMap.set(serviceId, SERVICE_COLORS[colorIdx % SERVICE_COLORS.length])
      colorIdx++
    }

    const baseDate = session.timestamp
      ? new Date(Number(session.timestamp))
      : new Date(session.created_at)

    const start = parseSessionTime(baseDate, session.start_time)
    const end = parseSessionTime(baseDate, session.end_time) || new Date(start.getTime() + 60 * 60 * 1000)

    return {
      start,
      end,
      title: session.service_name || 'Session',
      class: colorMap.get(serviceId),
      content: '',
      _session: session,
    }
  })
})

function parseSessionTime(baseDate, timeStr) {
  if (!timeStr) return null
  if (timeStr.length > 10) {
    const d = new Date(timeStr)
    if (!isNaN(d.getTime())) return d
  }
  const [h, m] = timeStr.split(':').map(Number)
  const d = new Date(baseDate)
  d.setHours(h || 0, m || 0, 0, 0)
  return d
}

function formatTime(date) {
  if (!(date instanceof Date)) return ''
  return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false })
}

function onCellClick(date) {
  if (date instanceof Date) {
    emit('select-date', date.toISOString().slice(0, 10))
  }
}

function onEventClick(event) {
  if (event._session) {
    emit('select-event', event._session)
  }
}
</script>
