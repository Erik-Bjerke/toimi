/**
 * Webhook event handlers for Stripe platform and Connect events.
 *
 * Each handler receives a parsed event object (already verified by stripeModule)
 * and returns a result object describing what was processed.
 */

import {
  handleSubscriptionCreated,
  handleSubscriptionUpdated,
  handleSubscriptionDeleted,
  handlePaymentFailed,
} from '~~/server/services/subscriptionService.js'

/**
 * Handle platform-level Stripe webhook events.
 * @param {{ type: string, data: Object }} event
 * @returns {Promise<{ handled: boolean, type: string, message: string }>}
 */
export async function handlePlatformWebhook(event) {
  const { type, data } = event

  switch (type) {
    case 'customer.subscription.created': {
      console.log(`[stripe:platform] Subscription created: ${data.id}`)
      const result = await handleSubscriptionCreated(data)
      return { handled: result.handled, type, message: `Subscription ${data.id} created` }
    }

    case 'customer.subscription.updated': {
      console.log(`[stripe:platform] Subscription updated: ${data.id}, status: ${data.status}`)
      const result = await handleSubscriptionUpdated(data)
      return { handled: result.handled, type, message: `Subscription ${data.id} updated to ${data.status}` }
    }

    case 'customer.subscription.deleted': {
      console.log(`[stripe:platform] Subscription deleted: ${data.id}`)
      const result = await handleSubscriptionDeleted(data)
      return { handled: result.handled, type, message: `Subscription ${data.id} deleted` }
    }

    case 'invoice.payment_failed': {
      console.log(`[stripe:platform] Invoice payment failed: ${data.id}`)
      const result = await handlePaymentFailed(data)
      return { handled: result.handled, type, message: `Invoice ${data.id} payment failed` }
    }

    default:
      console.log(`[stripe:platform] Unhandled event type: ${type}`)
      return { handled: false, type, message: `Unhandled event type: ${type}` }
  }
}

/**
 * Handle Stripe Connect webhook events for connected accounts.
 * @param {{ type: string, data: Object }} event
 * @returns {{ handled: boolean, type: string, message: string }}
 */
export function handleConnectWebhook(event) {
  const { type, data } = event

  switch (type) {
    case 'account.updated':
      console.log(`[stripe:connect] Account updated: ${data.id}, charges_enabled: ${data.charges_enabled}`)
      return { handled: true, type, message: `Account ${data.id} updated` }

    case 'payment_intent.succeeded':
      console.log(`[stripe:connect] Payment succeeded: ${data.id}, amount: ${data.amount}`)
      return { handled: true, type, message: `Payment ${data.id} succeeded` }

    case 'payment_intent.payment_failed':
      console.log(`[stripe:connect] Payment failed: ${data.id}`)
      return { handled: true, type, message: `Payment ${data.id} failed` }

    case 'payout.paid':
      console.log(`[stripe:connect] Payout paid: ${data.id}, amount: ${data.amount}`)
      return { handled: true, type, message: `Payout ${data.id} paid` }

    case 'payout.failed':
      console.log(`[stripe:connect] Payout failed: ${data.id}`)
      return { handled: true, type, message: `Payout ${data.id} failed` }

    default:
      console.log(`[stripe:connect] Unhandled event type: ${type}`)
      return { handled: false, type, message: `Unhandled event type: ${type}` }
  }
}
