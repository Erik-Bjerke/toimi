<template>
  <div class="card bg-base-100 shadow-sm border border-base-300">
    <div class="card-body space-y-4">
      <h2 class="card-title text-lg">
        {{ mandate ? $t('recurring.editMandate') : $t('recurring.createMandate') }}
      </h2>

      <form @submit.prevent="handleSubmit">
        <!-- Client selector (create mode only) -->
        <div v-if="!mandate" class="form-control">
          <label class="label">
            <span class="label-text">{{ $t('recurring.client') }}</span>
          </label>
          <input
            v-model="clientSearch"
            type="text"
            class="input input-bordered w-full"
            :placeholder="$t('recurring.searchClient')"
            @input="onClientSearch"
          />
          <ul v-if="clientResults.length" class="menu bg-base-200 rounded-box mt-1 max-h-40 overflow-y-auto">
            <li v-for="c in clientResults" :key="c.id || c.user_id">
              <button type="button" @click="selectClient(c)">
                {{ c.user_name || c.name }} — {{ c.user_phone || c.phone }}
              </button>
            </li>
          </ul>
          <div v-if="selectedClient" class="badge badge-outline mt-2">
            {{ selectedClient.user_name || selectedClient.name }}
            <button type="button" class="ml-1" @click="selectedClient = null">✕</button>
          </div>
        </div>

        <!-- Service selector -->
        <div class="form-control">
          <label class="label">
            <span class="label-text">{{ $t('recurring.service') }}</span>
          </label>
          <select v-model="form.serviceId" class="select select-bordered w-full">
            <option value="">{{ $t('recurring.selectService') }}</option>
            <option v-for="svc in services" :key="svc.id" :value="svc.id">
              {{ svc.name }}
            </option>
          </select>
        </div>

        <!-- Resource selector -->
        <div class="form-control">
          <label class="label">
            <span class="label-text">{{ $t('recurring.resources') }}</span>
          </label>
          <div class="flex flex-wrap gap-2">
            <label
              v-for="res in resources"
              :key="res.id"
              class="label cursor-pointer gap-2 border border-base-300 rounded-lg px-3 py-1"
              :class="{ 'bg-primary text-primary-content': form.resourceIds.includes(res.id) }"
            >
              <input
                type="checkbox"
                class="checkbox checkbox-sm checkbox-primary"
                :checked="form.resourceIds.includes(res.id)"
                @change="toggleResource(res.id)"
              />
              <span class="label-text" :class="{ 'text-primary-content': form.resourceIds.includes(res.id) }">{{ res.name }}</span>
            </label>
          </div>
        </div>

        <!-- Schedule editor -->
        <ScheduleEditor
          :schedule-type="form.scheduleType"
          :schedule-config="form.scheduleConfig"
          @update:schedule-type="form.scheduleType = $event"
          @update:schedule-config="form.scheduleConfig = $event"
        />

        <!-- Start date -->
        <div class="form-control">
          <label class="label">
            <span class="label-text">{{ $t('recurring.startDate') }}</span>
          </label>
          <input v-model="form.startDate" type="date" class="input input-bordered w-full" />
        </div>

        <!-- End date (optional) -->
        <div class="form-control">
          <label class="label">
            <span class="label-text">{{ $t('recurring.endDate') }}</span>
          </label>
          <input v-model="form.endDate" type="date" class="input input-bordered w-full" />
        </div>

        <!-- Skip dates -->
        <div class="form-control">
          <label class="label">
            <span class="label-text">{{ $t('recurring.skipDates') }}</span>
          </label>
          <div class="flex gap-2">
            <input v-model="skipDateInput" type="date" class="input input-bordered flex-1" />
            <button type="button" class="btn btn-ghost btn-sm" @click="addSkipDate">+</button>
          </div>
          <div v-if="form.skipDates.length" class="flex flex-wrap gap-1 mt-2">
            <span v-for="(sd, idx) in form.skipDates" :key="idx" class="badge badge-outline gap-1">
              {{ sd }}
              <button type="button" @click="form.skipDates.splice(idx, 1)">✕</button>
            </span>
          </div>
        </div>

        <!-- Payment timing -->
        <div class="form-control">
          <label class="label">
            <span class="label-text">{{ $t('recurring.paymentTiming') }}</span>
          </label>
          <select v-model="form.paymentTiming" class="select select-bordered w-full">
            <option value="advance">{{ $t('recurring.advance') }}</option>
            <option value="arrears">{{ $t('recurring.arrears') }}</option>
          </select>
        </div>

        <!-- Payment interval -->
        <div class="form-control">
          <label class="label">
            <span class="label-text">{{ $t('recurring.paymentInterval') }}</span>
          </label>
          <select v-model="form.paymentInterval" class="select select-bordered w-full">
            <option value="weekly">{{ $t('recurring.weekly') }}</option>
            <option value="monthly">{{ $t('recurring.monthly') }}</option>
          </select>
        </div>

        <!-- Lead time months -->
        <div class="form-control">
          <label class="label">
            <span class="label-text">{{ $t('recurring.leadTimeMonths') }}</span>
          </label>
          <input
            v-model.number="form.leadTimeMonths"
            type="number"
            min="1"
            max="12"
            class="input input-bordered w-full"
          />
        </div>

        <!-- Reschedule checkbox (edit mode only) -->
        <div v-if="mandate" class="form-control mt-2">
          <label class="label cursor-pointer gap-2">
            <span class="label-text">{{ $t('recurring.reschedule') }}</span>
            <input v-model="form.reschedule" type="checkbox" class="toggle toggle-primary toggle-sm" />
          </label>
          <span class="text-xs text-base-content/50 ml-1">{{ $t('recurring.rescheduleHint') }}</span>
        </div>

        <!-- Validation errors -->
        <div v-if="validationErrors.length" class="alert alert-error mt-3">
          <ul class="list-disc list-inside text-sm">
            <li v-for="(err, i) in validationErrors" :key="i">{{ err }}</li>
          </ul>
        </div>

        <!-- Actions -->
        <div class="flex justify-end gap-2 mt-6">
          <button type="button" class="btn btn-ghost btn-sm" @click="emit('cancel')">
            {{ $t('common.cancel') }}
          </button>
          <button type="submit" class="btn btn-primary btn-sm">
            {{ $t('common.save') }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<script setup>
import { validateCreateMandate } from '~/shared/recurringBooking.js'

/**
 * MandateForm — create/edit mandate form.
 * Props: mandate (optional, for edit mode).
 * Emits: submit, cancel.
 */
const props = defineProps({
  mandate: { type: Object, default: null },
})

const emit = defineEmits(['submit', 'cancel'])

const { t } = useI18n()
const { services, fetchServices } = useServices()
const { resources, fetchResources } = useResources()
const { searchClients, searchResults } = useClients()

const selectedClient = ref(null)
const clientSearch = ref('')
const clientResults = ref([])
const skipDateInput = ref('')
const validationErrors = ref([])
let searchTimer = null

const form = reactive({
  serviceId: props.mandate?.service_id || '',
  resourceIds: props.mandate?.resource_ids || [],
  scheduleType: props.mandate?.schedule_type || 'weekly',
  scheduleConfig: props.mandate?.schedule_config || {},
  startDate: props.mandate?.start_date?.slice(0, 10) || '',
  endDate: props.mandate?.end_date?.slice(0, 10) || '',
  skipDates: props.mandate?.skip_dates?.map((d) => d.slice(0, 10)) || [],
  paymentTiming: props.mandate?.payment_timing || 'advance',
  paymentInterval: props.mandate?.payment_interval || 'monthly',
  leadTimeMonths: props.mandate?.lead_time_months ?? 3,
  reschedule: false,
})

onMounted(async () => {
  await Promise.all([fetchServices(), fetchResources()])
})

function onClientSearch() {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(async () => {
    if (clientSearch.value.length < 2) {
      clientResults.value = []
      return
    }
    await searchClients(clientSearch.value, { limit: 10 })
    clientResults.value = searchResults.value
  }, 300)
}

function selectClient(client) {
  selectedClient.value = client
  clientSearch.value = ''
  clientResults.value = []
}

function toggleResource(id) {
  const idx = form.resourceIds.indexOf(id)
  if (idx === -1) {
    form.resourceIds.push(id)
  } else {
    form.resourceIds.splice(idx, 1)
  }
}

function addSkipDate() {
  if (skipDateInput.value && !form.skipDates.includes(skipDateInput.value)) {
    form.skipDates.push(skipDateInput.value)
    form.skipDates.sort()
  }
  skipDateInput.value = ''
}

function handleSubmit() {
  validationErrors.value = []

  const payload = {
    serviceId: form.serviceId,
    resourceIds: form.resourceIds,
    scheduleType: form.scheduleType,
    scheduleConfig: form.scheduleConfig,
    startDate: form.startDate,
    endDate: form.endDate || undefined,
    skipDates: form.skipDates.length ? form.skipDates : undefined,
    paymentTiming: form.paymentTiming,
    paymentInterval: form.paymentInterval,
    leadTimeMonths: form.leadTimeMonths,
  }

  if (!props.mandate && selectedClient.value) {
    payload.userId = selectedClient.value.user_id || selectedClient.value.id
  }

  const errors = validateCreateMandate(payload)
  if (errors.length) {
    validationErrors.value = errors
    return
  }

  if (props.mandate) {
    payload.reschedule = form.reschedule
  }

  emit('submit', payload)
}
</script>
