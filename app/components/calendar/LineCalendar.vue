<template>
  <CalendarStickyHeader :enabled="stickyHeader">
    <div class="bg-base-100 border-b border-base-300">
      <!-- Date picker toggle row -->
      <div class="flex items-center justify-between px-3 py-2">
        <span class="text-sm font-medium text-base-content">
          {{ currentMonthLabel }}
        </span>
        <div class="relative">
          <button
            class="btn btn-ghost btn-sm btn-square"
            aria-label="Pick a date"
            @click="toggleDatePicker"
          >
            <Icon name="lucide:calendar-search" class="w-4 h-4" />
          </button>
          <input
            ref="dateInputRef"
            type="date"
            class="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
            :value="selectedDate"
            @change="onDatePickerChange"
          />
        </div>
      </div>

      <!-- Scrollable day strip -->
      <div
        ref="scrollContainerRef"
        role="listbox"
        aria-label="Calendar days"
        :aria-activedescendant="selectedDate ? `day-${selectedDate}` : undefined"
        class="flex overflow-x-auto scrollbar-none select-none"
        @wheel.passive="onWheel"
        @mousedown="onMouseDown"
        @touchstart.passive="onTouchStart"
      >
        <!-- Left buffer spacer -->
        <div :style="{ minWidth: leftSpacerWidth + 'px', flexShrink: 0 }" />

        <!-- Visible day cells -->
        <button
          v-for="day in visibleDays"
          :id="`day-${day.dateStr}`"
          :key="day.dateStr"
          role="option"
          :aria-selected="day.dateStr === selectedDate"
          :aria-label="`${day.weekday} ${day.dayNum}${day.count > 0 ? `, ${day.count} bookings` : ''}`"
          class="flex flex-col items-center justify-center shrink-0 py-2 px-1 transition-colors"
          :class="[
            day.dateStr === selectedDate
              ? 'bg-primary text-primary-content rounded-lg'
              : day.isToday
                ? 'bg-primary/10 text-primary'
                : 'text-base-content hover:bg-base-200',
          ]"
          :style="{ width: DAY_CELL_WIDTH + 'px' }"
          @click="onDayClick(day.dateStr)"
        >
          <span class="text-[10px] uppercase leading-tight">{{ day.weekday }}</span>
          <span class="text-sm font-semibold leading-tight">{{ day.dayNum }}</span>
          <span
            v-if="day.count > 0"
            class="badge badge-xs mt-0.5"
            :class="day.dateStr === selectedDate ? 'badge-primary-content' : 'badge-primary'"
          >
            {{ day.count }}
          </span>
        </button>

        <!-- Right buffer spacer -->
        <div :style="{ minWidth: rightSpacerWidth + 'px', flexShrink: 0 }" />
      </div>
    </div>
  </CalendarStickyHeader>
</template>

<script setup>
/**
 * LineCalendar — custom-built horizontal scrollable day strip.
 * REBUILT FROM SCRATCH (not a library).
 *
 * Features:
 * - Renders a horizontal strip of day cells (day number, weekday abbreviation, booking count badge)
 * - Scrollable via touch swipe/drag and mouse wheel
 * - 12-month range (6 months before and after current date)
 * - Virtual rendering (only render visible days + buffer)
 * - Selected day is highlighted
 * - Date picker toggle button with native date input
 * - Emits `select` event when a day is clicked
 * - Uses `useLineCalendar` composable for navigation
 * - Sticky header support via StickyHeader component
 *
 * Validates: Requirements 11.2, 11.3, 11.4, 11.5
 */

const props = defineProps({
  /** Map of date string (YYYY-MM-DD) to booking count */
  dayCounts: { type: Map, default: () => new Map() },
  /** Currently selected date as ISO string (YYYY-MM-DD) */
  selectedDate: { type: String, default: '' },
  /** Whether to enable sticky header positioning */
  stickyHeader: { type: Boolean, default: false },
})

const emit = defineEmits(['select'])

const { navigateToDate } = useLineCalendar()

/** Width of each day cell in pixels */
const DAY_CELL_WIDTH = 48
/** Number of buffer days to render outside the visible area */
const BUFFER_DAYS = 14

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const scrollContainerRef = ref(null)
const dateInputRef = ref(null)

// Compute the full 12-month range of days
/**
 * Format a Date to YYYY-MM-DD using local time (avoids UTC/DST duplicate issues).
 * @param {Date} d
 * @returns {string}
 */
function formatDateStr(d) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const today = new Date()
const todayStr = formatDateStr(today)

const rangeStart = new Date(today)
rangeStart.setMonth(rangeStart.getMonth() - 6)
rangeStart.setDate(1)

const rangeEnd = new Date(today)
rangeEnd.setMonth(rangeEnd.getMonth() + 6)
rangeEnd.setDate(0) // last day of the month

/** Total number of days in the range */
const totalDays = computed(() => {
  const diffMs = rangeEnd.getTime() - rangeStart.getTime()
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24)) + 1
})

/** Total scrollable width */
const totalWidth = computed(() => totalDays.value * DAY_CELL_WIDTH)

/**
 * Convert a day index to a Date object.
 * @param {number} index
 * @returns {Date}
 */
function indexToDate(index) {
  const d = new Date(rangeStart)
  d.setDate(d.getDate() + index)
  return d
}

/**
 * Convert a date string to a day index.
 * @param {string} dateStr - YYYY-MM-DD
 * @returns {number}
 */
function dateToIndex(dateStr) {
  const d = new Date(dateStr + 'T00:00:00')
  const diffMs = d.getTime() - rangeStart.getTime()
  return Math.round(diffMs / (1000 * 60 * 60 * 24))
}

// Virtual rendering state
const scrollLeft = ref(0)
const containerWidth = ref(400)

const visibleRange = computed(() => {
  const startIdx = Math.max(0, Math.floor(scrollLeft.value / DAY_CELL_WIDTH) - BUFFER_DAYS)
  const visibleCount = Math.ceil(containerWidth.value / DAY_CELL_WIDTH) + BUFFER_DAYS * 2
  const endIdx = Math.min(totalDays.value - 1, startIdx + visibleCount)
  return { startIdx, endIdx }
})

const leftSpacerWidth = computed(() => visibleRange.value.startIdx * DAY_CELL_WIDTH)
const rightSpacerWidth = computed(() =>
  Math.max(0, (totalDays.value - visibleRange.value.endIdx - 1) * DAY_CELL_WIDTH)
)

/**
 * @typedef {Object} DayCell
 * @property {string} dateStr - YYYY-MM-DD
 * @property {number} dayNum - Day of month
 * @property {string} weekday - 3-letter weekday abbreviation
 * @property {number} count - Booking count for this day
 * @property {boolean} isToday
 */

/** @type {import('vue').ComputedRef<DayCell[]>} */
const visibleDays = computed(() => {
  const { startIdx, endIdx } = visibleRange.value
  const days = []
  for (let i = startIdx; i <= endIdx; i++) {
    const d = indexToDate(i)
    const dateStr = formatDateStr(d)
    days.push({
      dateStr,
      dayNum: d.getDate(),
      weekday: WEEKDAYS[d.getDay()],
      count: props.dayCounts.get(dateStr) || 0,
      isToday: dateStr === todayStr,
    })
  }
  return days
})

const currentMonthLabel = computed(() => {
  // Derive from the center of the visible area
  const centerIdx = Math.floor(scrollLeft.value / DAY_CELL_WIDTH) + Math.floor(containerWidth.value / DAY_CELL_WIDTH / 2)
  const d = indexToDate(Math.max(0, Math.min(centerIdx, totalDays.value - 1)))
  return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
})

// --- Scroll tracking ---
function updateScrollState() {
  if (!scrollContainerRef.value) return
  scrollLeft.value = scrollContainerRef.value.scrollLeft
  containerWidth.value = scrollContainerRef.value.clientWidth
}

/** Handle mouse wheel for horizontal scrolling */
function onWheel(e) {
  if (!scrollContainerRef.value) return
  scrollContainerRef.value.scrollLeft += e.deltaY || e.deltaX
  updateScrollState()
}

// --- Mouse drag scrolling ---
let isDragging = false
let dragStartX = 0
let dragScrollLeft = 0

function onMouseDown(e) {
  isDragging = true
  dragStartX = e.pageX
  dragScrollLeft = scrollContainerRef.value?.scrollLeft || 0
  document.addEventListener('mousemove', onMouseMove)
  document.addEventListener('mouseup', onMouseUp)
}

function onMouseMove(e) {
  if (!isDragging || !scrollContainerRef.value) return
  const dx = e.pageX - dragStartX
  scrollContainerRef.value.scrollLeft = dragScrollLeft - dx
  updateScrollState()
}

function onMouseUp() {
  isDragging = false
  document.removeEventListener('mousemove', onMouseMove)
  document.removeEventListener('mouseup', onMouseUp)
}

// --- Touch swipe scrolling (handled natively by overflow-x-auto, just track state) ---
function onTouchStart() {
  // Native scroll handles touch; we just need to track scroll position
  if (scrollContainerRef.value) {
    scrollContainerRef.value.addEventListener('scroll', updateScrollState, { passive: true })
  }
}

// --- Date picker ---
function toggleDatePicker() {
  dateInputRef.value?.showPicker?.()
}

function onDatePickerChange(e) {
  const val = e.target.value
  if (val) {
    emit('select', val)
    navigateToDate(val)
    scrollToDate(val)
  }
}

// --- Day click ---
function onDayClick(dateStr) {
  emit('select', dateStr)
}

/**
 * Scroll the strip to center a given date.
 * @param {string} dateStr - YYYY-MM-DD
 */
function scrollToDate(dateStr) {
  if (!scrollContainerRef.value) return
  const idx = dateToIndex(dateStr)
  const targetScroll = idx * DAY_CELL_WIDTH - containerWidth.value / 2 + DAY_CELL_WIDTH / 2
  scrollContainerRef.value.scrollTo({ left: Math.max(0, targetScroll), behavior: 'smooth' })
}

// --- Lifecycle ---
onMounted(() => {
  updateScrollState()
  // Scroll to selected date or today
  const target = props.selectedDate || todayStr
  nextTick(() => scrollToDate(target))

  // Track scroll for virtual rendering
  scrollContainerRef.value?.addEventListener('scroll', updateScrollState, { passive: true })
})

onBeforeUnmount(() => {
  scrollContainerRef.value?.removeEventListener('scroll', updateScrollState)
  document.removeEventListener('mousemove', onMouseMove)
  document.removeEventListener('mouseup', onMouseUp)
})

// Watch for selectedDate changes to scroll into view
watch(() => props.selectedDate, (newDate) => {
  if (newDate) scrollToDate(newDate)
})
</script>

<style scoped>
.scrollbar-none {
  -ms-overflow-style: none;
  scrollbar-width: none;
}
.scrollbar-none::-webkit-scrollbar {
  display: none;
}
</style>
