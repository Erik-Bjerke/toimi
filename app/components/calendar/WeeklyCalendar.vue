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

<style scoped>
.weekly-calendar :deep(.vuecal) {
  @apply rounded-lg border border-base-300 bg-base-100;
  min-height: 500px;
}
.weekly-calendar :deep(.vuecal__title-bar) {
  @apply bg-base-200 text-base-content;
}
.weekly-calendar :deep(.vuecal__cell--today) {
  @apply bg-primary/5;
}
.weekly-calendar :deep(.vuecal__cell--selected) {
  @apply bg-primary/10;
}
.weekly-calendar :deep(.service-color-0) { background-color: oklch(var(--p) / 0.2); color: oklch(var(--p)); }
.weekly-calendar :deep(.service-color-1) { background-color: oklch(var(--s) / 0.2); color: oklch(var(--s)); }
.weekly-calendar :deep(.service-color-2) { background-color: oklch(var(--a) / 0.2); color: oklch(var(--a)); }
.weekly-calendar :deep(.service-color-3) { background-color: oklch(var(--in) / 0.2); color: oklch(var(--in)); }
.weekly-calendar :deep(.service-color-4) { background-color: oklch(var(--su) / 0.2); color: oklch(var(--su)); }
.weekly-calendar :deep(.service-color-5) { background-color: oklch(var(--wa) / 0.2); color: oklch(var(--wa)); }
.weekly-calendar :deep(.service-color-6) { background-color: oklch(var(--er) / 0.2); color: oklch(var(--er)); }
</style>
