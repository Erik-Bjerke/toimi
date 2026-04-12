/**
 * Notifications composable — push notification registration, preferences management.
 * Uses `useState` for shared reactive state and `$fetch` for API calls.
 * Push notification listeners are structured for future Capacitor integration.
 *
 * Validates: Requirements 19.1, 19.3, 19.4
 */
export function useNotifications() {
  const preferences = useState('notification-preferences', () => ({
    booking_updates: true,
    status_changes: true,
    ready_for_collection: true,
    provider_on_the_way: true,
    checkout_reminder: true,
    return_due_tomorrow: true,
    overdue_alerts: true,
    chat_messages: true,
    payment_updates: true,
  }))
  const pushEnabled = useState('push-enabled', () => false)
  const pushSupported = useState('push-supported', () => false)
  const loading = useState('notifications-loading', () => false)

  /**
   * Check if push notifications are supported in the current environment.
   * Compatible with future Capacitor integration — Capacitor provides its own
   * push notification plugin that replaces the web Push API.
   * @returns {boolean}
   */
  function checkSupport() {
    if (!import.meta.client) return false

    // Future Capacitor: check for Capacitor.Plugins.PushNotifications
    if (typeof window !== 'undefined' && window.Capacitor?.Plugins?.PushNotifications) {
      pushSupported.value = true
      return true
    }

    // Web: check for service worker + Push API
    if ('serviceWorker' in navigator && 'PushManager' in window) {
      pushSupported.value = true
      return true
    }

    pushSupported.value = false
    return false
  }

  /**
   * Request push notification permission and register the FCM token.
   * Handles both web Push API and future Capacitor PushNotifications plugin.
   * @returns {Promise<boolean>} — true if registration succeeded
   */
  async function registerPush() {
    if (!import.meta.client) return false
    if (!checkSupport()) return false

    loading.value = true
    try {
      let token = null

      // Future Capacitor path
      if (window.Capacitor?.Plugins?.PushNotifications) {
        const { PushNotifications } = window.Capacitor.Plugins
        const permResult = await PushNotifications.requestPermissions()
        if (permResult.receive !== 'granted') return false

        await PushNotifications.register()
        // Token is received via listener — set up in initListeners()
        pushEnabled.value = true
        return true
      }

      // Web Push API path
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') return false

      const registration = await navigator.serviceWorker.ready
      const subscription = await registration.pushManager.subscribe({
        userVisualOnly: true,
        applicationServerKey: useRuntimeConfig().public.vapidPublicKey,
      })

      // Extract the FCM token from the subscription endpoint
      token = subscription.endpoint.split('/').pop()

      if (token) {
        await $fetch('/api/push/register', {
          method: 'POST',
          body: { token, deviceInfo: navigator.userAgent },
        })
        pushEnabled.value = true
        return true
      }

      return false
    } catch (err) {
      console.error('[notifications] Push registration failed:', err)
      return false
    } finally {
      loading.value = false
    }
  }

  /**
   * Initialize push notification listeners.
   * Compatible with future Capacitor integration.
   * On web, uses the service worker message event.
   */
  function initListeners() {
    if (!import.meta.client) return

    // Future Capacitor path
    if (window.Capacitor?.Plugins?.PushNotifications) {
      const { PushNotifications } = window.Capacitor.Plugins

      PushNotifications.addListener('registration', async (tokenData) => {
        await $fetch('/api/push/register', {
          method: 'POST',
          body: { token: tokenData.value, deviceInfo: 'capacitor' },
        })
        pushEnabled.value = true
      })

      PushNotifications.addListener('registrationError', (err) => {
        console.error('[notifications] Capacitor registration error:', err)
        pushEnabled.value = false
      })

      PushNotifications.addListener('pushNotificationReceived', (notification) => {
        // Handle foreground notification — could show a toast
        console.log('[notifications] Received:', notification)
      })

      PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
        // Handle notification tap — navigate to relevant page
        const data = action.notification?.data
        if (data?.sessionId) {
          navigateTo(`/bookings/${data.sessionId}`)
        }
      })

      return
    }

    // Web: listen for service worker messages
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', (event) => {
        if (event.data?.type === 'PUSH_NOTIFICATION') {
          console.log('[notifications] SW message:', event.data)
        }
      })
    }
  }

  /**
   * Fetch notification preferences from the server.
   * @returns {Promise<void>}
   */
  async function fetchPreferences() {
    loading.value = true
    try {
      const { data } = await $fetch('/api/push/preferences')
      if (data) {
        preferences.value = data
      }
    } catch {
      // Use defaults on error
    } finally {
      loading.value = false
    }
  }

  /**
   * Save notification preferences to the server.
   * @param {Object} prefs — preferences object
   * @returns {Promise<void>}
   */
  async function savePreferences(prefs) {
    loading.value = true
    try {
      await $fetch('/api/push/preferences', {
        method: 'PUT',
        body: { preferences: prefs },
      })
      preferences.value = { ...preferences.value, ...prefs }
    } finally {
      loading.value = false
    }
  }

  return {
    preferences,
    pushEnabled,
    pushSupported,
    loading,
    checkSupport,
    registerPush,
    initListeners,
    fetchPreferences,
    savePreferences,
  }
}
