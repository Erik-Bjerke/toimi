/**
 * Webhook event handlers for platform and Connect events.
 *
 * These handlers receive NORMALIZED events (already mapped to generic types
 * by the gateway module's normalizeWebhookEvent). They should never parse
 * provider-specific data shapes — that's the gateway module's job.
 */

import {
  handleSubscriptionCreated,
  handleSubscriptionUpdated,
  handleSubscriptionDeleted,
  handlePaymentFailed,
} from '~~/server/services/subscriptionService.js'

/**
 * Handle platform-level webhook events (normalized by gateway module).
 * @param {{ type: string, data: Object }} event
 * @returns {Promise<{ handled: boolean, type: string, message: string }>}
 */
export async function handlePlatformWebhook(event) {
  const { type, data } = event

  switch (type) {
    case 'subscription.created': {
      console.log(`[gateway:platform] Subscription created: ${data.gatewaySubscriptionId}`)
      const result = await handleSubscriptionCreated(data)
      return { handled: result.handled, type, message: `Subscription ${data.gatewaySubscriptionId} created` }
    }

    case 'subscription.updated': {
      console.log(`[gateway:platform] Subscription updated: ${data.gatewaySubscriptionId}, status: ${data.status}`)
      const result = await handleSubscriptionUpdated(data)
      return { handled: result.handled, type, message: `Subscription ${data.gatewaySubscriptionId} updated to ${data.status}` }
    }

    case 'subscription.deleted': {
      console.log(`[gateway:platform] Subscription deleted: ${data.gatewaySubscriptionId}`)
      const result = await handleSubscriptionDeleted(data)
      return { handled: result.handled, type, message: `Subscription ${data.gatewaySubscriptionId} deleted` }
    }

    case 'subscription.payment_failed': {
      console.log(`[gateway:platform] Subscription payment failed: ${data.gatewayInvoiceId}`)
      const result = await handlePaymentFailed(data)
      return { handled: result.handled, type, message: `Invoice ${data.gatewayInvoiceId} payment failed` }
    }

    default:
      console.log(`[gateway:platform] Unhandled event type: ${type}`)
      return { handled: false, type, message: `Unhandled event type: ${type}` }
  }
}

/**
 * Handle Connect-level webhook events (normalized by gateway module).
 * @param {{ type: string, data: Object }} event
 * @returns {{ handled: boolean, type: string, message: string }}
 */
export function handleConnectWebhook(event) {
  const { type, data } = event

  switch (type) {
    case 'connected_account.updated':
      console.log(`[gateway:connect] Account updated: ${data.connectedAccountId}, charges_enabled: ${data.chargesEnabled}`)
      return { handled: true, type, message: `Account ${data.connectedAccountId} updated` }

    case 'payment.succeeded':
      console.log(`[gateway:connect] Payment succeeded: ${data.paymentIntentId}, amount: ${data.amount}`)
      return { handled: true, type, message: `Payment ${data.paymentIntentId} succeeded` }

    case 'payment.failed':
      console.log(`[gateway:connect] Payment failed: ${data.paymentIntentId}`)
      return { handled: true, type, message: `Payment ${data.paymentIntentId} failed` }

    case 'payout.paid':
      console.log(`[gateway:connect] Payout paid: ${data.payoutId}, amount: ${data.amount}`)
      return { handled: true, type, message: `Payout ${data.payoutId} paid` }

    case 'payout.failed':
      console.log(`[gateway:connect] Payout failed: ${data.payoutId}`)
      return { handled: true, type, message: `Payout ${data.payoutId} failed` }

    default:
      console.log(`[gateway:connect] Unhandled event type: ${type}`)
      return { handled: false, type, message: `Unhandled event type: ${type}` }
  }
}
