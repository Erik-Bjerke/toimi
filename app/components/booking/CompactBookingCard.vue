<template>
  <div
    class="flex items-center gap-2 p-2 rounded-lg bg-base-100 border border-base-300 cursor-pointer hover:bg-base-200 transition-colors"
    role="button"
    tabindex="0"
    :aria-label="`${session.service_name || 'Service'} — ${session.status}`"
    @click="emit('click', session)"
    @keydown.enter="emit('click', session)"
    @keydown.space.prevent="emit('click', session)"
  >
    <span
      class="w-2.5 h-2.5 rounded-full shrink-0"
      :style="{ backgroundColor: session.service_color || '#888' }"
    />
    <span class="text-xs font-medium truncate">
      {{ timeLabel }}
    </span>
    <span v-if="resourceCount > 0" class="text-xs text-base-content/60">
      {{ resourceCount }}{{ resourceCount > 1 ? ' res' : ' res' }}
    </span>
    <span class="ml-auto">
      <BookingStatusBadge :status="session.status" :flow-type="session.booking_flow_type" />
    </span>
  </div>
</template>

<script setup>
/**
 * CompactBookingCard — minimal session card for compact calendar view.
 * Shows service color dot, time, resource count, and status badge.
 *
 * Validates: Requirements 11.1
 */
const props = defineProps({
  /** Session object */
  session: { type: Object, required: true },
})

const emit = defineEmits(['click'])

const { flowTimeLabel } = useTerminology()

const resourceCount = computed(() => props.session.resources?.length || 0)

const timeLabel = computed(() => {
  const s = props.session
  const ft = s.booking_flow_type || 'check_in_out'
  const startLabel = flowTimeLabel(ft, 'start')
  const time = s.start_time || s.drop_off_time || s.pickup_time || s.checkin_time || s.outbound_time || ''
  return time ? `${startLabel}: ${time}` : startLabel
})
</script>
