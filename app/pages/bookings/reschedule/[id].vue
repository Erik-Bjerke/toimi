<template>
  <div class="max-w-lg mx-auto py-6 px-4">
    <h1 class="text-xl font-bold mb-6">Reschedule Session</h1>

    <!-- Loading -->
    <div v-if="loading" class="flex justify-center py-12">
      <span class="loading loading-spinner loading-lg" />
    </div>

    <!-- Error -->
    <div v-else-if="loadError" class="alert alert-error">
      <span>{{ loadError }}</span>
    </div>

    <!-- Reschedule form -->
    <template v-else-if="session">
      <div class="space-y-4">
        <!-- Current info -->
        <div class="card bg-base-200 p-4 text-sm space-y-1">
          <p><span class="font-medium">Service:</span> {{ session.service_name }}</p>
          <p><span class="font-medium">Current Date:</span> {{ formatDate(session.date || session.start_time) }}</p>
          <p v-if="currentTime"><span class="font-medium">Current Time:</span> {{ currentTime }}</p>
          <BookingStatusBadge :status="session.status" :flow-type="session.booking_flow_type" />
        </div>

        <!-- New date -->
        <div class="form-control">
          <label class="label"><span class="label-text font-medium">New Date</span></label>
          <input
            v-model="newDate"
            type="date"
            class="input input-bordered w-full"
          />
        </div>

        <!-- New time -->
        <FetchTimesSelector
          v-if="session.service_id && newDate"
          :service-id="session.service_id"
          :date="newDate"
          :flow-type="session.booking_flow_type || 'check_in_out'"
          v-model="newTime"
        />

        <!-- Error -->
        <p v-if="submitError" class="text-error text-sm">{{ submitError }}</p>

        <!-- Actions -->
        <div class="flex justify-between">
          <NuxtLink :to="`/bookings/${session.id}`" class="btn btn-ghost btn-sm">
            Cancel
          </NuxtLink>
          <button
            class="btn btn-primary btn-sm"
            :disabled="!newDate || submitting"
            @click="doReschedule"
          >
            <span v-if="submitting" class="loading loading-spinner loading-xs" />
            Reschedule
          </button>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
/**
 * Reschedule page — fetch session, select new date/time, submit.
 *
 * Validates: Requirements 11.10
 */
definePageMeta({
  layout: 'default',
  middleware: ['auth'],
})

const route = useRoute()
const router = useRouter()
const { fetchSession, currentSession, loading, rescheduleSession } = useServiceSessions()

const session = computed(() => currentSession.value)
const loadError = ref('')
const submitError = ref('')
const submitting = ref(false)
const newDate = ref('')
const newTime = ref('')

const currentTime = computed(() => {
  const s = session.value
  if (!s) return ''
  return s.start_time || s.drop_off_time || s.pickup_time || s.checkin_time || s.outbound_time || ''
})

onMounted(async () => {
  try {
    await fetchSession(route.params.id)
  } catch (err) {
    loadError.value = err?.data?.message || err?.message || 'Failed to load session.'
  }
})

async function doReschedule() {
  if (!newDate.value) return
  submitError.value = ''
  submitting.value = true
  try {
    await rescheduleSession(session.value.id, {
      newDate: newDate.value,
      newStartTime: newTime.value || undefined,
    })
    router.push(`/bookings/${session.value.id}`)
  } catch (err) {
    submitError.value = err?.data?.message || err?.message || 'Reschedule failed.'
  } finally {
    submitting.value = false
  }
}

function formatDate(dateStr) {
  if (!dateStr) return ''
  return new Date(dateStr).toLocaleDateString(undefined, { dateStyle: 'long' })
}
</script>
