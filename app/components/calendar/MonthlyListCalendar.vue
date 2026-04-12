<template>
  <div class="monthly-list-calendar">
    <VueCal
      active-view="month"
      :events="calEvents"
      :selected-date="parsedDate"
      :hide-view-selector="true"
      :disable-views="['years', 'year', 'week', 'day']"
      :events-on-month-view="'short'"
      :time="false"
      :transitions="true"
      locale="en"
      xsmall
      @cell-click="onCellClick"
      @event-focus="onEventClick"
    >
      <template #event="{ event }">
        <div class="flex items-center gap-1 px-1 py-0.5 text-xs truncate">
          <span
            class="w-2 h-2 rounded-full shrink-0"
            :class="event.class"
          />
          <span class="truncate">{{ event.title }}</span>
        </div>
      </template>
    </VueCal>
  </div>
</template>

<script setup>
/**
 * MonthlyListCalendar — vue-cal wrapper for monthly list view.
 * Shows events as compact list items within each day cell.
 *
 * Validates: Requirements 11.1, 11.6
 */
import VueCal from 'vue-cal'
import 'vue-cal/dist/vuecal.css'

const props = defineProps({
  /** Array of session objects */
  sessions: { type: Array, default: () => [] },
  /** Selected date as ISO string (YYYY-MM-DD) */
  selectedDate: { type: String, default: '' },
})

const emit = defineEmits(['select-date', 'select-event'])

const SERVICE_DOT_COLORS = [
  'bg-primary',
  'bg-secondary',
  'bg-accent',
  'bg-info',
  'bg-success',
  'bg-warning',
  'bg-error',
]

const parsedDate = computed(() => {
  if (!props.selectedDate) return ''
  return props.selectedDate
})

/**
 * Map sessions to vue-cal event format.
 * Sessions store start_time/end_time as time-only strings (e.g. "08:00")
 * and the actual date as an epoch ms `timestamp`. We combine them to build
 * proper Date objects that vue-cal requires.
 * @returns {Array<{ start: Date, end: Date, title: string, class: string, content: string, _session: Object }>}
 */
const calEvents = computed(() => {
  const colorMap = new Map()
  let colorIdx = 0

  return props.sessions.map((session) => {
    const serviceId = session.service_id || ''
    if (!colorMap.has(serviceId)) {
      colorMap.set(serviceId, SERVICE_DOT_COLORS[colorIdx % SERVICE_DOT_COLORS.length])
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
      content: session.status || '',
      _session: session,
    }
  })
})

/**
 * Combine a base date with a time-only string like "08:00" or "14:30".
 * Falls back to the base date if the time string is missing or already a full datetime.
 */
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

/**
 * Handle cell click — emit selected date.
 * @param {Date} date
 */
function onCellClick(date) {
  if (date instanceof Date) {
    emit('select-date', date.toISOString().slice(0, 10))
  }
}

/**
 * Handle event click — emit selected session.
 * @param {Object} event
 */
function onEventClick(event) {
  if (event._session) {
    emit('select-event', event._session)
  }
}
</script>
