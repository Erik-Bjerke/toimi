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
.monthly-list-calendar :deep(.vuecal) {
  @apply rounded-lg border border-base-300 bg-base-100;
}
.monthly-list-calendar :deep(.vuecal__title-bar) {
  @apply bg-base-200 text-base-content;
}
.monthly-list-calendar :deep(.vuecal__cell--today) {
  @apply bg-primary/10;
}
.monthly-list-calendar :deep(.vuecal__cell--selected) {
  @apply bg-primary/20;
}
.monthly-list-calendar :deep(.vuecal__event) {
  @apply cursor-pointer;
}
</style>
