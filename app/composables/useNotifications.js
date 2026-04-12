/**
 * Notifications composable — push notification registration, preferences management.
 * Uses `useState` for shared reactive state and `$fetch` for API calls.
 *
 * Supports two push channels:
 * - Web Push API (VAPID) — for PWA in browsers
 * - Capacitor PushNotifications plugin — for native iOS/Android builds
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
   * Detect whether we're running inside a Capacitor native shell.
   * @returns {boolean}
   */
  function isNative() {
    return typeof window !== 'undefined' && !!window.Capacitor?.isNativePlatform?.()
  }

  /**
   * Lazily import the Capacitor PushNotifications plugin.
   * Returns null when not running in a Capacitor shell or the plugin isn't installed.
   * @returns {Promise<import('@capacitor/push-notifications').PushNotificationsPlugin | null>}
   */
  async function getCapacitorPush() {
    if (!isNative()) return null
    try {
      const { PushNotifications } = await import('@capacitor/push-notifications')
      return PushNotifications
    } catch {
      return null
    }
  }

  /**
   * Check if push notifications are supported in the current environment.
   * @returns {boolean}
   */
  function checkSupport() {
    if (!import.meta.client) return false

    // Capacitor native
    if (isNative()) {
      pushSupported.value = true
      return true
    }

    // Web: service worker + Push API
    if ('serviceWorker' in navigator && 'PushManager' in window) {
      pushSupported.value = true
      return true
    }

    pushSupported.value = false
    return false
  }

  /**
   * Request push notification permission and register the device token.
   * Handles both Capacitor native and Web Push API paths.
   * @returns {Promise<boolean>} — true if registration succeeded
   */
  async function registerPush() {
    if (!import.meta.client) return false
    if (!checkSupport()) return false

    loading.value = true
    try {
      // ── Capacitor native path ──────────────────────────────────────────
      const CapPush = await getCapacitorPush()
      if (CapPush) {
        let permStatus = await CapPush.checkPermissions()
        if (permStatus.receive === 'prompt') {
          permStatus = await CapPush.requestPermissions()
        }
        if (permStatus.receive !== 'granted') return false

        await CapPush.register()
        // Token is delivered asynchronously via the 'registration' listener
        pushEnabled.value = true
        return true
      }

      // ── Web Push API path ──────────────────────────────────────────────
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') return false

      const registration = await navigator.serviceWorker.ready
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: useRuntimeConfig().public.vapidPublicKey,
      })

      // Extract the push token from the subscription endpoint
      const token = subscription.endpoint.split('/').pop()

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
   * Call once on app startup (e.g. in a plugin or root component).
   */
  async function initListeners() {
    if (!import.meta.client) return

    // ── Capacitor native path ────────────────────────────────────────────
    const CapPush = await getCapacitorPush()
    if (CapPush) {
      await CapPush.addListener('registration', async (tokenData) => {
        await $fetch('/api/push/register', {
          method: 'POST',
          body: { token: tokenData.value, deviceInfo: 'capacitor' },
        })
        pushEnabled.value = true
      })

      await CapPush.addListener('registrationError', (err) => {
        console.error('[notifications] Capacitor registration error:', err.error)
        pushEnabled.value = false
      })

      await CapPush.addListener('pushNotificationReceived', (notification) => {
        console.log('[notifications] Received:', notification)
      })

      await CapPush.addListener('pushNotificationActionPerformed', (action) => {
        const data = action.notification?.data
        if (data?.sessionId) {
          navigateTo(`/bookings/${data.sessionId}`)
        }
      })

      return
    }

    // ── Web: service worker messages ─────────────────────────────────────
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
