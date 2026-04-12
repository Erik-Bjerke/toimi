import * as subscriptionQueries from '../db/queries/subscriptions.js'
import { findCompanyById } from '../db/queries/companies.js'
import { getGateway } from '../gateways/gatewayRegistry.js'

/** Subscription statuses that allow access to company features. */
const ACTIVE_STATUSES = ['active', 'trialing', 'past_due']

// ─── Subscription Status ─────────────────────────────────────────────────────

/**
 * Get the current subscription for a company.
 * @param {string} companyId
 * @returns {Promise<Object|null>}
 */
export async function getSubscription(companyId) {
  const subscription = await subscriptionQueries.findSubscriptionByCompany(companyId)
  return subscription || null
}

/**
 * Check whether a company has an active subscription (active, trialing, or past_due).
 * @param {string} companyId
 * @returns {Promise<boolean>}
 */
export async function hasActiveSubscription(companyId) {
  const subscription = await subscriptionQueries.findSubscriptionByCompany(companyId)
  if (!subscription) return false
  return ACTIVE_STATUSES.includes(subscription.status)
}

/**
 * Enforce that a company has an active subscription.
 * Throws 403 if subscription is cancelled/expired or missing.
 * @param {string} companyId
 */
export async function enforceActiveSubscription(companyId) {
  const active = await hasActiveSubscription(companyId)
  if (!active) {
    throw createError({
      statusCode: 403,
      message: 'Subscription required — please subscribe or renew your plan',
      data: { redirect: '/settings/subscription' },
    })
  }
}

// ─── Subscription Checkout ───────────────────────────────────────────────────

/**
 * Create a subscription checkout via the Payment_Gateway.
 * The admin initiates this to start or change a subscription plan.
 * @param {string} companyId
 * @param {string} planId — the price/plan ID from the payment gateway
 * @returns {Promise<Object>} — gateway subscription result
 */
export async function createCheckout(companyId, planId) {
  const company = await findCompanyById(companyId)
  if (!company) {
    throw createError({ statusCode: 404, message: 'Company not found' })
  }

  if (!company.gateway_customer_id) {
    throw createError({
      statusCode: 400,
      message: 'Company has no payment customer — complete payment setup first',
    })
  }

  const gateway = getGateway(companyId)
  const result = await gateway.createSubscription({
    customerId: company.gateway_customer_id,
    priceId: planId,
    metadata: { company_id: companyId },
  })

  // Store the subscription record locally
  await subscriptionQueries.upsertSubscription(companyId, result.id, {
    plan_id: planId,
    status: result.status,
  })

  return result
}

// ─── Webhook Event Handlers ──────────────────────────────────────────────────
// These handlers receive NORMALIZED data from the gateway module.
// All provider-specific parsing (Stripe timestamps, nested plan objects, etc.)
// is done in the gateway module's normalizeWebhookEvent — not here.

/**
 * Handle subscription.created webhook event.
 * Creates or updates the local subscription record.
 * @param {Object} data — Normalized subscription data from gateway module
 * @param {string} data.gatewaySubscriptionId
 * @param {string|null} data.companyId
 * @param {string|null} data.planName
 * @param {string|null} data.planId
 * @param {number|null} data.planAmount
 * @param {string|null} data.planCurrency
 * @param {string|null} data.planInterval
 * @param {string} data.status
 * @param {Date|null} data.trialStart
 * @param {Date|null} data.trialEnd
 * @param {Date|null} data.currentPeriodStart
 * @param {Date|null} data.currentPeriodEnd
 * @returns {Promise<Object>}
 */
export async function handleSubscriptionCreated(data) {
  if (!data.companyId) {
    console.warn('[subscription] subscription.created missing companyId in metadata')
    return { handled: false }
  }

  const subscription = await subscriptionQueries.upsertSubscription(
    data.companyId,
    data.gatewaySubscriptionId,
    {
      plan_name: data.planName,
      plan_id: data.planId,
      plan_amount: data.planAmount,
      plan_currency: data.planCurrency,
      plan_interval: data.planInterval,
      status: data.status,
      trial_start: data.trialStart,
      trial_end: data.trialEnd,
      current_period_start: data.currentPeriodStart,
      current_period_end: data.currentPeriodEnd,
    },
  )

  return { handled: true, subscription }
}

/**
 * Handle subscription.updated webhook event.
 * Updates status, period dates, and plan details.
 * @param {Object} data — Normalized subscription data from gateway module
 * @returns {Promise<Object>}
 */
export async function handleSubscriptionUpdated(data) {
  const existing = await subscriptionQueries.findSubscriptionByGatewayId(
    data.gatewaySubscriptionId,
  )
  if (!existing) {
    // If we don't have this subscription, try to create it
    return handleSubscriptionCreated(data)
  }

  const updated = await subscriptionQueries.updateSubscriptionByGatewayId(
    data.gatewaySubscriptionId,
    {
      plan_name: data.planName,
      plan_id: data.planId,
      plan_amount: data.planAmount,
      plan_currency: data.planCurrency,
      plan_interval: data.planInterval,
      status: data.status,
      trial_start: data.trialStart,
      trial_end: data.trialEnd,
      current_period_start: data.currentPeriodStart,
      current_period_end: data.currentPeriodEnd,
    },
  )

  return { handled: true, subscription: updated }
}

/**
 * Handle subscription.deleted webhook event.
 * Marks the subscription as cancelled.
 * @param {Object} data — Normalized subscription data from gateway module
 * @returns {Promise<Object>}
 */
export async function handleSubscriptionDeleted(data) {
  const existing = await subscriptionQueries.findSubscriptionByGatewayId(
    data.gatewaySubscriptionId,
  )
  if (!existing) {
    console.warn(
      `[subscription] subscription.deleted for unknown gateway ID: ${data.gatewaySubscriptionId}`,
    )
    return { handled: false }
  }

  const updated = await subscriptionQueries.updateSubscriptionByGatewayId(
    data.gatewaySubscriptionId,
    { status: 'cancelled' },
  )

  return { handled: true, subscription: updated }
}

/**
 * Handle subscription.payment_failed webhook event.
 * Updates the subscription status to past_due.
 * @param {Object} data — Normalized payment failure data from gateway module
 * @param {string|null} data.gatewaySubscriptionId
 * @returns {Promise<Object>}
 */
export async function handlePaymentFailed(data) {
  if (!data.gatewaySubscriptionId) {
    console.warn('[subscription] payment_failed event has no subscription ID')
    return { handled: false }
  }

  const existing = await subscriptionQueries.findSubscriptionByGatewayId(
    data.gatewaySubscriptionId,
  )
  if (!existing) {
    console.warn(
      `[subscription] payment_failed for unknown subscription: ${data.gatewaySubscriptionId}`,
    )
    return { handled: false }
  }

  const updated = await subscriptionQueries.updateSubscriptionByGatewayId(
    data.gatewaySubscriptionId,
    { status: 'past_due' },
  )

  return { handled: true, subscription: updated }
}
