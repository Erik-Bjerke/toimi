<template>
  <div class="space-y-4">
    <!-- Tabs -->
    <div role="tablist" class="tabs tabs-border">
      <button
        v-for="tab in tabs"
        :key="tab.key"
        role="tab"
        class="tab"
        :class="{ 'tab-active': activeTab === tab.key }"
        type="button"
        @click="activeTab = tab.key"
      >
        {{ tab.label }}
      </button>
    </div>

    <!-- General Tab -->
    <div v-show="activeTab === 'general'" class="space-y-4">
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div class="flex flex-col">
          <label class="label"><span class="text-sm">Service name</span></label>
          <input v-model="form.name" type="text" class="input w-full" placeholder="Service name" />
        </div>
        <div class="flex flex-col">
          <label class="label"><span class="text-sm">Type</span></label>
          <input v-model="form.type" type="text" class="input w-full" placeholder="e.g. walking, grooming" />
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div class="flex flex-col">
          <label class="label"><span class="text-sm">Price (pence/cents)</span></label>
          <input v-model.number="form.pricing" type="number" class="input w-full" min="0" placeholder="0" />
        </div>
        <div class="flex flex-col">
          <label class="label"><span class="text-sm">Color</span></label>
          <input v-model="form.color" type="color" class="input w-16 h-10 p-1 cursor-pointer" />
        </div>
      </div>

      <div class="flex flex-col">
        <label class="label cursor-pointer justify-start gap-2">
          <input v-model="form.enabled" type="checkbox" class="toggle toggle-primary" />
          <span class="text-sm">Enabled</span>
        </label>
      </div>

      <!-- Flow Type -->
      <ServiceFlowTypeSelector v-model="form.bookingFlowType" />

      <!-- Operating Hours -->
      <div class="divider text-sm">Operating Hours</div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div class="flex flex-col">
          <label class="label"><span class="text-sm">Start hour</span></label>
          <input v-model="form.hour" type="time" class="input w-full" />
        </div>
        <div class="flex flex-col">
          <label class="label"><span class="text-sm">End hour</span></label>
          <input v-model="form.endHour" type="time" class="input w-full" />
        </div>
      </div>
      <div class="flex flex-col">
        <label class="label"><span class="text-sm">Cut-off time</span></label>
        <input v-model="form.cutOffTime" type="time" class="input w-48" />
      </div>

      <!-- Time Slots -->
      <div class="divider text-sm">Time Slots</div>
      <div class="flex flex-col">
        <label class="label cursor-pointer justify-start gap-2">
          <input v-model="form.fetchTimesEnabled" type="checkbox" class="toggle toggle-primary" />
          <span class="text-sm">Enable time slots</span>
        </label>
      </div>
      <template v-if="form.fetchTimesEnabled">
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div class="flex flex-col">
            <label class="label"><span class="text-sm">Duration (min)</span></label>
            <input v-model.number="form.fetchTimesDuration" type="number" class="input-sm" min="15" step="15" />
          </div>
          <div class="flex flex-col">
            <label class="label cursor-pointer justify-start gap-2">
              <input v-model="form.fetchTimesMandatory" type="checkbox" class="checkbox checkbox-sm" />
              <span class="text-sm">Mandatory</span>
            </label>
          </div>
          <div class="flex flex-col">
            <label class="label cursor-pointer justify-start gap-2">
              <input v-model="form.fetchTimesFormat24h" type="checkbox" class="checkbox checkbox-sm" />
              <span class="text-sm">24h format</span>
            </label>
          </div>
          <div class="flex flex-col">
            <label class="label cursor-pointer justify-start gap-2">
              <input v-model="form.fetchTimesPreventOverrun" type="checkbox" class="checkbox checkbox-sm" />
              <span class="text-sm">Prevent overrun</span>
            </label>
          </div>
        </div>
      </template>

      <!-- Resource Limits -->
      <div class="divider text-sm">Resource Limits</div>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div class="flex flex-col">
          <label class="label"><span class="text-sm">Total limit</span></label>
          <input v-model.number="form.resourcesLimit" type="number" class="input w-full" min="0" />
        </div>
        <div class="flex flex-col">
          <label class="label"><span class="text-sm">Large resources limit</span></label>
          <input v-model.number="form.largeResourcesLimit" type="number" class="input w-full" min="0" />
        </div>
        <div class="flex flex-col">
          <label class="label cursor-pointer justify-start gap-2">
            <input v-model="form.doLargeResourcesLimit" type="checkbox" class="checkbox checkbox-sm" />
            <span class="text-sm">Enable large limit</span>
          </label>
        </div>
      </div>
      <div class="flex flex-col">
        <label class="label cursor-pointer justify-start gap-2">
          <input v-model="form.dailyResourcesLimitEnabled" type="checkbox" class="toggle toggle-sm toggle-primary" />
          <span class="text-sm">Enable daily resource limits per weekday</span>
        </label>
      </div>

      <!-- Workdays -->
      <div class="divider text-sm">Workdays</div>
      <UiWeekdaysPicker v-model="form.workdays" />
    </div>

    <!-- Discounts Tab -->
    <div v-show="activeTab === 'discounts'">
      <ServiceDiscountsEditor v-model="discounts" />
    </div>

    <!-- Cancellations Tab -->
    <div v-show="activeTab === 'cancellations'" class="space-y-4">
      <div class="flex flex-col">
        <label class="label cursor-pointer justify-start gap-2">
          <input v-model="cancellation.enabled" type="checkbox" class="toggle toggle-primary" />
          <span class="text-sm">Allow cancellations</span>
        </label>
      </div>
      <template v-if="cancellation.enabled">
        <div class="flex flex-col">
          <label class="label"><span class="text-sm">Cancellation hours before</span></label>
          <input v-model.number="cancellation.hours_before" type="number" class="input w-48" min="0" />
        </div>
        <div class="flex flex-col">
          <label class="label cursor-pointer justify-start gap-2">
            <input v-model="cancellation.auto_refund" type="checkbox" class="checkbox checkbox-sm" />
            <span class="text-sm">Auto-refund on cancellation</span>
          </label>
        </div>
        <div v-if="cancellation.auto_refund" class="flex flex-col">
          <label class="label"><span class="text-sm">Auto-refund hours</span></label>
          <input v-model.number="cancellation.auto_refund_hours" type="number" class="input w-48" min="0" />
        </div>
        <div class="flex flex-col">
          <label class="label cursor-pointer justify-start gap-2">
            <input v-model="cancellation.rescheduling_enabled" type="checkbox" class="checkbox checkbox-sm" />
            <span class="text-sm">Allow rescheduling</span>
          </label>
        </div>
        <div v-if="cancellation.rescheduling_enabled" class="flex flex-col">
          <label class="label"><span class="text-sm">Rescheduling hours before</span></label>
          <input v-model.number="cancellation.rescheduling_hours_before" type="number" class="input w-48" min="0" />
        </div>
      </template>
    </div>

    <!-- Exclusions Tab -->
    <div v-show="activeTab === 'exclusions'">
      <ServiceExclusionsEditor v-model="exclusions" />
    </div>

    <!-- Custom Prices Tab -->
    <div v-show="activeTab === 'customPrices'">
      <ServiceCustomPricesEditor v-model="customPrices" />
    </div>

    <!-- Error / Success -->
    <div v-if="error" class="alert alert-error">
      <span>{{ error }}</span>
    </div>
    <div v-if="success" class="alert alert-success">
      <span>{{ success }}</span>
    </div>

    <!-- Actions -->
    <div class="flex gap-2">
      <button type="button" class="btn btn-primary" :disabled="saving" @click="handleSave">
        <span v-if="saving" class="loading loading-spinner loading-sm" />
        {{ isNew ? 'Create Service' : 'Save Changes' }}
      </button>
      <NuxtLink to="/services" class="btn btn-ghost">Cancel</NuxtLink>
    </div>
  </div>
</template>

<script setup>
import { validateCreateService, validateUpdateService } from '~~/shared/service.js'

/**
 * ServiceForm — tabbed form for service editing.
 * Tabs: General, Discounts, Cancellations, Exclusions, Custom Prices.
 * Validates: Requirements 9.1–9.10
 */
const props = defineProps({
  /** Existing service data (null for create mode) */
  service: { type: Object, default: null },
})

const emit = defineEmits(['saved'])

const { createService, updateService, updateDiscounts, updateExclusions, updateCustomPrices } = useServices()

const isNew = computed(() => !props.service?.id)

const activeTab = ref('general')
const tabs = [
  { key: 'general', label: 'General' },
  { key: 'discounts', label: 'Discounts' },
  { key: 'cancellations', label: 'Cancellations' },
  { key: 'exclusions', label: 'Exclusions' },
  { key: 'customPrices', label: 'Custom Prices' },
]

const defaultWorkdays = {
  monday: true, tuesday: true, wednesday: true, thursday: true, friday: true,
  saturday: false, sunday: false,
}

const form = ref({
  name: '',
  type: '',
  pricing: 0,
  color: '#3b82f6',
  enabled: true,
  bookingFlowType: 'drop_off_first',
  hour: '08:00',
  endHour: '18:00',
  cutOffTime: '',
  fetchTimesEnabled: false,
  fetchTimesDuration: 60,
  fetchTimesMandatory: false,
  fetchTimesFormat24h: false,
  fetchTimesPreventOverrun: false,
  resourcesLimit: 0,
  largeResourcesLimit: 0,
  doLargeResourcesLimit: false,
  dailyResourcesLimitEnabled: false,
  workdays: { ...defaultWorkdays },
})

const cancellation = ref({
  enabled: false,
  hours_before: 24,
  auto_refund: false,
  auto_refund_hours: 24,
  rescheduling_enabled: false,
  rescheduling_hours_before: 24,
})

const discounts = ref([])
const exclusions = ref([])
const customPrices = ref([])

const saving = ref(false)
const error = ref('')
const success = ref('')

// Populate form from existing service
watch(
  () => props.service,
  (svc) => {
    if (!svc) return
    form.value = {
      name: svc.name || '',
      type: svc.type || '',
      pricing: svc.pricing || 0,
      color: svc.color || '#3b82f6',
      enabled: svc.enabled !== false,
      bookingFlowType: svc.booking_flow_type || 'drop_off_first',
      hour: svc.hour || '08:00',
      endHour: svc.end_hour || '18:00',
      cutOffTime: svc.cut_off_time || '',
      fetchTimesEnabled: svc.fetch_times_enabled || false,
      fetchTimesDuration: svc.fetch_times_duration || 60,
      fetchTimesMandatory: svc.fetch_times_mandatory || false,
      fetchTimesFormat24h: svc.fetch_times_format_24h || false,
      fetchTimesPreventOverrun: svc.fetch_times_prevent_overrun || false,
      resourcesLimit: svc.resources_limit || 0,
      largeResourcesLimit: svc.large_resources_limit || 0,
      doLargeResourcesLimit: svc.do_large_resources_limit || false,
      dailyResourcesLimitEnabled: svc.daily_resources_limit_enabled || false,
      workdays: svc.workdays || { ...defaultWorkdays },
    }
    if (svc.cancellation) {
      cancellation.value = { ...cancellation.value, ...svc.cancellation }
    }
    discounts.value = svc.discounts || []
    exclusions.value = svc.exclusions || []
    customPrices.value = svc.customPrices || svc.custom_prices || []
  },
  { immediate: true },
)

async function handleSave() {
  error.value = ''
  success.value = ''

  const payload = { ...form.value }

  if (isNew.value) {
    const errors = validateCreateService(payload)
    if (errors.length) {
      error.value = errors[0]
      return
    }
  } else {
    const errors = validateUpdateService(payload)
    if (errors.length) {
      error.value = errors[0]
      return
    }
  }

  // Include cancellation in the main update
  if (cancellation.value.enabled) {
    payload.cancellation = cancellation.value
  }

  saving.value = true
  try {
    let svc
    if (isNew.value) {
      svc = await createService(payload)
    } else {
      svc = await updateService(props.service.id, payload)
    }

    // Save sub-resources for existing services
    const serviceId = svc?.id || props.service?.id
    if (serviceId) {
      await Promise.all([
        updateDiscounts(serviceId, discounts.value),
        updateExclusions(serviceId, exclusions.value),
        updateCustomPrices(serviceId, customPrices.value),
      ])
    }

    success.value = isNew.value ? 'Service created' : 'Service updated'
    emit('saved', svc)
  } catch (err) {
    error.value = err?.data?.message || err?.message || 'Failed to save service'
  } finally {
    saving.value = false
  }
}
</script>
