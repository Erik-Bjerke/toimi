<template>
  <div class="monthly-calendar">
    <VueCal
      active-view="month"
      :events="calEvents"
      :selected-date="parsedDate"
      :hide-view-selector="true"
      :disable-views="['years', 'year', 'week', 'day']"
      :events-on-month-view="true"
      :time="false"
      :transitions="true"
      locale="en"
      xsmall
      @cell-click="onCellClick"
      @event-focus="onEventClick"
    />
  </div>
</template>

<script setup>
/**
 * MonthlyCalendar — vue-cal wrapper for monthly grid view.
 * Maps sessions to vue-cal events with service color coding.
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

/** @type {string[]} */
const SERVICE_COLORS = [
  'bg-primary/20 text-primary',
  'bg-secondary/20 text-secondary',
  'bg-accent/20 text-accent',
  'bg-info/20 text-info',
  'bg-success/20 text-success',
  'bg-warning/20 text-warning',
  'bg-error/20 text-error',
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
  // If it's already a full ISO string or parseable datetime, use it directly
  if (timeStr.length > 10) {
    const d = new Date(timeStr)
    if (!isNaN(d.getTime())) return d
  }
  // Time-only string like "08:00" — combine with base date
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

