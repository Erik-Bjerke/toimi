<template>
  <div class="flex flex-col sm:flex-row gap-3 flex-wrap items-end">
    <template v-for="filter in filters" :key="filter.key">
      <!-- Select -->
      <select
        v-if="filter.type === 'select'"
        :value="modelValue[filter.key] || ''"
        class="select select-bordered w-full sm:w-48"
        @change="updateFilter(filter.key, $event.target.value)"
      >
        <option value="">{{ filter.label }}</option>
        <option
          v-for="opt in filter.options || []"
          :key="opt.value"
          :value="opt.value"
        >
          {{ opt.label }}
        </option>
      </select>

      <!-- Date -->
      <input
        v-else-if="filter.type === 'date'"
        type="date"
        :value="modelValue[filter.key] || ''"
        class="input input-bordered w-full sm:w-44"
        :placeholder="filter.label"
        @change="updateFilter(filter.key, $event.target.value)"
      />

      <!-- Date Range (two inputs) -->
      <template v-else-if="filter.type === 'dateRange'">
        <input
          type="date"
          :value="modelValue[filter.key + 'Start'] || ''"
          class="input input-bordered w-full sm:w-44"
          :placeholder="filter.label"
          @change="updateFilter(filter.key + 'Start', $event.target.value)"
        />
        <input
          type="date"
          :value="modelValue[filter.key + 'End'] || ''"
          class="input input-bordered w-full sm:w-44"
          :placeholder="filter.label"
          @change="updateFilter(filter.key + 'End', $event.target.value)"
        />
      </template>

      <!-- Text -->
      <input
        v-else-if="filter.type === 'text'"
        type="text"
        :value="modelValue[filter.key] || ''"
        class="input input-bordered w-full sm:w-48"
        :placeholder="filter.label"
        @input="updateFilter(filter.key, $event.target.value)"
      />
    </template>

    <div class="flex gap-2">
      <button class="btn btn-sm btn-primary" @click="emit('apply')">
        {{ $t('common.search') }}
      </button>
      <button class="btn btn-sm btn-ghost" @click="resetFilters">
        {{ resetLabel }}
      </button>
    </div>
  </div>
</template>

<script setup>
/**
 * FilterPanel — config-driven generic filter component.
 * Props:
 *   - filters: array of { key, type, label, options? }
 *   - modelValue: object with current filter values
 * Emits: update:modelValue, apply, reset
 */
const props = defineProps({
  filters: { type: Array, required: true },
  modelValue: { type: Object, default: () => ({}) },
})

const emit = defineEmits(['update:modelValue', 'apply', 'reset'])
const { t } = useI18n()

const resetLabel = computed(() => t('money.resetFilters'))

function updateFilter(key, value) {
  emit('update:modelValue', { ...props.modelValue, [key]: value })
}

function resetFilters() {
  const empty = {}
  for (const filter of props.filters) {
    if (filter.type === 'dateRange') {
      empty[filter.key + 'Start'] = ''
      empty[filter.key + 'End'] = ''
    } else {
      empty[filter.key] = ''
    }
  }
  emit('update:modelValue', empty)
  emit('reset')
}
</script>
