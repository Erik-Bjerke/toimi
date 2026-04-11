<template>
  <div class="space-y-2">
    <label class="label"><span class="label-text font-medium">Booking Flow Type</span></label>
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <button
        v-for="flow in flowTypes"
        :key="flow.value"
        type="button"
        class="card card-bordered cursor-pointer transition-colors"
        :class="modelValue === flow.value ? 'border-primary bg-primary/10' : 'hover:border-base-300'"
        @click="$emit('update:modelValue', flow.value)"
      >
        <div class="card-body p-3">
          <div class="flex items-center gap-2">
            <input
              type="radio"
              class="radio radio-primary radio-sm"
              :checked="modelValue === flow.value"
              :name="name"
            />
            <span class="font-medium text-sm">{{ flow.label }}</span>
          </div>
          <p class="text-xs text-base-content/60 mt-1">{{ flow.description }}</p>
        </div>
      </button>
    </div>
  </div>
</template>

<script setup>
/**
 * FlowTypeSelector — select one of 4 booking flow types per service.
 * Validates: Requirement 9.7
 */
defineProps({
  modelValue: { type: String, default: 'drop_off_first' },
  name: { type: String, default: 'bookingFlowType' },
})

defineEmits(['update:modelValue'])

const flowTypes = [
  {
    value: 'drop_off_first',
    label: 'Drop-off First',
    description: 'Customer brings subject in, returns later to collect.',
  },
  {
    value: 'pickup_first',
    label: 'Pick-up First',
    description: 'Provider collects subject and returns it later.',
  },
  {
    value: 'check_in_out',
    label: 'Check In / Out',
    description: 'Customer arrives, is present throughout, and departs.',
  },
  {
    value: 'bidirectional',
    label: 'Bidirectional',
    description: 'Two linked events — outbound and return.',
  },
]
</script>
