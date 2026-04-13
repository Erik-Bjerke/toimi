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
    >
      <template #event="{ event }">
        <div
          class="flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] leading-tight truncate cursor-pointer"
          :class="event._colorClass"
        >
          <span
            class="w-1.5 h-1.5 rounded-full shrink-0"
            :style="{ backgroundColor: event._session?.service_color || 'currentColor' }"
          />
          <span class="font-medium truncate">{{ event.title }}</span>
          <span v-if="event._session?.status" class="opacity-60 ml-auto shrink-0">{{ shortStatus(event._session.status) }}</span>
        </div>
      </template>
    </VueCal>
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
  sessions: { type: Array, default: () => [] },
  selectedDate: { type: String, default: '' },
})

const emit = defineEmits(['select-date', 'select-event'])

const COLOR_CLASSES = [
  'bg-primary/15 text-primary',
  'bg-secondary/15 text-secondary',
  'bg-accent/15 text-accent',
  'bg-info/15 text-info',
  'bg-success/15 text-success',
  'bg-warning/15 text-warning',
  'bg-error/15 text-error',
]

const parsedDate = computed(() => props.selectedDate || '')

const calEvents = computed(() => {
  const colorMap = new Map()
  let colorIdx = 0

  return props.sessions.map((session) => {
    const serviceId = session.service_id || ''
    if (!colorMap.has(serviceId)) {
      colorMap.set(serviceId, COLOR_CLASSES[colorIdx % COLOR_CLASSES.length])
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
      class: '',
      content: '',
      _colorClass: colorMap.get(serviceId),
      _session: session,
    }
  })
})

const STATUS_SHORT = {
  scheduled: 'Sched',
  in_progress: 'Active',
  completed: 'Done',
  cancelled: 'Canc',
  dropped_off: 'Drop',
  collected: 'Coll',
  checked_in: 'In',
  checked_out: 'Out',
}

function shortStatus(status) {
  return STATUS_SHORT[status] || ''
}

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
