<template>
  <div class="flex flex-wrap gap-1">
    <button
      v-for="day in days"
      :key="day.key"
      type="button"
      class="btn btn-sm"
      :class="modelValue[day.key] ? 'btn-primary' : 'btn-ghost'"
      @click="toggle(day.key)"
    >
      {{ day.label }}
    </button>
  </div>
</template>

<script setup>
/**
 * WeekdaysPicker — 7 toggle buttons for selecting active days of the week.
 */
const props = defineProps({
  /** @type {{ monday: boolean, tuesday: boolean, wednesday: boolean, thursday: boolean, friday: boolean, saturday: boolean, sunday: boolean }} */
  modelValue: {
    type: Object,
    default: () => ({
      monday: true,
      tuesday: true,
      wednesday: true,
      thursday: true,
      friday: true,
      saturday: false,
      sunday: false,
    }),
  },
})

const emit = defineEmits(['update:modelValue'])

const days = [
  { key: 'monday', label: 'Mon' },
  { key: 'tuesday', label: 'Tue' },
  { key: 'wednesday', label: 'Wed' },
  { key: 'thursday', label: 'Thu' },
  { key: 'friday', label: 'Fri' },
  { key: 'saturday', label: 'Sat' },
  { key: 'sunday', label: 'Sun' },
]

function toggle(key) {
  emit('update:modelValue', {
    ...props.modelValue,
    [key]: !props.modelValue[key],
  })
}
</script>
