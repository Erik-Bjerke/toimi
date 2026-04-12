<template>
  <div class="space-y-4">
    <!-- Schedule type selector -->
    <div class="form-control">
      <label class="label">
        <span class="label-text">{{ $t('recurring.scheduleType') }}</span>
      </label>
      <select
        :value="scheduleType"
        class="select select-bordered w-full"
        @change="onTypeChange($event.target.value)"
      >
        <option value="weekly">{{ $t('recurring.weekly') }}</option>
        <option value="monthly_by_day">{{ $t('recurring.monthlyByDay') }}</option>
        <option value="monthly_by_weekday">{{ $t('recurring.monthlyByWeekday') }}</option>
        <option value="end_of_month">{{ $t('recurring.endOfMonth') }}</option>
      </select>
    </div>

    <!-- Weekly: day checkboxes -->
    <div v-if="scheduleType === 'weekly'" class="form-control">
      <label class="label">
        <span class="label-text">{{ $t('recurring.selectDays') }}</span>
      </label>
      <div class="flex flex-wrap gap-2">
        <label
          v-for="(dayLabel, dayIndex) in dayLabels"
          :key="dayIndex"
          class="label cursor-pointer gap-2 border border-base-300 rounded-lg px-3 py-1"
          :class="{ 'bg-primary text-primary-content': weeklyDays.includes(dayIndex) }"
        >
          <input
            type="checkbox"
            class="checkbox checkbox-sm checkbox-primary"
            :checked="weeklyDays.includes(dayIndex)"
            @change="toggleWeeklyDay(dayIndex)"
          />
          <span class="label-text" :class="{ 'text-primary-content': weeklyDays.includes(dayIndex) }">{{ dayLabel }}</span>
        </label>
      </div>
    </div>

    <!-- Monthly by day: day-of-month multi-select -->
    <div v-if="scheduleType === 'monthly_by_day'" class="form-control">
      <label class="label">
        <span class="label-text">{{ $t('recurring.selectDaysOfMonth') }}</span>
      </label>
      <div class="flex flex-wrap gap-1">
        <button
          v-for="d in 31"
          :key="d"
          type="button"
          class="btn btn-xs"
          :class="monthlyDays.includes(d) ? 'btn-primary' : 'btn-outline'"
          @click="toggleMonthlyDay(d)"
        >
          {{ d }}
        </button>
      </div>
    </div>

    <!-- Monthly by weekday: weekday + occurrence -->
    <div v-if="scheduleType === 'monthly_by_weekday'" class="flex flex-col sm:flex-row gap-3">
      <div class="form-control flex-1">
        <label class="label">
          <span class="label-text">{{ $t('recurring.weekday') }}</span>
        </label>
        <select
          v-model.number="weekdayValue"
          class="select select-bordered w-full"
          @change="emitWeekdayConfig"
        >
          <option v-for="(dayLabel, dayIndex) in dayLabels" :key="dayIndex" :value="dayIndex">
            {{ dayLabel }}
          </option>
        </select>
      </div>
      <div class="form-control flex-1">
        <label class="label">
          <span class="label-text">{{ $t('recurring.occurrence') }}</span>
        </label>
        <select
          v-model.number="occurrenceValue"
          class="select select-bordered w-full"
          @change="emitWeekdayConfig"
        >
          <option :value="1">{{ $t('recurring.first') }}</option>
          <option :value="2">{{ $t('recurring.second') }}</option>
          <option :value="3">{{ $t('recurring.third') }}</option>
          <option :value="4">{{ $t('recurring.fourth') }}</option>
          <option :value="-1">{{ $t('recurring.last') }}</option>
        </select>
      </div>
    </div>

    <!-- End of month: info text -->
    <div v-if="scheduleType === 'end_of_month'" class="alert alert-info">
      <span>{{ $t('recurring.endOfMonthInfo') }}</span>
    </div>
  </div>
</template>

<script setup>
/**
 * ScheduleEditor — editor for all 4 schedule types.
 * Props: scheduleType, scheduleConfig (for edit mode).
 * Emits: update:scheduleType, update:scheduleConfig.
 */
const props = defineProps({
  scheduleType: { type: String, default: 'weekly' },
  scheduleConfig: { type: Object, default: () => ({}) },
})

const emit = defineEmits(['update:scheduleType', 'update:scheduleConfig'])

const { t } = useI18n()

const dayLabels = [
  t('recurring.sun'),
  t('recurring.mon'),
  t('recurring.tue'),
  t('recurring.wed'),
  t('recurring.thu'),
  t('recurring.fri'),
  t('recurring.sat'),
]

// Weekly state
const weeklyDays = ref(props.scheduleConfig?.days || [])

// Monthly by day state
const monthlyDays = ref(props.scheduleConfig?.days || [])

// Monthly by weekday state
const weekdayValue = ref(props.scheduleConfig?.weekday ?? 1)
const occurrenceValue = ref(props.scheduleConfig?.occurrence ?? 1)

function onTypeChange(type) {
  emit('update:scheduleType', type)
  // Reset config for new type
  if (type === 'weekly') {
    weeklyDays.value = []
    emit('update:scheduleConfig', { days: [] })
  } else if (type === 'monthly_by_day') {
    monthlyDays.value = []
    emit('update:scheduleConfig', { days: [] })
  } else if (type === 'monthly_by_weekday') {
    weekdayValue.value = 1
    occurrenceValue.value = 1
    emit('update:scheduleConfig', { weekday: 1, occurrence: 1 })
  } else {
    emit('update:scheduleConfig', {})
  }
}

function toggleWeeklyDay(day) {
  const idx = weeklyDays.value.indexOf(day)
  if (idx === -1) {
    weeklyDays.value.push(day)
  } else {
    weeklyDays.value.splice(idx, 1)
  }
  weeklyDays.value.sort((a, b) => a - b)
  emit('update:scheduleConfig', { days: [...weeklyDays.value] })
}

function toggleMonthlyDay(day) {
  const idx = monthlyDays.value.indexOf(day)
  if (idx === -1) {
    monthlyDays.value.push(day)
  } else {
    monthlyDays.value.splice(idx, 1)
  }
  monthlyDays.value.sort((a, b) => a - b)
  emit('update:scheduleConfig', { days: [...monthlyDays.value] })
}

function emitWeekdayConfig() {
  emit('update:scheduleConfig', {
    weekday: weekdayValue.value,
    occurrence: occurrenceValue.value,
  })
}

// Sync props on edit
watch(() => props.scheduleConfig, (cfg) => {
  if (!cfg) return
  if (props.scheduleType === 'weekly') {
    weeklyDays.value = cfg.days || []
  } else if (props.scheduleType === 'monthly_by_day') {
    monthlyDays.value = cfg.days || []
  } else if (props.scheduleType === 'monthly_by_weekday') {
    weekdayValue.value = cfg.weekday ?? 1
    occurrenceValue.value = cfg.occurrence ?? 1
  }
}, { deep: true })
</script>
