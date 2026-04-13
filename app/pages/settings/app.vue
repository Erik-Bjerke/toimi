<template>
  <div class="p-4 lg:p-6 max-w-2xl mx-auto space-y-5">
    <!-- Forbidden -->
    <div v-if="!isAdmin" class="alert alert-error">
      <Icon name="heroicons:shield-exclamation" class="w-5 h-5" />
      <span>You do not have permission to access this page.</span>
    </div>

    <div v-else-if="loadingSettings" class="flex justify-center py-16">
      <span class="loading loading-spinner loading-md text-primary" />
    </div>

    <template v-else>
      <!-- General settings -->
      <div class="card bg-base-100 shadow-sm">
        <div class="card-body p-5 space-y-4">
          <h2 class="text-sm font-semibold text-base-content/70 uppercase tracking-wider">General</h2>

          <div class="flex items-end gap-2">
            <fieldset class="fieldset flex-1">
              <legend class="fieldset-legend">Calendar months ahead</legend>
              <UiAppNumberInput
                v-model="settingsMap.calendar_months_ahead"
                :min="1"
                :max="12"
                layout="right"
                size="sm"
              />
            </fieldset>
            <button class="btn btn-primary btn-sm" :disabled="savingKey === 'calendar_months_ahead'" @click="save('calendar_months_ahead')">
              <span v-if="savingKey === 'calendar_months_ahead'" class="loading loading-spinner loading-xs" />
              Save
            </button>
          </div>

          <div class="flex items-end gap-2">
            <fieldset class="fieldset flex-1">
              <legend class="fieldset-legend">Max resources per booking</legend>
              <UiAppNumberInput
                v-model="settingsMap.max_resources_per_booking"
                :min="1"
                :max="100"
                layout="right"
                size="sm"
              />
            </fieldset>
            <button class="btn btn-primary btn-sm" :disabled="savingKey === 'max_resources_per_booking'" @click="save('max_resources_per_booking')">
              <span v-if="savingKey === 'max_resources_per_booking'" class="loading loading-spinner loading-xs" />
              Save
            </button>
          </div>

          <div class="flex items-end gap-2">
            <fieldset class="fieldset flex-1">
              <legend class="fieldset-legend">Default currency</legend>
              <input
                v-model="settingsMap.default_currency"
                type="text"
                class="input w-full"
                placeholder="GBP"
              />
            </fieldset>
            <button class="btn btn-primary btn-sm" :disabled="savingKey === 'default_currency'" @click="save('default_currency')">
              <span v-if="savingKey === 'default_currency'" class="loading loading-spinner loading-xs" />
              Save
            </button>
          </div>

          <div class="flex items-end gap-2">
            <fieldset class="fieldset flex-1">
              <legend class="fieldset-legend">Time format</legend>
              <select v-model="settingsMap.time_format" class="select w-full">
                <option value="12h">12-hour</option>
                <option value="24h">24-hour</option>
              </select>
            </fieldset>
            <button class="btn btn-primary btn-sm" :disabled="savingKey === 'time_format'" @click="save('time_format')">
              <span v-if="savingKey === 'time_format'" class="loading loading-spinner loading-xs" />
              Save
            </button>
          </div>
        </div>
      </div>

      <!-- Toggle settings -->
      <div class="card bg-base-100 shadow-sm">
        <div class="card-body p-5 space-y-1">
          <h2 class="text-sm font-semibold text-base-content/70 uppercase tracking-wider mb-3">Notifications &amp; Behaviour</h2>

          <label class="flex items-center justify-between py-2.5 cursor-pointer">
            <span class="text-sm">Email notifications enabled</span>
            <input
              type="checkbox"
              class="toggle toggle-sm toggle-primary"
              :checked="settingsMap.notification_email_enabled"
              @change="toggleSetting('notification_email_enabled', $event)"
            />
          </label>

          <label class="flex items-center justify-between py-2.5 cursor-pointer">
            <span class="text-sm">SMS notifications enabled</span>
            <input
              type="checkbox"
              class="toggle toggle-sm toggle-primary"
              :checked="settingsMap.notification_sms_enabled"
              @change="toggleSetting('notification_sms_enabled', $event)"
            />
          </label>

          <label class="flex items-center justify-between py-2.5 cursor-pointer">
            <span class="text-sm">Booking confirmation required</span>
            <input
              type="checkbox"
              class="toggle toggle-sm toggle-primary"
              :checked="settingsMap.booking_confirmation_required"
              @change="toggleSetting('booking_confirmation_required', $event)"
            />
          </label>
        </div>
      </div>

      <!-- Status messages -->
      <div v-if="saveError" class="alert alert-error alert-sm">
        <span class="text-sm">{{ saveError }}</span>
      </div>
      <div v-if="saveSuccess" class="alert alert-success alert-sm">
        <span class="text-sm">{{ saveSuccess }}</span>
      </div>
    </template>
  </div>
</template>

<script setup>
definePageMeta({
  middleware: 'auth',
})

const { settings, fetchSettings, updateSetting } = useCompany()
const { isAdmin } = usePermissions()

const loadingSettings = ref(true)
const savingKey = ref('')
const saveError = ref('')
const saveSuccess = ref('')

const settingsMap = ref({
  calendar_months_ahead: 3,
  max_resources_per_booking: 6,
  time_format: '24h',
  notification_email_enabled: true,
  notification_sms_enabled: false,
  default_currency: 'GBP',
  booking_confirmation_required: false,
})

onMounted(async () => {
  if (!isAdmin.value) {
    loadingSettings.value = false
    return
  }
  try {
    await fetchSettings()
    for (const s of settings.value) {
      if (s.key in settingsMap.value) {
        settingsMap.value[s.key] = s.value
      }
    }
  } finally {
    loadingSettings.value = false
  }
})

async function save(key) {
  saveError.value = ''
  saveSuccess.value = ''
  savingKey.value = key
  try {
    await updateSetting(key, settingsMap.value[key])
    saveSuccess.value = `${key} updated`
  } catch (err) {
    saveError.value = err?.data?.message || err?.message || 'Failed to save setting'
  } finally {
    savingKey.value = ''
  }
}

async function toggleSetting(key, event) {
  const val = event.target.checked
  settingsMap.value[key] = val
  await save(key)
}
</script>
