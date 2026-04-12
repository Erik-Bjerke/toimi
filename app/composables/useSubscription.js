/**
 * @typedef {Object} Subscription
 * @property {string} id
 * @property {string} company_id
 * @property {string} plan_name
 * @property {string} plan_id
 * @property {number} plan_amount
 * @property {string} plan_currency
 * @property {string} plan_interval
 * @property {string} status — active, trialing, past_due, cancelled, expired
 * @property {string|null} trial_start
 * @property {string|null} trial_end
 * @property {string|null} current_period_start
 * @property {string|null} current_period_end
 */

/** Statuses that allow access to company features. */
const ACTIVE_STATUSES = ['active', 'trialing', 'past_due']

/**
 * Subscription composable — subscription status, checkout via `useState`.
 * Uses `$fetch` for API calls to /api/subscription/* endpoints.
 *
 * Validates: Requirements 16.1, 16.2, 16.3, 16.4, 16.5
 */
export function useSubscription() {
  const subscription = useState('subscription', () => null)
  const loading = useState('subscription-loading', () => false)
  const error = useState('subscription-error', () => null)

  /**
   * Fetch the current subscription for the active company.
   * @returns {Promise<void>}
   */
  async function fetchSubscription() {
    loading.value = true
    error.value = null
    try {
      const data = await $fetch('/api/subscription')
      subscription.value = data.subscription
    } catch (err) {
      subscription.value = null
      error.value = err?.data?.message || err?.message || 'Failed to load subscription'
      throw err
    } finally {
      loading.value = false
    }
  }

  /**
   * Initiate subscription checkout via the Payment_Gateway.
   * @param {string} planId — the price/plan ID from the payment gateway
   * @returns {Promise<Object>} — the created/updated subscription
   */
  async function checkout(planId) {
    loading.value = true
    error.value = null
    try {
      const data = await $fetch('/api/subscription/checkout', {
        method: 'POST',
        body: { planId },
      })
      subscription.value = data.subscription
      return data.subscription
    } catch (err) {
      error.value = err?.data?.message || err?.message || 'Checkout failed'
      throw err
    } finally {
      loading.value = false
    }
  }

  /** Whether the subscription allows access (active, trialing, or past_due). */
  const isActive = computed(() => {
    if (!subscription.value) return false
    return ACTIVE_STATUSES.includes(subscription.value.status)
  })

  /** Human-readable status label key for i18n. */
  const statusLabel = computed(() => {
    if (!subscription.value) return 'none'
    return subscription.value.status || 'none'
  })

  /** DaisyUI badge class based on subscription status. */
  const statusBadgeClass = computed(() => {
    const status = subscription.value?.status
    switch (status) {
      case 'active': return 'badge-success'
      case 'trialing': return 'badge-info'
      case 'past_due': return 'badge-warning'
      case 'cancelled': return 'badge-error'
      case 'expired': return 'badge-error'
      default: return 'badge-ghost'
    }
  })

  return {
    subscription,
    loading,
    error,
    fetchSubscription,
    checkout,
    isActive,
    statusLabel,
    statusBadgeClass,
  }
}
