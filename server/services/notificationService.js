import * as notificationQueries from '../db/queries/notifications.js'
import { BOOKING_FLOWS } from '../utils/bookingFlows.js'

// ─── FCM Configuration ──────────────────────────────────────────────────────

const FCM_PROJECT_ID = process.env.FCM_PROJECT_ID || ''
const FCM_SERVER_KEY = process.env.FCM_SERVER_KEY || ''

/**
 * FCM legacy API URL.
 * Uses the legacy HTTP API to keep dependencies minimal (no firebase-admin SDK).
 */
const FCM_SEND_URL = 'https://fcm.googleapis.com/fcm/send'

// ─── Token Management ────────────────────────────────────────────────────────

/**
 * Register an FCM token for a user.
 * @param {string} userId
 * @param {string} token
 * @param {string} [deviceInfo]
 * @returns {Promise<Object>}
 */
export async function registerToken(userId, token, deviceInfo) {
  return notificationQueries.upsertFcmToken({ userId, token, deviceInfo })
}

/**
 * Unregister an FCM token.
 * @param {string} token
 * @returns {Promise<Object|undefined>}
 */
export async function unregisterToken(token) {
  return notificationQueries.removeFcmToken(token)
}

// ─── Notification Preferences ────────────────────────────────────────────────

/**
 * Get notification preferences for a user in a company.
 * Returns defaults if none are stored.
 * @param {string} userId
 * @param {string} companyId
 * @returns {Promise<Object>}
 */
export async function getPreferences(userId, companyId) {
  const row = await notificationQueries.findPreferences(userId, companyId)
  return row?.preferences || getDefaultPreferences()
}

/**
 * Update notification preferences for a user in a company.
 * @param {string} userId
 * @param {string} companyId
 * @param {Object} preferences
 * @returns {Promise<Object>}
 */
export async function updatePreferences(userId, companyId, preferences) {
  return notificationQueries.upsertPreferences(userId, companyId, preferences)
}

/**
 * Default notification preferences.
 * @returns {Object}
 */
function getDefaultPreferences() {
  return {
    booking_updates: true,
    status_changes: true,
    ready_for_collection: true,
    provider_on_the_way: true,
    checkout_reminder: true,
    return_due_tomorrow: true,
    overdue_alerts: true,
    chat_messages: true,
    payment_updates: true,
  }
}

// ─── Push Notification Sending ───────────────────────────────────────────────

/**
 * Send a push notification to a specific user.
 * Sends to all registered FCM tokens for the user.
 * @param {string} userId
 * @param {Object} message
 * @param {string} message.title
 * @param {string} message.body
 * @param {Object} [message.data] — custom data payload
 * @returns {Promise<{ sent: number, failed: number }>}
 */
export async function sendToUser(userId, message) {
  const tokens = await notificationQueries.findTokensByUser(userId)
  if (!tokens.length) return { sent: 0, failed: 0 }

  // Dedupe tokens
  const uniqueTokens = [...new Set(tokens.map((t) => t.token))]

  let sent = 0
  let failed = 0

  const promises = uniqueTokens.map(async (token) => {
    try {
      await sendFcmMessage(token, message)
      sent++
    } catch (err) {
      failed++
      // Remove invalid tokens (NotRegistered, InvalidRegistration)
      if (isInvalidTokenError(err)) {
        await notificationQueries.removeFcmToken(token).catch(() => {})
      }
    }
  })

  await Promise.all(promises)
  return { sent, failed }
}

/**
 * Send a raw FCM message via the legacy HTTP API.
 * @param {string} token — FCM device token
 * @param {Object} message
 * @param {string} message.title
 * @param {string} message.body
 * @param {Object} [message.data]
 */
async function sendFcmMessage(token, message) {
  if (!FCM_SERVER_KEY) {
    console.warn('[notification] FCM_SERVER_KEY not configured, skipping push')
    return
  }

  const payload = {
    to: token,
    notification: {
      title: message.title,
      body: message.body,
    },
    data: message.data || {},
  }

  const response = await fetch(FCM_SEND_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `key=${FCM_SERVER_KEY}`,
    },
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    const text = await response.text().catch(() => '')
    const err = new Error(`FCM send failed: ${response.status} ${text}`)
    err.status = response.status
    err.responseBody = text
    throw err
  }

  const result = await response.json()
  if (result.failure > 0 && result.results?.[0]?.error) {
    const err = new Error(`FCM error: ${result.results[0].error}`)
    err.fcmError = result.results[0].error
    throw err
  }
}

/**
 * Check if an FCM error indicates the token is invalid and should be removed.
 * @param {Error} err
 * @returns {boolean}
 */
function isInvalidTokenError(err) {
  const invalidErrors = ['NotRegistered', 'InvalidRegistration', 'MismatchSenderId']
  return invalidErrors.some((e) => err.fcmError === e || err.message?.includes(e))
}

// ─── Flow-Type-Specific Notifications ────────────────────────────────────────

/**
 * Notification templates for flow-type-specific status transitions.
 * Maps the notification key from BOOKING_FLOWS.notifications to a message builder.
 */
const NOTIFICATION_TEMPLATES = {
  'notification.ready_for_collection': (session) => ({
    title: 'Ready for Collection',
    body: `Your ${session.serviceName || 'session'} (ref: ${session.reference || session.id}) is ready for collection.${session.collectionInstructions ? ' ' + session.collectionInstructions : ''}`,
    data: { type: 'ready_for_collection', sessionId: session.id },
  }),
  'notification.provider_on_the_way': (session) => ({
    title: 'Provider On The Way',
    body: `Your provider is on the way for ${session.serviceName || 'your session'}.`,
    data: { type: 'provider_on_the_way', sessionId: session.id },
  }),
  'notification.checkout_reminder': (session) => ({
    title: 'Checkout Reminder',
    body: `Reminder: checkout for ${session.serviceName || 'your session'} is coming up.`,
    data: { type: 'checkout_reminder', sessionId: session.id },
  }),
  'notification.return_due_tomorrow': (session) => ({
    title: 'Return Due Tomorrow',
    body: `Your ${session.serviceName || 'item'} is due for return tomorrow.`,
    data: { type: 'return_due_tomorrow', sessionId: session.id },
  }),
}

/**
 * Send a flow-type-specific notification when a session transitions to a new status.
 * Checks BOOKING_FLOWS.notifications to determine if a notification should be sent.
 *
 * Validates: Requirements 28.8, 42.3
 *
 * @param {Object} params
 * @param {string} params.flowType — one of the BOOKING_FLOWS keys
 * @param {string} params.newStatus — the status the session transitioned to
 * @param {string} params.userId — the client user ID to notify
 * @param {Object} params.session — session data for the notification template
 * @returns {Promise<{ sent: number, failed: number } | null>}
 */
export async function sendFlowNotification({ flowType, newStatus, userId, session }) {
  const flow = BOOKING_FLOWS[flowType]
  if (!flow?.notifications) return null

  const notificationKey = flow.notifications[newStatus]
  if (!notificationKey) return null

  const template = NOTIFICATION_TEMPLATES[notificationKey]
  if (!template) return null

  // Check user preferences
  const prefs = await getPreferences(userId, session.companyId)
  const prefKey = notificationKey.replace('notification.', '')
  if (prefs[prefKey] === false) return null

  const message = template(session)
  return sendToUser(userId, message)
}

/**
 * Send an overdue notification with late fee policy information.
 *
 * Validates: Requirement 43.4
 *
 * @param {Object} params
 * @param {string} params.userId — the client user ID to notify
 * @param {Object} params.session — session data
 * @param {Object} [params.lateFeePolicy] — late fee policy details
 * @param {string} [params.lateFeePolicy.feeType] — 'flat', 'per_hour', 'per_day'
 * @param {number} [params.lateFeePolicy.amount] — fee amount
 * @param {number} [params.lateFeePolicy.gracePeriodHours] — grace period in hours
 * @returns {Promise<{ sent: number, failed: number }>}
 */
export async function sendOverdueNotification({ userId, session, lateFeePolicy }) {
  let body = `Your ${session.serviceName || 'session'} (ref: ${session.reference || session.id}) is overdue for return.`

  if (lateFeePolicy) {
    const { feeType, amount, gracePeriodHours } = lateFeePolicy
    if (feeType === 'flat') {
      body += ` A late fee of ${amount} will apply.`
    } else if (feeType === 'per_hour') {
      body += ` A late fee of ${amount}/hour will apply after the ${gracePeriodHours || 0}h grace period.`
    } else if (feeType === 'per_day') {
      body += ` A late fee of ${amount}/day will apply after the ${gracePeriodHours || 0}h grace period.`
    }
  }

  // Check user preferences
  const prefs = await getPreferences(userId, session.companyId)
  if (prefs.overdue_alerts === false) return { sent: 0, failed: 0 }

  return sendToUser(userId, {
    title: 'Session Overdue',
    body,
    data: {
      type: 'overdue',
      sessionId: session.id,
      lateFeePolicy: lateFeePolicy ? JSON.stringify(lateFeePolicy) : undefined,
    },
  })
}
