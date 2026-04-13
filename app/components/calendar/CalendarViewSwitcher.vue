<template>
  <div class="join">
    <button
      v-for="mode in modes"
      :key="mode.value"
      class="join-item btn btn-sm"
      :class="modelValue === mode.value ? 'btn-primary' : 'btn-ghost'"
      :title="mode.label"
      @click="emit('update:modelValue', mode.value)"
    >
      <Icon :name="mode.icon" class="w-4 h-4" />
      <span class="hidden sm:inline ml-1">{{ mode.label }}</span>
    </button>
  </div>
</template>

<script setup>
/**
 * CalendarViewSwitcher — 3 view modes: List, Compact, Calendar.
 */
defineProps({
  modelValue: { type: String, default: 'list' },
})

const emit = defineEmits(['update:modelValue'])

const modes = [
  { value: 'list', label: 'List', icon: 'heroicons:list-bullet' },
  { value: 'compact', label: 'Compact', icon: 'heroicons:squares-2x2' },
  { value: 'calendar', label: 'Calendar', icon: 'heroicons:calendar-days' },
]
</script>
