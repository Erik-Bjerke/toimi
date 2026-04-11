<template>
  <div class="space-y-4">
    <h2 class="text-lg font-semibold">My Bookings</h2>

    <div v-if="!sessions?.length" class="text-sm text-base-content/60 py-8 text-center">
      No bookings yet.
    </div>

    <div v-else class="space-y-3">
      <div
        v-for="session in sessions"
        :key="session.id"
        class="card card-compact bg-base-100 border border-base-300 shadow-sm"
      >
        <div class="card-body p-4 gap-2">
          <!-- Header -->
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span
                class="w-3 h-3 rounded-full shrink-0"
                :style="{ backgroundColor: session.service_color || '#888' }"
              />
              <span class="font-medium text-sm">{{ session.service_name }}</span>
            </div>
            <BookingStatusBadge :status="session.status" :flow-type="session.booking_flow_type" />
          </div>

          <!-- Date -->
          <p class="text-xs text-base-content/60">{{ formatDate(session.date || session.start_time) }}</p>

          <!-- Flow-type-aware time events -->
          <div class="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <span v-if="getStartTime(session)">
              <span class="font-medium text-base-content/70">{{ getStartLabel(session) }}:</span>
              {{ getStartTime(session) }}
            </span>
            <span v-if="getEndTime(session)">
              <span class="font-medium text-base-content/70">{{ getEndLabel(session) }}:</span>
              {{ getEndTime(session) }}
            </span>
          </div>

          <!-- Resources with expiry warnings -->
          <div v-if="sessionResources(session).length" class="space-y-1">
            <div
              v-for="res in sessionResources(session)"
              :key="res.id"
              class="flex items-center gap-2"
            >
              <span class="badge badge-xs badge-outline">{{ res.name }}</span>
              <span
                v-if="isExpiringSoon(res)"
                class="badge badge-xs badge-warning gap-1"
              >
                <Icon name="lucide:alert-triangle" class="w-3 h-3" />
                Record expiring
              </span>
              <span
                v-if="isExpired(res)"
                class="badge badge-xs badge-error gap-1"
              >
                <Icon name="lucide:x-circle" class="w-3 h-3" />
                Record expired
              </span>
            </div>
          </div>

          <!-- Payment + comment -->
          <div class="flex items-center justify-between text-xs text-base-content/60">
            <span v-if="session.payment_method">{{ session.payment_method }}</span>
            <span v-if="session.comment" class="truncate max-w-[200px]" :title="session.comment">
              {{ session.comment }}
            </span>
          </div>

          <!-- Service delivery report -->
          <div v-if="session.report" class="mt-2 p-2 bg-base-200 rounded text-xs space-y-1">
            <p class="font-medium">Service Report</p>
            <p v-if="session.report.notes">{{ session.report.notes }}</p>
            <p v-if="session.report.checkInTime">
              Check-in: {{ formatDateTime(session.report.checkInTime) }}
            </p>
            <p v-if="session.report.checkOutTime">
              Check-out: {{ formatDateTime(session.report.checkOutTime) }}
            </p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * ClientBookingsView — REBUILT FROM SCRATCH.
 * Client-facing bookings list with flow-type-aware time labels and resource record expiry warnings.
 *
 * Validates: Requirements 11.18, 11.19, 40.3
 */
const props = defineProps({
  /** Array of session objects */
  sessions: { type: Array, default: () => [] },
  /** Array of resource objects (with record expiry info) */
  resources: { type: Array, default: () => [] },
})

const { flowTimeLabel } = useTerminology()

const NOW = new Date()
const WARN_DAYS = 14

/**
 * Get resources for a session, enriched with expiry data from props.resources.
 * @param {Object} session
 * @returns {Object[]}
 */
function sessionResources(session) {
  if (!session.resources?.length) return []
  return session.resources.map((sr) => {
    const full = props.resources.find((r) => r.id === sr.id)
    return { ...sr, ...full }
  })
}

/**
 * @param {Object} res
 * @returns {boolean}
 */
function isExpiringSoon(res) {
  if (!res.next_due_date) return false
  const due = new Date(res.next_due_date)
  const diff = (due - NOW) / (1000 * 60 * 60 * 24)
  return diff > 0 && diff <= WARN_DAYS
}

/**
 * @param {Object} res
 * @returns {boolean}
 */
function isExpired(res) {
  if (!res.next_due_date) return false
  return new Date(res.next_due_date) <= NOW
}

function getFlowType(session) {
  return session.booking_flow_type || 'check_in_out'
}

function getStartLabel(session) {
  return flowTimeLabel(getFlowType(session), 'start')
}

function getEndLabel(session) {
  return flowTimeLabel(getFlowType(session), 'end')
}

function getStartTime(session) {
  return session.start_time || session.drop_off_time || session.pickup_time || session.checkin_time || session.outbound_time || ''
}

function getEndTime(session) {
  return session.end_time || session.pickup_time || session.dropoff_time || session.checkout_time || session.return_time || ''
}

/**
 * @param {string} dateStr
 * @returns {string}
 */
function formatDate(dateStr) {
  if (!dateStr) return ''
  return new Date(dateStr).toLocaleDateString(undefined, { dateStyle: 'medium' })
}

/**
 * @param {string} dateStr
 * @returns {string}
 */
function formatDateTime(dateStr) {
  if (!dateStr) return ''
  return new Date(dateStr).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}
</script>
