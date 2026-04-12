/**
 * @typedef {Object} Payout
 * @property {string} id
 * @property {string} company_id
 * @property {string} status - pending | paid | failed
 * @property {number} amount
 * @property {number} fees
 * @property {string} currency
 * @property {string} [arrival_date]
 * @property {string} created_at
 * @property {PayoutItem[]} [items]
 */

/**
 * @typedef {Object} PayoutItem
 * @property {string} id
 * @property {string} payout_id
 * @property {string} [session_id]
 * @property {string} [description]
 * @property {number} price
 * @property {number} fee
 * @property {number} app_fee
 * @property {number} gateway_fee
 * @property {number} net
 */

/**
 * @typedef {Object} IncomingPayoutData
 * @property {Object[]} sessions
 * @property {number} totalPrice
 * @property {number} totalFees
 * @property {number} netAmount
 */

/**
 * Payout composable — payout operations via `useState`.
 * Uses `$fetch` for API calls to /api/payout/* endpoints.
 *
 * Validates: Requirements 14.7, 14.8, 14.9
 */
export function usePayouts() {
  const payouts = useState('payouts', () => [])
  const currentPayout = useState('current-payout', () => null)
  const incomingPayout = useState('incoming-payout', () => null)
  const loading = useState('payouts-loading', () => false)

  /**
   * Fetch payouts with optional filters.
   * @param {Object} [filters]
   * @param {string} [filters.status]
   * @param {string} [filters.startDate]
   * @param {string} [filters.endDate]
   * @returns {Promise<void>}
   */
  async function fetchPayouts(filters = {}) {
    loading.value = true
    try {
      const params = {}
      if (filters.status) params.status = filters.status
      if (filters.startDate) params.startDate = filters.startDate
      if (filters.endDate) params.endDate = filters.endDate

      const data = await $fetch('/api/payout', { params })
      payouts.value = data.payouts || []
    } catch (err) {
      payouts.value = []
      throw err
    } finally {
      loading.value = false
    }
  }

  /**
   * Fetch a single payout by ID (includes items).
   * @param {string} id
   * @returns {Promise<Object>}
   */
  async function fetchPayout(id) {
    loading.value = true
    try {
      const data = await $fetch(`/api/payout/${id}`)
      currentPayout.value = data.payout
      return data.payout
    } catch (err) {
      currentPayout.value = null
      throw err
    } finally {
      loading.value = false
    }
  }

  /**
   * Fetch incoming payout preview (eligible sessions + calculated amounts).
   * @returns {Promise<IncomingPayoutData>}
   */
  async function fetchIncomingPayout() {
    loading.value = true
    try {
      const data = await $fetch('/api/payout/incoming')
      incomingPayout.value = {
        sessions: data.sessions || [],
        totalPrice: data.totalPrice || 0,
        totalFees: data.totalFees || 0,
        netAmount: data.netAmount || 0,
      }
      return incomingPayout.value
    } catch (err) {
      incomingPayout.value = null
      throw err
    } finally {
      loading.value = false
    }
  }

  /**
   * Create a payout (request payout of eligible sessions).
   * @param {string} [currency]
   * @returns {Promise<Object>}
   */
  async function createPayout(currency) {
    loading.value = true
    try {
      const body = {}
      if (currency) body.currency = currency
      const data = await $fetch('/api/payout', {
        method: 'POST',
        body,
      })
      currentPayout.value = data.payout
      return data.payout
    } finally {
      loading.value = false
    }
  }

  return {
    payouts,
    currentPayout,
    incomingPayout,
    loading,
    fetchPayouts,
    fetchPayout,
    fetchIncomingPayout,
    createPayout,
  }
}
