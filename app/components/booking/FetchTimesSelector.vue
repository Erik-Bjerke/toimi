<template>
  <div class="space-y-2">
    <label class="label">
      <span class="label-text font-medium">{{ label }}</span>
    </label>

    <div v-if="loading" class="flex items-center gap-2 text-sm text-base-content/60">
      <span class="loading loading-spinner loading-xs" />
      Loading available times…
    </div>

    <div v-else-if="!times.length" class="text-sm text-base-content/60">
      No available times for this date.
    </div>

    <div v-else class="flex flex-wrap gap-2">
      <button
        v-for="slot in times"
        :key="slot.time"
        type="button"
        class="btn btn-sm"
        :class="modelValue === slot.time ? 'btn-primary' : 'btn-outline'"
        @click="emit('update:modelValue', slot.time)"
      >
        {{ slot.time }}
      </button>
    </div>
  </div>
</template>

<script setup>
/**
 * FetchTimesSelector — fetches and displays available time slots as selectable chips.
 * Adapted for all 4 flow types with appropriate labels.
 *
 * Validates: Requirements 10.1, 28.2, 28.3, 28.4, 28.5
 */
const props = defineProps({
  /** Service ID to fetch times for */
  serviceId: { type: String, required: true },
  /** Date in ISO format (YYYY-MM-DD) */
  date: { type: String, required: true },
  /** Booking flow type */
  flowType: { type: String, default: 'check_in_out' },
  /** Currently selected time */
  modelValue: { type: String, default: '' },
})

const emit = defineEmits(['update:modelValue'])

const { flowTimeLabel } = useTerminology()
const { fetchAvailableTimes } = useBooking()

const times = ref([])
const loading = ref(false)

const label = computed(() => {
  return `Select ${flowTimeLabel(props.flowType, 'start')}`
})

async function loadTimes() {
  if (!props.serviceId || !props.date) {
    times.value = []
    return
  }
  loading.value = true
  try {
    const result = await fetchAvailableTimes({
      serviceId: props.serviceId,
      date: props.date,
      flowType: props.flowType,
    })
    times.value = result?.times || []
  } catch {
    times.value = []
  } finally {
    loading.value = false
  }
}

watch(() => [props.serviceId, props.date], loadTimes, { immediate: true })
</script>
