import { sql } from '../index.js'

// ─── Subscription CRUD ───────────────────────────────────────────────────────

/**
 * Find the active subscription for a company.
 * @param {string} companyId
 * @returns {Promise<Object|undefined>}
 */
export async function findSubscriptionByCompany(companyId) {
  const [subscription] = await sql`
    SELECT id, company_id, gateway_subscription_id,
           plan_name, plan_id, plan_amount, plan_currency, plan_interval,
           status, trial_start, trial_end,
           current_period_start, current_period_end,
           max_staff, default_payment_method,
           created_at, updated_at
    FROM app.subscriptions
    WHERE company_id = ${companyId}
    ORDER BY created_at DESC
    LIMIT 1
  `
  return subscription
}

/**
 * Find a subscription by its gateway-specific subscription ID.
 * @param {string} gatewaySubscriptionId
 * @returns {Promise<Object|undefined>}
 */
export async function findSubscriptionByGatewayId(gatewaySubscriptionId) {
  const [subscription] = await sql`
    SELECT id, company_id, gateway_subscription_id,
           plan_name, plan_id, plan_amount, plan_currency, plan_interval,
           status, trial_start, trial_end,
           current_period_start, current_period_end,
           max_staff, default_payment_method,
           created_at, updated_at
    FROM app.subscriptions
    WHERE gateway_subscription_id = ${gatewaySubscriptionId}
    LIMIT 1
  `
  return subscription
}

/**
 * Create a new subscription record.
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function createSubscription(data) {
  const [subscription] = await sql`
    INSERT INTO app.subscriptions (
      company_id, gateway_subscription_id,
      plan_name, plan_id, plan_amount, plan_currency, plan_interval,
      status, trial_start, trial_end,
      current_period_start, current_period_end,
      max_staff, default_payment_method
    )
    VALUES (
      ${data.company_id},
      ${data.gateway_subscription_id || null},
      ${data.plan_name || null},
      ${data.plan_id || null},
      ${data.plan_amount || null},
      ${data.plan_currency || null},
      ${data.plan_interval || null},
      ${data.status || 'active'},
      ${data.trial_start || null},
      ${data.trial_end || null},
      ${data.current_period_start || null},
      ${data.current_period_end || null},
      ${data.max_staff || 5},
      ${data.default_payment_method ? JSON.stringify(data.default_payment_method) : null}
    )
    RETURNING *
  `
  return subscription
}

/**
 * Update a subscription by its gateway subscription ID.
 * @param {string} gatewaySubscriptionId
 * @param {Object} data
 * @returns {Promise<Object|undefined>}
 */
export async function updateSubscriptionByGatewayId(gatewaySubscriptionId, data) {
  const fields = {}
  const allowed = [
    'plan_name', 'plan_id', 'plan_amount', 'plan_currency', 'plan_interval',
    'status', 'trial_start', 'trial_end',
    'current_period_start', 'current_period_end',
    'max_staff', 'default_payment_method',
  ]
  for (const key of allowed) {
    if (data[key] !== undefined) {
      fields[key] = key === 'default_payment_method' && typeof data[key] === 'object'
        ? JSON.stringify(data[key])
        : data[key]
    }
  }
  if (Object.keys(fields).length === 0) return findSubscriptionByGatewayId(gatewaySubscriptionId)

  const [updated] = await sql`
    UPDATE app.subscriptions
    SET ${sql(fields)}, updated_at = NOW()
    WHERE gateway_subscription_id = ${gatewaySubscriptionId}
    RETURNING *
  `
  return updated
}

/**
 * Upsert a subscription — create or update by gateway subscription ID.
 * Used by webhook handlers to ensure idempotent processing.
 * @param {string} companyId
 * @param {string} gatewaySubscriptionId
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function upsertSubscription(companyId, gatewaySubscriptionId, data) {
  const existing = await findSubscriptionByGatewayId(gatewaySubscriptionId)
  if (existing) {
    return updateSubscriptionByGatewayId(gatewaySubscriptionId, data)
  }
  return createSubscription({
    company_id: companyId,
    gateway_subscription_id: gatewaySubscriptionId,
    ...data,
  })
}
