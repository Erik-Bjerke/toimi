<template>
  <div class="space-y-6">
    <!-- Step indicator -->
    <ul class="steps steps-horizontal w-full">
      <li class="step" :class="{ 'step-primary': step >= 1 }">Service</li>
      <li class="step" :class="{ 'step-primary': step >= 2 }">Date &amp; Time</li>
      <li class="step" :class="{ 'step-primary': step >= 3 }">Resources</li>
      <li class="step" :class="{ 'step-primary': step >= 4 }">Review</li>
    </ul>

    <!-- Step 1: Select service -->
    <div v-if="step === 1" class="space-y-4">
      <h2 class="text-lg font-semibold">Select a Service</h2>
      <div v-if="servicesLoading" class="flex justify-center py-8">
        <span class="loading loading-spinner loading-md" />
      </div>
      <div v-else class="grid gap-3 sm:grid-cols-2">
        <button
          v-for="svc in services"
          :key="svc.id"
          type="button"
          class="card card-compact bg-base-100 border cursor-pointer text-left transition-shadow hover:shadow-md"
          :class="form.serviceId === svc.id ? 'border-primary shadow-md' : 'border-base-300'"
          @click="selectService(svc)"
        >
          <div class="card-body p-3">
            <div class="flex items-center gap-2">
              <span class="w-3 h-3 rounded-full" :style="{ backgroundColor: svc.color || '#888' }" />
              <span class="font-medium text-sm">{{ svc.name }}</span>
            </div>
            <p v-if="svc.pricing" class="text-xs text-base-content/60 mt-1">
              {{ formatPrice(svc.pricing) }}
            </p>
          </div>
        </button>
      </div>
      <div class="flex justify-end">
        <button class="btn btn-primary btn-sm" :disabled="!form.serviceId" @click="step = 2">
          Next
        </button>
      </div>
    </div>

    <!-- Step 2: Select date(s) and time -->
    <div v-if="step === 2" class="space-y-4">
      <h2 class="text-lg font-semibold">Select Date &amp; Time</h2>

      <div class="form-control">
        <label class="label"><span class="label-text">Date</span></label>
        <input v-model="dateInput" type="date" class="input input-bordered input-sm w-full" />
        <button
          v-if="dateInput && !form.dates.includes(dateInput)"
          type="button"
          class="btn btn-xs btn-outline mt-2 self-start"
          @click="addDate"
        >
          + Add date
        </button>
      </div>

      <div v-if="form.dates.length" class="flex flex-wrap gap-2">
        <span v-for="(d, i) in form.dates" :key="d" class="badge badge-outline gap-1">
          {{ d }}
          <button type="button" class="btn btn-ghost btn-xs px-0" @click="form.dates.splice(i, 1)">✕</button>
        </span>
      </div>

      <!-- Time selector -->
      <FetchTimesSelector
        v-if="form.serviceId && form.dates.length"
        :service-id="form.serviceId"
        :date="form.dates[0]"
        :flow-type="selectedFlowType"
        v-model="form.startTime"
      />

      <!-- Location fields for pickup_first / bidirectional -->
      <template v-if="showLocationFields">
        <div class="form-control">
          <label class="label"><span class="label-text">Pickup Address</span></label>
          <input
            v-model="form.pickupAddress.line1"
            type="text"
            class="input input-bordered input-sm w-full"
            placeholder="Address line 1"
          />
        </div>
        <div class="form-control">
          <label class="label"><span class="label-text">Drop-off Address (optional)</span></label>
          <input
            v-model="form.dropoffAddress.line1"
            type="text"
            class="input input-bordered input-sm w-full"
            placeholder="Address line 1"
          />
        </div>
      </template>

      <div class="flex justify-between">
        <button class="btn btn-ghost btn-sm" @click="step = 1">Back</button>
        <button class="btn btn-primary btn-sm" :disabled="!form.dates.length" @click="step = 3">Next</button>
      </div>
    </div>

    <!-- Step 3: Select resources -->
    <div v-if="step === 3" class="space-y-4">
      <h2 class="text-lg font-semibold">Select Resources</h2>

      <div v-if="resourcesLoading" class="flex justify-center py-8">
        <span class="loading loading-spinner loading-md" />
      </div>
      <div v-else-if="!availableResources.length" class="text-sm text-base-content/60">
        No resources available.
      </div>
      <div v-else class="space-y-2">
        <label
          v-for="res in availableResources"
          :key="res.id"
          class="flex items-center gap-3 p-3 rounded-lg border cursor-pointer hover:bg-base-200"
          :class="form.resourceIds.includes(res.id) ? 'border-primary bg-primary/5' : 'border-base-300'"
        >
          <input
            type="checkbox"
            class="checkbox checkbox-sm checkbox-primary"
            :checked="form.resourceIds.includes(res.id)"
            @change="toggleResource(res.id)"
          />
          <span class="text-sm font-medium">{{ res.name }}</span>
        </label>
      </div>

      <ExclusionsWarning v-if="exclusions.length" :exclusions="exclusions" />

      <div class="flex justify-between">
        <button class="btn btn-ghost btn-sm" @click="step = 2">Back</button>
        <button class="btn btn-primary btn-sm" :disabled="!form.resourceIds.length" @click="goToReview">
          Next
        </button>
      </div>
    </div>

    <!-- Step 4: Review and confirm -->
    <div v-if="step === 4" class="space-y-4">
      <h2 class="text-lg font-semibold">Review Booking</h2>

      <div class="card bg-base-200 p-4 space-y-2 text-sm">
        <div><span class="font-medium">Service:</span> {{ selectedServiceName }}</div>
        <div><span class="font-medium">Dates:</span> {{ form.dates.join(', ') }}</div>
        <div v-if="form.startTime"><span class="font-medium">Time:</span> {{ form.startTime }}</div>
        <div><span class="font-medium">Resources:</span> {{ form.resourceIds.length }} selected</div>
        <div v-if="priceResult">
          <span class="font-medium">Price:</span> {{ formatPrice(priceResult.totalPrice) }}
          <span v-if="priceResult.discountsApplied?.length" class="text-success text-xs ml-1">
            ({{ priceResult.discountsApplied.length }} discount{{ priceResult.discountsApplied.length > 1 ? 's' : '' }} applied)
          </span>
        </div>
        <div v-if="form.comment"><span class="font-medium">Comment:</span> {{ form.comment }}</div>
      </div>

      <!-- Comment -->
      <div class="form-control">
        <label class="label"><span class="label-text">Comment (optional)</span></label>
        <textarea
          v-model="form.comment"
          class="textarea textarea-bordered textarea-sm w-full"
          rows="2"
          placeholder="Any notes for the service provider…"
        />
      </div>

      <!-- Validation errors -->
      <div v-if="validationErrors.length" class="alert alert-error text-sm">
        <ul class="list-disc list-inside">
          <li v-for="(err, i) in validationErrors" :key="i">{{ err }}</li>
        </ul>
      </div>

      <p v-if="submitError" class="text-error text-sm">{{ submitError }}</p>

      <div class="flex justify-between">
        <button class="btn btn-ghost btn-sm" @click="step = 3">Back</button>
        <button class="btn btn-primary btn-sm" :disabled="submitting" @click="confirmBooking">
          <span v-if="submitting" class="loading loading-spinner loading-xs" />
          Confirm Booking
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { validateCreateBooking } from '~/shared/booking.js'

/**
 * BookingForm — multi-step booking form with flow-type awareness.
 * Merged from 4 old components: NewBooking, FetchTimesSelector, FirstBookingSummary, CheckoutForm.
 *
 * Validates: Requirements 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 10.8, 28.2, 28.3, 28.4, 28.5, 40.2
 */
const emit = defineEmits(['created'])

const { services, loading: servicesLoading, fetchServices } = useServices()
const { createBooking, calculatePrice } = useBooking()
const { fetchSessions } = useServiceSessions()

const step = ref(1)
const dateInput = ref('')
const priceResult = ref(null)
const submitting = ref(false)
const submitError = ref('')
const validationErrors = ref([])
const exclusions = ref([])

// Resources
const availableResources = ref([])
const resourcesLoading = ref(false)

const form = reactive({
  serviceId: '',
  dates: [],
  startTime: '',
  endTime: '',
  resourceIds: [],
  comment: '',
  paymentMethod: '',
  pickupAddress: { line1: '' },
  dropoffAddress: { line1: '' },
})

const selectedService = computed(() =>
  services.value.find((s) => s.id === form.serviceId)
)

const selectedServiceName = computed(() => selectedService.value?.name || '')

const selectedFlowType = computed(() =>
  selectedService.value?.bookingFlowType || selectedService.value?.booking_flow_type || 'check_in_out'
)

const showLocationFields = computed(() =>
  ['pickup_first', 'bidirectional'].includes(selectedFlowType.value)
)

onMounted(() => {
  fetchServices()
})

function selectService(svc) {
  form.serviceId = svc.id
}

function addDate() {
  if (dateInput.value && !form.dates.includes(dateInput.value)) {
    form.dates.push(dateInput.value)
  }
}

function toggleResource(id) {
  const idx = form.resourceIds.indexOf(id)
  if (idx >= 0) form.resourceIds.splice(idx, 1)
  else form.resourceIds.push(id)
}

async function goToReview() {
  // Calculate price before showing review
  try {
    priceResult.value = await calculatePrice({
      serviceId: form.serviceId,
      dates: form.dates,
      resourceIds: form.resourceIds,
    })
  } catch {
    priceResult.value = null
  }
  step.value = 4
}

async function confirmBooking() {
  submitError.value = ''

  // Client-side validation
  const payload = {
    serviceId: form.serviceId,
    dates: form.dates,
    resourceIds: form.resourceIds,
    startTime: form.startTime || undefined,
    endTime: form.endTime || undefined,
    comment: form.comment || undefined,
    paymentMethod: form.paymentMethod || undefined,
  }

  if (showLocationFields.value) {
    if (form.pickupAddress.line1) payload.pickupAddress = { ...form.pickupAddress }
    if (form.dropoffAddress.line1) payload.dropoffAddress = { ...form.dropoffAddress }
  }

  const errors = validateCreateBooking(payload)
  if (errors.length) {
    validationErrors.value = errors
    return
  }
  validationErrors.value = []

  submitting.value = true
  try {
    const result = await createBooking(payload)
    emit('created', result)
  } catch (err) {
    submitError.value = err?.data?.message || err?.message || 'Failed to create booking.'
  } finally {
    submitting.value = false
  }
}

/**
 * @param {number} cents
 * @returns {string}
 */
function formatPrice(cents) {
  if (cents == null) return ''
  return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'GBP' }).format(cents / 100)
}

// Fetch resources when service is selected
watch(() => form.serviceId, async (id) => {
  if (!id) {
    availableResources.value = []
    return
  }
  resourcesLoading.value = true
  try {
    const data = await $fetch('/api/resource', { params: { serviceId: id } })
    availableResources.value = data.resources || []
    exclusions.value = data.exclusions || []
  } catch {
    availableResources.value = []
    exclusions.value = []
  } finally {
    resourcesLoading.value = false
  }
})
</script>
