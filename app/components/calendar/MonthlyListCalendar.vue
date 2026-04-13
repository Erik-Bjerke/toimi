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
        <div
          class="flex items-center gap-1.5 px-1.5 py-1 rounded text-[11px] leading-tight cursor-pointer"
          :class="event._colorClass"
        >
          <span
            class="w-2 h-2 rounded-full shrink-0"
            :style="{ backgroundColor: event._session?.service_color || 'currentColor' }"
          />
          <span class="font-medium truncate">{{ event.title }}</span>
          <span v-if="event._timeLabel" class="opacity-60 text-[10px]">{{ event._timeLabel }}</span>
          <span v-if="event._resourceCount" class="opacity-50 text-[10px] ml-auto">{{ event._resourceCount }}r</span>
        </div>
      </template>
    </VueCal>
  </div>
</template>

<script setup>
/**
 * MonthlyListCalendar — vue-cal wrapper for monthly list view.
 * Shows events as compact styled items within each day cell.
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
  'bg-primary/10 text-primary',
  'bg-secondary/10 text-secondary',
  'bg-accent/10 text-accent',
  'bg-info/10 text-info',
  'bg-success/10 text-success',
  'bg-warning/10 text-warning',
  'bg-error/10 text-error',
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

    const timeLabel = session.start_time ? session.start_time.slice(0, 5) : ''
    const resourceCount = session.resources?.length || 0

    return {
      start,
      end,
      title: session.service_name || 'Session',
      class: '',
      content: '',
      _colorClass: colorMap.get(serviceId),
      _session: session,
      _timeLabel: timeLabel,
      _resourceCount: resourceCount,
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
