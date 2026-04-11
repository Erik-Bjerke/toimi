<template>
  <div class="p-4 max-w-2xl mx-auto space-y-6">
    <h1 class="text-2xl font-bold">Application Settings</h1>

    <!-- Forbidden -->
    <div v-if="!isAdmin" class="alert alert-error">
      <span>You do not have permission to access this page.</span>
    </div>

    <div v-else-if="loadingSettings" class="flex justify-center py-12">
      <span class="loading loading-spinner loading-lg" />
    </div>

    <template v-else>
      <!-- Number settings -->
      <div class="card bg-base-100 shadow">
        <div class="card-body space-y-4">
          <h2 class="card-title text-lg">General</h2>

          <div class="form-control">
            <label class="label"><span class="label-text">Calendar months ahead</span></label>
            <div class="flex gap-2">
              <input
                v-model.number="settingsMap.calendar_months_ahead"
                type="number"
                min="1"
                max="12"
                class="input input-bordered w-full"
              />
              <button class="btn btn-primary btn-sm" :disabled="savingKey === 'calendar_months_ahead'" @click="save('calendar_months_ahead')">
                <span v-if="savingKey === 'calendar_months_ahead'" class="loading loading-spinner loading-xs" />
                Save
              </button>
            </div>
          </div>

          <div class="form-control">
            <label class="label"><span class="label-text">Max resources per booking</span></label>
            <div class="flex gap-2">
              <input
                v-model.number="settingsMap.max_resources_per_booking"
                type="number"
                min="1"
                class="input input-bordered w-full"
              />
              <button class="btn btn-primary btn-sm" :disabled="savingKey === 'max_resources_per_booking'" @click="save('max_resources_per_booking')">
                <span v-if="savingKey === 'max_resources_per_booking'" class="loading loading-spinner loading-xs" />
                Save
              </button>
            </div>
          </div>

          <div class="form-control">
            <label class="label"><span class="label-text">Default currency</span></label>
            <div class="flex gap-2">
              <input
                v-model="settingsMap.default_currency"
                type="text"
                class="input input-bordered w-full"
                placeholder="GBP"
              />
              <button class="btn btn-primary btn-sm" :disabled="savingKey === 'default_currency'" @click="save('default_currency')">
                <span v-if="savingKey === 'default_currency'" class="loading loading-spinner loading-xs" />
                Save
              </button>
            </div>
          </div>

          <div class="form-control">
            <label class="label"><span class="label-text">Time format</span></label>
            <div class="flex gap-2">
              <select v-model="settingsMap.time_format" class="select select-bordered w-full">
                <option value="12h">12-hour</option>
                <option value="24h">24-hour</option>
              </select>
              <button class="btn btn-primary btn-sm" :disabled="savingKey === 'time_format'" @click="save('time_format')">
                <span v-if="savingKey === 'time_format'" class="loading loading-spinner loading-xs" />
                Save
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Toggle settings -->
      <div class="card bg-base-100 shadow">
        <div class="card-body space-y-4">
          <h2 class="card-title text-lg">Notifications &amp; Behaviour</h2>

          <div class="form-control">
            <label class="label cursor-pointer">
              <span class="label-text">Email notifications enabled</span>
              <input
                type="checkbox"
                class="toggle toggle-primary"
                :checked="settingsMap.notification_email_enabled"
                @change="toggleSetting('notification_email_enabled', $event)"
              />
            </label>
          </div>

          <div class="form-control">
            <label class="label cursor-pointer">
              <span class="label-text">SMS notifications enabled</span>
              <input
                type="checkbox"
                class="toggle toggle-primary"
                :checked="settingsMap.notification_sms_enabled"
                @change="toggleSetting('notification_sms_enabled', $event)"
              />
            </label>
          </div>

          <div class="form-control">
            <label class="label cursor-pointer">
              <span class="label-text">Booking confirmation required</span>
              <input
                type="checkbox"
                class="toggle toggle-primary"
                :checked="settingsMap.booking_confirmation_required"
                @change="toggleSetting('booking_confirmation_required', $event)"
              />
            </label>
          </div>
        </div>
      </div>

      <!-- Status messages -->
      <div v-if="saveError" class="alert alert-error">
        <span>{{ saveError }}</span>
      </div>
      <div v-if="saveSuccess" class="alert alert-success">
        <span>{{ saveSuccess }}</span>
      </div>
    </template>
  </div>
</template>

<script setup>
definePageMeta({
  layout: 'default',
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
    // Map settings array to key-value object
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
