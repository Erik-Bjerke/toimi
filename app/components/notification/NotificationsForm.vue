<template>
  <div class="card bg-base-100 shadow-sm">
    <div class="card-body">
      <h2 class="card-title text-lg">{{ $t('notifications.preferences') }}</h2>

      <!-- Push notification permission -->
      <div class="form-control mb-4">
        <label class="label cursor-pointer justify-start gap-3">
          <input
            type="checkbox"
            class="toggle toggle-primary"
            :checked="pushEnabled"
            :disabled="!pushSupported || loading"
            @change="handlePushToggle"
            aria-label="Enable push notifications"
          />
          <div>
            <span class="label-text font-medium">{{ $t('notifications.pushNotifications') }}</span>
            <p class="text-xs opacity-60">
              {{ pushSupported ? $t('notifications.pushDescription') : $t('notifications.pushNotSupported') }}
            </p>
          </div>
        </label>
      </div>

      <div class="divider my-1"></div>

      <!-- Notification type toggles -->
      <div class="space-y-2">
        <div
          v-for="pref in preferenceOptions"
          :key="pref.key"
          class="form-control"
        >
          <label class="label cursor-pointer justify-start gap-3 py-2">
            <input
              type="checkbox"
              class="toggle toggle-sm toggle-primary"
              :checked="localPrefs[pref.key]"
              :disabled="loading"
              @change="togglePref(pref.key)"
              :aria-label="pref.label"
            />
            <div>
              <span class="label-text text-sm">{{ pref.label }}</span>
              <p v-if="pref.description" class="text-xs opacity-60">{{ pref.description }}</p>
            </div>
          </label>
        </div>
      </div>

      <!-- Save button -->
      <div class="card-actions justify-end mt-4">
        <button
          class="btn btn-primary btn-sm"
          :disabled="loading || !hasChanges"
          @click="save"
        >
          <span v-if="loading" class="loading loading-spinner loading-xs"></span>
          {{ $t('common.save') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * NotificationsForm — merged from 2 old components:
 * - Notification preferences toggles
 * - Push notification permission request UI
 *
 * Validates: Requirements 19.3, 19.4
 */

const { t } = useI18n()
const {
  preferences,
  pushEnabled,
  pushSupported,
  loading,
  checkSupport,
  registerPush,
  fetchPreferences,
  savePreferences,
} = useNotifications()

/** Local copy of preferences for dirty checking */
const localPrefs = ref({ ...preferences.value })

/** Track if preferences have been modified */
const hasChanges = computed(() => {
  return Object.keys(localPrefs.value).some(
    (key) => localPrefs.value[key] !== preferences.value[key],
  )
})

/** Preference toggle options */
const preferenceOptions = computed(() => [
  {
    key: 'booking_updates',
    label: t('notifications.bookingUpdates'),
    description: t('notifications.bookingUpdatesDesc'),
  },
  {
    key: 'status_changes',
    label: t('notifications.statusChanges'),
    description: t('notifications.statusChangesDesc'),
  },
  {
    key: 'ready_for_collection',
    label: t('notifications.readyForCollection'),
    description: t('notifications.readyForCollectionDesc'),
  },
  {
    key: 'provider_on_the_way',
    label: t('notifications.providerOnTheWay'),
    description: t('notifications.providerOnTheWayDesc'),
  },
  {
    key: 'checkout_reminder',
    label: t('notifications.checkoutReminder'),
    description: t('notifications.checkoutReminderDesc'),
  },
  {
    key: 'return_due_tomorrow',
    label: t('notifications.returnDueTomorrow'),
    description: t('notifications.returnDueTomorrowDesc'),
  },
  {
    key: 'overdue_alerts',
    label: t('notifications.overdueAlerts'),
    description: t('notifications.overdueAlertsDesc'),
  },
  {
    key: 'chat_messages',
    label: t('notifications.chatMessages'),
    description: t('notifications.chatMessagesDesc'),
  },
  {
    key: 'payment_updates',
    label: t('notifications.paymentUpdates'),
    description: t('notifications.paymentUpdatesDesc'),
  },
])

/**
 * Handle push notification toggle.
 */
async function handlePushToggle() {
  if (pushEnabled.value) {
    // Already enabled — can't easily disable from web
    return
  }
  await registerPush()
}

/**
 * Toggle a preference key.
 * @param {string} key
 */
function togglePref(key) {
  localPrefs.value = { ...localPrefs.value, [key]: !localPrefs.value[key] }
}

/**
 * Save preferences to server.
 */
async function save() {
  await savePreferences(localPrefs.value)
}

// Sync local prefs when server prefs change
watch(preferences, (newPrefs) => {
  localPrefs.value = { ...newPrefs }
}, { deep: true })

// Initialize on mount
onMounted(() => {
  checkSupport()
  fetchPreferences()
})
</script>
