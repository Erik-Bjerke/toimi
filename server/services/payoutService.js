import * as payoutQueries from '../db/queries/payouts.js'
import { findCompanyById } from '../db/queries/companies.js'
import { NotFoundError } from '../utils/errors.js'
import { getGateway } from '../gateways/gatewayRegistry.js'
import { sql } from '../db/index.js'

// ─── Payout Business Logic ──────────────────────────────────────────────────

/**
 * Calculate payout breakdown from eligible sessions.
 * @param {string} companyId
 * @returns {Promise<{ sessions: Object[], totalPrice: number, totalFees: number, netAmount: number }>}
 */
export async function calculatePayout(companyId) {
  const sessions = await payoutQueries.findEligibleSessions(companyId)

  let totalPrice = 0
  let totalFees = 0

  for (const session of sessions) {
    const price = Number(session.price) || 0
    const fee = Number(session.fee) || 0
    const appFee = Number(session.app_fee) || 0
    const gatewayFee = Number(session.gateway_fee) || 0
    totalPrice += price
    totalFees += fee + appFee + gatewayFee
  }

  const netAmount = totalPrice - totalFees

  return { sessions, totalPrice, totalFees, netAmount }
}


/**
 * Create a payout record with line items from eligible sessions and execute via Payment_Gateway.
 * @param {Object} params
 * @param {string} params.companyId
 * @param {string} [params.currency]
 * @returns {Promise<Object>}
 */
export async function createPayout({ companyId, currency = 'GBP' }) {
  const company = await findCompanyById(companyId)
  if (!company) {
    throw new NotFoundError('Company not found')
  }

  const { sessions, totalPrice, totalFees, netAmount } = await calculatePayout(companyId)

  if (!sessions.length) {
    throw new NotFoundError('No eligible sessions for payout')
  }

  // Create payout record
  const payout = await payoutQueries.createPayout({
    company_id: companyId,
    status: 'pending',
    amount: netAmount,
    fees: totalFees,
    currency,
  })

  // Create line items for each session
  const items = []
  for (const session of sessions) {
    const price = Number(session.price) || 0
    const fee = Number(session.fee) || 0
    const appFee = Number(session.app_fee) || 0
    const gatewayFee = Number(session.gateway_fee) || 0
    const sessionFees = fee + appFee + gatewayFee
    const net = price - sessionFees

    const item = await payoutQueries.createPayoutItem({
      payout_id: payout.id,
      session_id: session.id,
      description: session.service_name,
      price,
      fee,
      app_fee: appFee,
      gateway_fee: gatewayFee,
      net,
    })
    items.push(item)

    // Mark session as included in this payout
    await sql`
      UPDATE app.service_sessions
      SET payout_id = ${payout.id}, payout_timestamp = NOW()
      WHERE id = ${session.id}
    `
  }

  // Execute payout via Payment_Gateway
  let updatedPayout = payout
  try {
    const gateway = getGateway(companyId)
    const result = await gateway.executePayout({
      connectedAccountId: company.gateway_account_id,
      amount: netAmount,
      currency,
    })

    updatedPayout = await payoutQueries.updatePayoutStatus(
      payout.id,
      result.status || 'paid',
      result.id,
    )
    if (result.arrivalDate) {
      await sql`
        UPDATE app.payouts
        SET arrival_date = ${result.arrivalDate}
        WHERE id = ${payout.id}
      `
    }
  } catch (err) {
    updatedPayout = await payoutQueries.updatePayoutStatus(payout.id, 'failed')
  }

  return { ...updatedPayout, items }
}

/**
 * Get a payout with its line items.
 * @param {string} payoutId
 * @returns {Promise<Object>}
 */
export async function getPayout(payoutId) {
  const payout = await payoutQueries.findPayoutById(payoutId)
  if (!payout) {
    throw new NotFoundError('Payout not found')
  }
  return payout
}

/**
 * List payouts for a company with optional filters.
 * @param {string} companyId
 * @param {Object} [filters]
 * @param {string} [filters.status]
 * @param {string} [filters.startDate]
 * @param {string} [filters.endDate]
 * @returns {Promise<Object[]>}
 */
export async function listPayouts(companyId, filters = {}) {
  return payoutQueries.findPayoutsByCompany(companyId, filters)
}

/**
 * Get eligible sessions and calculated amounts for payout preview.
 * @param {string} companyId
 * @returns {Promise<{ sessions: Object[], totalPrice: number, totalFees: number, netAmount: number }>}
 */
export async function getIncomingPayoutDetails(companyId) {
  return calculatePayout(companyId)
}
