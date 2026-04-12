<template>
  <div
    class="card bg-base-100 shadow-sm cursor-pointer hover:shadow-md transition-all active:scale-[0.99]"
    role="button"
    tabindex="0"
    :aria-label="`${session.service_name || 'Service'} booking — ${session.status}`"
    @click="emit('click', session)"
    @keydown.enter="emit('click', session)"
    @keydown.space.prevent="emit('click', session)"
  >
    <div class="card-body p-3.5 gap-2.5">
      <!-- Header: service name + status -->
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2 min-w-0">
          <span
            class="w-2.5 h-2.5 rounded-full shrink-0"
            :style="{ backgroundColor: session.service_color || '#888' }"
          />
          <span class="font-medium text-sm truncate">{{ session.service_name || 'Service' }}</span>
        </div>
        <BookingStatusBadge :status="session.status" :flow-type="session.booking_flow_type" />
      </div>

      <!-- Time labels (flow-type-aware) -->
      <div class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-base-content/60">
        <span v-if="startTime">
          <span class="font-medium text-base-content/70">{{ startLabel }}:</span> {{ startTime }}
        </span>
        <span v-if="endTime">
          <span class="font-medium text-base-content/70">{{ endLabel }}:</span> {{ endTime }}
        </span>
      </div>

      <!-- Resources -->
      <div v-if="session.resources?.length" class="flex flex-wrap gap-1">
        <span
          v-for="res in session.resources"
          :key="res.id"
          class="badge badge-xs badge-ghost"
        >
          {{ res.name }}
        </span>
      </div>

      <!-- Footer: staff + payment -->
      <div v-if="session.assigned_staff_name || session.payment_method" class="flex items-center justify-between text-xs text-base-content/50 pt-0.5 border-t border-base-200">
        <span v-if="session.assigned_staff_name" class="flex items-center gap-1">
          <Icon name="lucide:user" class="w-3 h-3" />
          {{ session.assigned_staff_name }}
        </span>
        <span v-if="session.payment_method" class="badge badge-xs badge-ghost">
          {{ session.payment_method }}
        </span>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * BookingCard — session card for calendar list view.
 * Flow-type-aware time labels using useTerminology.
 *
 * Validates: Requirements 11.7, 28.11, 40.3
 */
const props = defineProps({
  /** Session object */
  session: { type: Object, required: true },
})

const emit = defineEmits(['click'])

const { flowTimeLabel } = useTerminology()

const flowType = computed(() => props.session.booking_flow_type || 'check_in_out')

const startLabel = computed(() => flowTimeLabel(flowType.value, 'start'))
const endLabel = computed(() => flowTimeLabel(flowType.value, 'end'))

const startTime = computed(() => {
  const s = props.session
  return s.start_time || s.drop_off_time || s.pickup_time || s.checkin_time || s.outbound_time || ''
})

const endTime = computed(() => {
  const s = props.session
  return s.end_time || s.pickup_time || s.dropoff_time || s.checkout_time || s.return_time || ''
})
</script>
