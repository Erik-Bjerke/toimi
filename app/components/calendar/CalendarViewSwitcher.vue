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
 * CalendarViewSwitcher — 5 view modes selector using DaisyUI button group.
 * Modes: Default, Compact, Monthly, Monthly List, Weekly.
 *
 * Validates: Requirements 11.1, 11.20
 */
defineProps({
  /** Current view mode */
  modelValue: { type: String, default: 'default' },
})

const emit = defineEmits(['update:modelValue'])

const modes = [
  { value: 'default', label: 'Default', icon: 'lucide:layout-list' },
  { value: 'compact', label: 'Compact', icon: 'lucide:layout-grid' },
  { value: 'monthly', label: 'Monthly', icon: 'lucide:calendar' },
  { value: 'monthlyList', label: 'Monthly List', icon: 'lucide:list' },
  { value: 'weekly', label: 'Weekly', icon: 'lucide:calendar-days' },
]
</script>
