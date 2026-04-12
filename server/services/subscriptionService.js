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

/**
 * Handle subscription.created webhook event.
 * Creates or updates the local subscription record.
 * @param {Object} data — Stripe subscription object
 * @returns {Promise<Object>}
 */
export async function handleSubscriptionCreated(data) {
  const companyId = data.metadata?.company_id
  if (!companyId) {
    console.warn('[subscription] subscription.created missing company_id in metadata')
    return { handled: false }
  }

  const plan = data.items?.data?.[0]?.plan || data.plan || {}

  const subscription = await subscriptionQueries.upsertSubscription(companyId, data.id, {
    plan_name: plan.nickname || plan.product || null,
    plan_id: plan.id || null,
    plan_amount: plan.amount || null,
    plan_currency: plan.currency || null,
    plan_interval: plan.interval || null,
    status: data.status || 'active',
    trial_start: data.trial_start ? new Date(data.trial_start * 1000) : null,
    trial_end: data.trial_end ? new Date(data.trial_end * 1000) : null,
    current_period_start: data.current_period_start
      ? new Date(data.current_period_start * 1000)
      : null,
    current_period_end: data.current_period_end
      ? new Date(data.current_period_end * 1000)
      : null,
  })

  return { handled: true, subscription }
}

/**
 * Handle subscription.updated webhook event.
 * Updates status, period dates, and plan details.
 * @param {Object} data — Stripe subscription object
 * @returns {Promise<Object>}
 */
export async function handleSubscriptionUpdated(data) {
  const existing = await subscriptionQueries.findSubscriptionByGatewayId(data.id)
  if (!existing) {
    // If we don't have this subscription, try to create it
    return handleSubscriptionCreated(data)
  }

  const plan = data.items?.data?.[0]?.plan || data.plan || {}

  const updated = await subscriptionQueries.updateSubscriptionByGatewayId(data.id, {
    plan_name: plan.nickname || plan.product || undefined,
    plan_id: plan.id || undefined,
    plan_amount: plan.amount || undefined,
    plan_currency: plan.currency || undefined,
    plan_interval: plan.interval || undefined,
    status: data.status,
    trial_start: data.trial_start ? new Date(data.trial_start * 1000) : undefined,
    trial_end: data.trial_end ? new Date(data.trial_end * 1000) : undefined,
    current_period_start: data.current_period_start
      ? new Date(data.current_period_start * 1000)
      : undefined,
    current_period_end: data.current_period_end
      ? new Date(data.current_period_end * 1000)
      : undefined,
  })

  return { handled: true, subscription: updated }
}

/**
 * Handle subscription.deleted webhook event.
 * Marks the subscription as cancelled.
 * @param {Object} data — Stripe subscription object
 * @returns {Promise<Object>}
 */
export async function handleSubscriptionDeleted(data) {
  const existing = await subscriptionQueries.findSubscriptionByGatewayId(data.id)
  if (!existing) {
    console.warn(`[subscription] subscription.deleted for unknown gateway ID: ${data.id}`)
    return { handled: false }
  }

  const updated = await subscriptionQueries.updateSubscriptionByGatewayId(data.id, {
    status: 'cancelled',
  })

  return { handled: true, subscription: updated }
}

/**
 * Handle invoice.payment_failed webhook event.
 * Updates the subscription status to past_due.
 * @param {Object} data — Stripe invoice object
 * @returns {Promise<Object>}
 */
export async function handlePaymentFailed(data) {
  const subscriptionId = data.subscription
  if (!subscriptionId) {
    console.warn('[subscription] payment_failed event has no subscription ID')
    return { handled: false }
  }

  const existing = await subscriptionQueries.findSubscriptionByGatewayId(subscriptionId)
  if (!existing) {
    console.warn(`[subscription] payment_failed for unknown subscription: ${subscriptionId}`)
    return { handled: false }
  }

  const updated = await subscriptionQueries.updateSubscriptionByGatewayId(subscriptionId, {
    status: 'past_due',
  })

  return { handled: true, subscription: updated }
}
