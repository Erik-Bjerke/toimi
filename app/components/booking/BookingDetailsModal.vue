<template>
  <dialog class="modal" :class="{ 'modal-open': open }">
    <div class="modal-box max-w-lg">
      <button class="btn btn-sm btn-circle btn-ghost absolute right-2 top-2" @click="emit('close')">✕</button>

      <template v-if="session">
        <h3 class="font-bold text-lg mb-3">{{ session.service_name || 'Session Details' }}</h3>

        <div class="space-y-3">
          <!-- Status -->
          <div class="flex items-center gap-2">
            <span class="text-sm text-base-content/60">Status:</span>
            <BookingStatusBadge :status="session.status" :flow-type="session.booking_flow_type" />
          </div>

          <!-- Time events -->
          <div class="grid grid-cols-2 gap-2 text-sm">
            <div v-if="startTime">
              <span class="text-base-content/60">{{ startLabel }}</span>
              <p class="font-medium">{{ startTime }}</p>
            </div>
            <div v-if="endTime">
              <span class="text-base-content/60">{{ endLabel }}</span>
              <p class="font-medium">{{ endTime }}</p>
            </div>
          </div>

          <!-- Resources -->
          <div v-if="session.resources?.length">
            <span class="text-sm text-base-content/60">Resources</span>
            <div class="flex flex-wrap gap-1 mt-1">
              <span v-for="r in session.resources" :key="r.id" class="badge badge-sm badge-outline">
                {{ r.name }}
              </span>
            </div>
          </div>

          <!-- Staff -->
          <div v-if="session.assigned_staff_name" class="text-sm">
            <span class="text-base-content/60">Staff:</span>
            <span class="ml-1 font-medium">{{ session.assigned_staff_name }}</span>
          </div>

          <!-- Payment -->
          <div v-if="session.payment_method" class="text-sm">
            <span class="text-base-content/60">Payment:</span>
            <span class="ml-1">{{ session.payment_method }}</span>
            <span v-if="session.price != null" class="ml-2 font-medium">{{ formatPrice(session.price) }}</span>
          </div>

          <!-- Comment -->
          <div v-if="session.comment" class="text-sm">
            <span class="text-base-content/60">Comment:</span>
            <p class="mt-1">{{ session.comment }}</p>
          </div>
        </div>
      </template>

      <div class="modal-action">
        <button class="btn btn-sm" @click="emit('close')">Close</button>
      </div>
    </div>
    <form method="dialog" class="modal-backdrop" @click="emit('close')">
      <button>close</button>
    </form>
  </dialog>
</template>

<script setup>
/**
 * BookingDetailsModal — DaisyUI modal for quick session details view.
 *
 * Validates: Requirements 11.7
 */
const props = defineProps({
  /** Session object */
  session: { type: Object, default: null },
  /** Whether modal is open */
  open: { type: Boolean, default: false },
})

const emit = defineEmits(['close'])

const { flowTimeLabel } = useTerminology()

const flowType = computed(() => props.session?.booking_flow_type || 'check_in_out')
const startLabel = computed(() => flowTimeLabel(flowType.value, 'start'))
const endLabel = computed(() => flowTimeLabel(flowType.value, 'end'))

const startTime = computed(() => {
  const s = props.session
  if (!s) return ''
  return s.start_time || s.drop_off_time || s.pickup_time || s.checkin_time || s.outbound_time || ''
})

const endTime = computed(() => {
  const s = props.session
  if (!s) return ''
  return s.end_time || s.pickup_time || s.dropoff_time || s.checkout_time || s.return_time || ''
})

/**
 * @param {number} cents
 * @returns {string}
 */
function formatPrice(cents) {
  if (cents == null) return ''
  return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'GBP' }).format(cents / 100)
}
</script>
