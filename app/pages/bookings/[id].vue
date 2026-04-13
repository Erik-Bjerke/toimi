<template>
  <div class="max-w-3xl mx-auto py-6 px-4">
    <!-- Loading -->
    <div v-if="loading" class="flex justify-center py-12">
      <span class="loading loading-spinner loading-lg" />
    </div>

    <!-- Error -->
    <div v-else-if="error" class="alert alert-error">
      <span>{{ error }}</span>
    </div>

    <!-- Session detail -->
    <template v-else-if="session">
      <!-- Header -->
      <div class="flex items-center justify-between mb-6">
        <div>
          <h1 class="text-xl font-bold">{{ session.service_name }}</h1>
          <p class="text-sm text-base-content/60">{{ formatDate(session.date || session.start_time) }}</p>
        </div>
        <BookingStatusBadge :status="session.status" :flow-type="session.booking_flow_type" />
      </div>

      <div class="space-y-4">
        <!-- Time events -->
        <div class="card bg-base-100 border border-base-300 p-4">
          <h3 class="text-sm font-semibold mb-2">Schedule</h3>
          <div class="grid grid-cols-2 gap-3 text-sm">
            <div v-if="startTime">
              <span class="text-base-content/60">{{ startLabel }}</span>
              <p class="font-medium">{{ startTime }}</p>
            </div>
            <div v-if="endTime">
              <span class="text-base-content/60">{{ endLabel }}</span>
              <p class="font-medium">{{ endTime }}</p>
            </div>
          </div>
        </div>

        <!-- Resources -->
        <div v-if="session.resources?.length" class="card bg-base-100 border border-base-300 p-4">
          <h3 class="text-sm font-semibold mb-2">Resources</h3>
          <div class="flex flex-wrap gap-2">
            <span v-for="r in session.resources" :key="r.id" class="badge badge-outline">
              {{ r.name }}
            </span>
          </div>
        </div>

        <!-- Staff (admin only) -->
        <div v-if="canEdit && session.assigned_staff_name" class="card bg-base-100 border border-base-300 p-4">
          <h3 class="text-sm font-semibold mb-2">Assigned Staff</h3>
          <p class="text-sm">{{ session.assigned_staff_name }}</p>
        </div>

        <!-- Payment info (permission-gated) -->
        <div v-if="canViewPayments && (session.payment_method || session.price != null)" class="card bg-base-100 border border-base-300 p-4">
          <h3 class="text-sm font-semibold mb-2">Payment</h3>
          <div class="text-sm space-y-1">
            <p v-if="session.payment_method">Method: {{ session.payment_method }}</p>
            <p v-if="session.price != null">Amount: {{ formatPrice(session.price) }}</p>
          </div>
        </div>

        <!-- Comment -->
        <div v-if="session.comment" class="card bg-base-100 border border-base-300 p-4">
          <h3 class="text-sm font-semibold mb-2">Comment</h3>
          <p class="text-sm">{{ session.comment }}</p>
        </div>

        <!-- Drop-off receipt -->
        <BookingDropoffReceipt :session="session" />

        <!-- Session report (admin/staff) -->
        <BookingSessionReport
          v-if="canEdit"
          :session="session"
          :resources="session.resources || []"
          @submitted="onReportSubmitted"
        />

        <!-- Status transition (admin/staff) -->
        <div v-if="canEdit && nextStatuses.length" class="card bg-base-100 border border-base-300 p-4">
          <h3 class="text-sm font-semibold mb-2">Transition Status</h3>
          <div class="flex flex-wrap gap-2">
            <button
              v-for="status in nextStatuses"
              :key="status"
              class="btn btn-sm btn-outline"
              :disabled="transitioning"
              @click="doTransition(status)"
            >
              {{ flowStatusLabel(session.booking_flow_type, status) }}
            </button>
          </div>
        </div>

        <!-- Actions -->
        <div class="flex flex-wrap gap-2">
          <button
            v-if="canCancel"
            class="btn btn-error btn-sm btn-outline"
            :disabled="cancelling"
            @click="doCancel"
          >
            Cancel Session
          </button>
          <NuxtLink
            v-if="canReschedule"
            :to="`/bookings/reschedule/${session.id}`"
            class="btn btn-warning btn-sm btn-outline"
          >
            Reschedule
          </NuxtLink>
          <NuxtLink to="/bookings" class="btn btn-ghost btn-sm">
            Back to Calendar
          </NuxtLink>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { BOOKING_FLOWS } from '~~/server/utils/bookingFlows.js'

/**
 * Session detail page — unified admin + client view with role-based sections.
 *
 * Validates: Requirements 11.7, 11.8, 11.9, 11.10, 28.6, 28.11
 */
definePageMeta({
  layout: 'default',
  middleware: ['auth'],
})

const route = useRoute()
const { fetchSession, currentSession, loading, transitionStatus, cancelSession } = useServiceSessions()
const { canAccess, PERMISSIONS, isAdmin, isStaff } = usePermissions()
const { flowTimeLabel, flowStatusLabel } = useTerminology()
const toast = useToast()

const session = computed(() => currentSession.value)
const error = ref('')
const transitioning = ref(false)
const cancelling = ref(false)

const canEdit = computed(() => canAccess(PERMISSIONS.BOOKINGS.EDIT))
const canViewPayments = computed(() => canAccess(PERMISSIONS.BOOKINGS.VIEW_PAYMENTS))
const canCancel = computed(() => {
  if (!session.value) return false
  if (session.value.status === 'cancelled' || session.value.status === 'completed') return false
  return canAccess(PERMISSIONS.BOOKINGS.CANCEL)
})
const canReschedule = computed(() => {
  if (!session.value) return false
  if (session.value.status === 'cancelled' || session.value.status === 'completed') return false
  return canAccess(PERMISSIONS.BOOKINGS.RESCHEDULE)
})

const flowType = computed(() => session.value?.booking_flow_type || 'check_in_out')
const startLabel = computed(() => flowTimeLabel(flowType.value, 'start'))
const endLabel = computed(() => flowTimeLabel(flowType.value, 'end'))

const startTime = computed(() => {
  const s = session.value
  if (!s) return ''
  return s.start_time || s.drop_off_time || s.pickup_time || s.checkin_time || s.outbound_time || ''
})

const endTime = computed(() => {
  const s = session.value
  if (!s) return ''
  return s.end_time || s.pickup_time || s.dropoff_time || s.checkout_time || s.return_time || ''
})

const nextStatuses = computed(() => {
  if (!session.value) return []
  const flow = BOOKING_FLOWS[flowType.value]
  if (!flow) return []
  return flow.transitions[session.value.status] || []
})

onMounted(async () => {
  try {
    await fetchSession(route.params.id)
  } catch (err) {
    error.value = err?.data?.message || err?.message || 'Failed to load session.'
  }
})

async function doTransition(newStatus) {
  transitioning.value = true
  try {
    await transitionStatus(session.value.id, newStatus)
    toast.success(`Status updated to ${flowStatusLabel(session.value.booking_flow_type, newStatus)}`)
  } catch (err) {
    toast.error(err?.data?.message || err?.message || 'Transition failed')
  } finally {
    transitioning.value = false
  }
}

async function doCancel() {
  cancelling.value = true
  try {
    await cancelSession(session.value.id)
    toast.success('Session cancelled')
  } catch (err) {
    toast.error(err?.data?.message || err?.message || 'Cancel failed')
  } finally {
    cancelling.value = false
  }
}

function onReportSubmitted() {
  fetchSession(route.params.id)
}

function formatDate(dateStr) {
  if (!dateStr) return ''
  return new Date(dateStr).toLocaleDateString(undefined, { dateStyle: 'long' })
}

function formatPrice(cents) {
  if (cents == null) return ''
  return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'GBP' }).format(cents / 100)
}
</script>
