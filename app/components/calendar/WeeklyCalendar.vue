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
    />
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
  /** Array of session objects */
  sessions: { type: Array, default: () => [] },
  /** Selected date as ISO string (YYYY-MM-DD) */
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

const parsedDate = computed(() => {
  if (!props.selectedDate) return ''
  return props.selectedDate
})

/**
 * Map sessions to vue-cal event format.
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

    const start = session.start_time
      ? new Date(session.start_time)
      : new Date(session.created_at)
    const end = session.end_time
      ? new Date(session.end_time)
      : new Date(start.getTime() + 60 * 60 * 1000)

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

