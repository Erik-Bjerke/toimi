<template>
  <div class="calendar-view">
    <VueCal
      :active-view="activeView"
      :events="calEvents"
      :selected-date="selectedDate"
      :hide-view-selector="false"
      :time="showTime"
      :time-from="6 * 60"
      :time-to="22 * 60"
      :time-step="30"
      events-on-month-view="short"
      :transitions="true"
      :locale="vuecalEn"
      @cell-click="onCellClick"
      @event-focus="onEventClick"
      @view-change="onViewChange"
    >
      <template #event="{ event }">
        <!-- Time-based views (day/days/week): detailed event card -->
        <div v-if="showTime" class="flex flex-col gap-0.5 px-1.5 py-1 h-full overflow-hidden">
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

        <!-- Non-time views (month/year): compact pill -->
        <div v-else class="flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] leading-tight truncate cursor-pointer" :class="event._colorClass">
          <span
            class="w-1.5 h-1.5 rounded-full shrink-0"
            :style="{ backgroundColor: event._session?.service_color || 'currentColor' }"
          />
          <span class="font-medium truncate">{{ event.title }}</span>
          <span v-if="event._timeLabel" class="opacity-60 ml-auto shrink-0">{{ event._timeLabel }}</span>
        </div>
      </template>
    </VueCal>
  </div>
</template>

<script setup>
/**
 * CalendarView — unified vue-cal wrapper for all calendar views.
 * Events are visible in every view: day, days, week, month, year.
 */
import VueCal from 'vue-cal'
import 'vue-cal/dist/vuecal.css'
import vuecalEn from 'vue-cal/dist/i18n/en.es.js'

const props = defineProps({
  sessions: { type: Array, default: () => [] },
  selectedDate: { type: String, default: '' },
  initialView: { type: String, default: 'month' },
})

const emit = defineEmits(['select-date', 'select-event', 'view-change'])

const activeView = ref(props.initialView)

watch(() => props.initialView, (v) => { activeView.value = v })

const showTime = computed(() => ['day', 'days', 'week'].includes(activeView.value))

const COLOR_CLASSES = [
  'bg-primary/12 text-primary',
  'bg-secondary/12 text-secondary',
  'bg-accent/12 text-accent',
  'bg-info/12 text-info',
  'bg-success/12 text-success',
  'bg-warning/12 text-warning',
  'bg-error/12 text-error',
]

const SERVICE_CSS_COLORS = [
  'service-color-0',
  'service-color-1',
  'service-color-2',
  'service-color-3',
  'service-color-4',
  'service-color-5',
  'service-color-6',
]

const calEvents = computed(() => {
  const colorMap = new Map()
  const cssColorMap = new Map()
  let colorIdx = 0

  return props.sessions.map((session) => {
    const serviceId = session.service_id || ''
    if (!colorMap.has(serviceId)) {
      colorMap.set(serviceId, COLOR_CLASSES[colorIdx % COLOR_CLASSES.length])
      cssColorMap.set(serviceId, SERVICE_CSS_COLORS[colorIdx % SERVICE_CSS_COLORS.length])
      colorIdx++
    }

    const baseDate = session.timestamp
      ? new Date(Number(session.timestamp))
      : new Date(session.created_at)

    const start = parseSessionTime(baseDate, session.start_time)
    const end = parseSessionTime(baseDate, session.end_time) || new Date(start.getTime() + 60 * 60 * 1000)

    const timeLabel = session.start_time ? session.start_time.slice(0, 5) : ''

    return {
      start,
      end,
      title: session.service_name || 'Session',
      class: cssColorMap.get(serviceId),
      content: '',
      _colorClass: colorMap.get(serviceId),
      _session: session,
      _timeLabel: timeLabel,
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

function onViewChange(view) {
  activeView.value = view.view
  emit('view-change', view.view)
}
</script>
