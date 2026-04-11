<template>
  <div class="space-y-4">
    <div v-for="(excl, idx) in modelValue" :key="idx" class="card card-bordered bg-base-200">
      <div class="card-body p-4 space-y-3">
        <div class="flex justify-between items-center">
          <span class="font-medium text-sm">Exclusion {{ idx + 1 }}</span>
          <button type="button" class="btn btn-ghost btn-xs text-error" @click="remove(idx)">Remove</button>
        </div>

        <!-- Target type -->
        <div class="flex gap-3">
          <div class="form-control flex-1">
            <label class="label"><span class="label-text">Target type</span></label>
            <select
              class="select select-bordered select-sm w-full"
              :value="excl.target_type"
              @change="update(idx, 'target_type', $event.target.value)"
            >
              <option value="client">Client</option>
              <option value="resource">Resource</option>
            </select>
          </div>
          <div class="form-control flex-1">
            <label class="label"><span class="label-text">Target IDs (comma-separated)</span></label>
            <input
              type="text"
              class="input input-bordered input-sm w-full"
              placeholder="id1, id2"
              :value="(excl.target_ids || []).join(', ')"
              @input="update(idx, 'target_ids', $event.target.value.split(',').map(s => s.trim()).filter(Boolean))"
            />
          </div>
        </div>

        <!-- Date type -->
        <div class="form-control">
          <label class="label"><span class="label-text">Date constraint</span></label>
          <select
            class="select select-bordered select-sm w-full"
            :value="excl.date_type || 'allDays'"
            @change="update(idx, 'date_type', $event.target.value)"
          >
            <option value="allDays">All days</option>
            <option value="specificDates">Specific dates</option>
            <option value="daysOfWeek">Days of week</option>
          </select>
        </div>

        <!-- Specific dates -->
        <div v-if="excl.date_type === 'specificDates'" class="form-control">
          <label class="label"><span class="label-text">Dates (comma-separated, YYYY-MM-DD)</span></label>
          <input
            type="text"
            class="input input-bordered input-sm w-full"
            placeholder="2025-01-01, 2025-01-02"
            :value="(excl.dates || []).join(', ')"
            @input="update(idx, 'dates', $event.target.value.split(',').map(s => s.trim()).filter(Boolean))"
          />
        </div>

        <!-- Days of week -->
        <div v-if="excl.date_type === 'daysOfWeek'" class="form-control">
          <label class="label"><span class="label-text">Days</span></label>
          <WeekdaysPicker
            :model-value="excl.days_of_week || defaultDays()"
            @update:model-value="update(idx, 'days_of_week', $event)"
          />
        </div>

        <!-- Time type -->
        <div class="form-control">
          <label class="label"><span class="label-text">Time constraint</span></label>
          <select
            class="select select-bordered select-sm w-full"
            :value="excl.time_type || 'wholeDay'"
            @change="update(idx, 'time_type', $event.target.value)"
          >
            <option value="wholeDay">Whole day</option>
            <option value="timeRange">Time range</option>
          </select>
        </div>

        <!-- Time range -->
        <div v-if="excl.time_type === 'timeRange'" class="flex gap-3">
          <div class="form-control flex-1">
            <label class="label"><span class="label-text">From</span></label>
            <input
              type="time"
              class="input input-bordered input-sm"
              :value="excl.time_from || '09:00'"
              @input="update(idx, 'time_from', $event.target.value)"
            />
          </div>
          <div class="form-control flex-1">
            <label class="label"><span class="label-text">To</span></label>
            <input
              type="time"
              class="input input-bordered input-sm"
              :value="excl.time_to || '17:00'"
              @input="update(idx, 'time_to', $event.target.value)"
            />
          </div>
        </div>
      </div>
    </div>

    <button type="button" class="btn btn-outline btn-sm" @click="add">+ Add Exclusion</button>
  </div>
</template>

<script setup>
/**
 * ExclusionsEditor — client/resource exclusions with date/time constraints.
 * Validates: Requirement 9.6
 */
const props = defineProps({
  modelValue: { type: Array, default: () => [] },
})

const emit = defineEmits(['update:modelValue'])

function defaultDays() {
  return { monday: false, tuesday: false, wednesday: false, thursday: false, friday: false, saturday: false, sunday: false }
}

function add() {
  emit('update:modelValue', [
    ...props.modelValue,
    { target_type: 'client', target_ids: [], date_type: 'allDays', time_type: 'wholeDay' },
  ])
}

function remove(idx) {
  const list = [...props.modelValue]
  list.splice(idx, 1)
  emit('update:modelValue', list)
}

function update(idx, field, value) {
  const list = [...props.modelValue]
  list[idx] = { ...list[idx], [field]: value }
  emit('update:modelValue', list)
}
</script>
