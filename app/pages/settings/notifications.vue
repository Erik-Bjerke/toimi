<template>
  <div class="p-4 max-w-2xl mx-auto space-y-6">
    <h1 class="text-2xl font-bold">Notification Preferences</h1>

    <!-- Forbidden -->
    <div v-if="!isAdmin" class="alert alert-error">
      <span>You do not have permission to access this page.</span>
    </div>

    <div v-else-if="loadingSettings" class="flex justify-center py-12">
      <span class="loading loading-spinner loading-lg" />
    </div>

    <template v-else>
      <div class="card bg-base-100 shadow">
        <div class="card-body space-y-4">
          <h2 class="card-title text-lg">Notification Channels</h2>

          <div class="form-control">
            <label class="label cursor-pointer">
              <span class="label-text">Email notifications</span>
              <input
                type="checkbox"
                class="toggle toggle-primary"
                :checked="prefs.email_notifications"
                @change="toggle('email_notifications', $event)"
              />
            </label>
          </div>

          <div class="form-control">
            <label class="label cursor-pointer">
              <span class="label-text">SMS notifications</span>
              <input
                type="checkbox"
                class="toggle toggle-primary"
                :checked="prefs.sms_notifications"
                @change="toggle('sms_notifications', $event)"
              />
            </label>
          </div>

          <div class="form-control">
            <label class="label cursor-pointer">
              <span class="label-text">Push notifications</span>
              <input
                type="checkbox"
                class="toggle toggle-primary"
                :checked="prefs.push_notifications"
                @change="toggle('push_notifications', $event)"
              />
            </label>
          </div>

          <div class="form-control">
            <label class="label cursor-pointer">
              <span class="label-text">Booking reminders</span>
              <input
                type="checkbox"
                class="toggle toggle-primary"
                :checked="prefs.booking_reminders"
                @change="toggle('booking_reminders', $event)"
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
