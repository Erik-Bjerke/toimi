<template>
  <span class="badge badge-sm" :class="badgeClass">
    {{ label }}
  </span>
</template>

<script setup>
/**
 * BookingStatusBadge — flow-type-specific status badge with terminology overrides.
 * Uses DaisyUI badge classes with color mapping per status.
 *
 * Validates: Requirements 28.11, 40.3
 */
const props = defineProps({
  /** Session status string */
  status: { type: String, required: true },
  /** Booking flow type */
  flowType: { type: String, default: 'check_in_out' },
})

const { flowStatusLabel } = useTerminology()

const label = computed(() => flowStatusLabel(props.flowType, props.status))

const STATUS_COLORS = {
  scheduled: 'badge-info',
  dropped_off: 'badge-warning',
  in_progress: 'badge-accent',
  ready_for_collection: 'badge-success',
  collected: 'badge-success',
  completed: 'badge-neutral',
  cancelled: 'badge-error',
  en_route_to_pickup: 'badge-warning',
  picked_up: 'badge-accent',
  en_route_to_dropoff: 'badge-warning',
  checked_in: 'badge-accent',
  checked_out: 'badge-success',
  outbound_completed: 'badge-accent',
  active: 'badge-accent',
  return_due: 'badge-warning',
  returned: 'badge-success',
  overdue: 'badge-error',
}

const badgeClass = computed(() => STATUS_COLORS[props.status] || 'badge-ghost')
</script>
