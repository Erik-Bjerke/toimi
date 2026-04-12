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
      <div class="card bg-base-100 shadow-sm">
        <div class="card-body p-5 space-y-1">
          <h2 class="text-sm font-semibold text-base-content/70 uppercase tracking-wider mb-3">Notification Channels</h2>

          <label class="flex items-center justify-between py-2.5 cursor-pointer">
            <div class="flex items-center gap-3">
              <div class="w-8 h-8 rounded-lg bg-info/10 text-info flex items-center justify-center">
                <Icon name="heroicons:envelope" class="w-4 h-4" />
              </div>
              <span class="text-sm">Email notifications</span>
            </div>
            <input
              type="checkbox"
              class="toggle toggle-sm toggle-primary"
              :checked="prefs.email_notifications"
              @change="toggle('email_notifications', $event)"
            />
          </label>

          <label class="flex items-center justify-between py-2.5 cursor-pointer">
            <div class="flex items-center gap-3">
              <div class="w-8 h-8 rounded-lg bg-success/10 text-success flex items-center justify-center">
                <Icon name="heroicons:device-phone-mobile" class="w-4 h-4" />
              </div>
              <span class="text-sm">SMS notifications</span>
            </div>
            <input
              type="checkbox"
              class="toggle toggle-sm toggle-primary"
              :checked="prefs.sms_notifications"
              @change="toggle('sms_notifications', $event)"
            />
          </label>

          <label class="flex items-center justify-between py-2.5 cursor-pointer">
            <div class="flex items-center gap-3">
              <div class="w-8 h-8 rounded-lg bg-warning/10 text-warning flex items-center justify-center">
                <Icon name="heroicons:bell" class="w-4 h-4" />
              </div>
              <span class="text-sm">Push notifications</span>
            </div>
            <input
              type="checkbox"
              class="toggle toggle-sm toggle-primary"
              :checked="prefs.push_notifications"
              @change="toggle('push_notifications', $event)"
            />
          </label>

          <label class="flex items-center justify-between py-2.5 cursor-pointer">
            <div class="flex items-center gap-3">
              <div class="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                <Icon name="heroicons:clock" class="w-4 h-4" />
              </div>
              <span class="text-sm">Booking reminders</span>
            </div>
            <input
              type="checkbox"
              class="toggle toggle-sm toggle-primary"
              :checked="prefs.booking_reminders"
              @change="toggle('booking_reminders', $event)"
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
const saveError = ref('')
const saveSuccess = ref('')

const prefs = ref({
  email_notifications: true,
  sms_notifications: false,
  push_notifications: true,
  booking_reminders: true,
})

onMounted(async () => {
  if (!isAdmin.value) {
    loadingSettings.value = false
    return
  }
  try {
    await fetchSettings()
    for (const s of settings.value) {
      if (s.key in prefs.value) {
        prefs.value[s.key] = s.value
      }
    }
  } finally {
    loadingSettings.value = false
  }
})

async function toggle(key, event) {
  const val = event.target.checked
  prefs.value[key] = val
  saveError.value = ''
  saveSuccess.value = ''
  try {
    await updateSetting(key, val)
    saveSuccess.value = `${key.replace(/_/g, ' ')} updated`
  } catch (err) {
    // Revert on failure
    prefs.value[key] = !val
    saveError.value = err?.data?.message || err?.message || 'Failed to update setting'
  }
}
</script>
