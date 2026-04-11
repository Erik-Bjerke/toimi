/**
 * @typedef {Object} Booking
 * @property {string} id
 * @property {string} user_id
 * @property {string} company_id
 * @property {string} service_id
 * @property {string} status
 * @property {number} [price]
 * @property {string} [payment_method]
 * @property {string} [comment]
 * @property {Object} [pickup_address]
 * @property {Object} [dropoff_address]
 * @property {string} created_at
 */

/**
 * @typedef {Object} PriceResult
 * @property {number} totalPrice
 * @property {number} [unitPrice]
 * @property {Object[]} [discountsApplied]
 */

/**
 * @typedef {Object} AvailableTimesResult
 * @property {Object[]} times
 */

/**
 * Booking composable — booking CRUD, pricing, availability via `useState`.
 * Uses `$fetch` for API calls to /api/booking/* endpoints.
 *
 * Validates: Requirements 10.1, 11.1, 11.2, 11.3, 11.4, 11.5, 11.20
 */
export function useBooking() {
  const bookings = useState('bookings', () => [])
  const currentBooking = useState('current-booking', () => null)
  const loading = useState('bookings-loading', () => false)

  /**
   * Create a new booking.
   * @param {{ serviceId: string, dates: string[], resourceIds: string[], startTime?: string, endTime?: string, comment?: string, paymentMethod?: string, pickupAddress?: Object, dropoffAddress?: Object }} payload
   * @returns {Promise<Object>}
   */
  async function createBooking(payload) {
    loading.value = true
    try {
      const data = await $fetch('/api/booking', {
        method: 'POST',
        body: payload,
      })
      currentBooking.value = data.data
      return data.data
    } finally {
      loading.value = false
    }
  }

  /**
   * Calculate price for a booking before creation.
   * @param {{ serviceId: string, dates: string[], resourceIds: string[], clientId?: string }} payload
   * @returns {Promise<PriceResult>}
   */
  async function calculatePrice(payload) {
    const data = await $fetch('/api/booking/price', {
      method: 'POST',
      body: payload,
    })
    return data.data
  }

  /**
   * Fetch available times for a service on a given date.
   * @param {{ serviceId: string, date: string, flowType?: string }} params
   * @returns {Promise<AvailableTimesResult>}
   */
  async function fetchAvailableTimes(params) {
    const data = await $fetch('/api/booking/fetch-times', { params })
    return data.data
  }

  return {
    bookings,
    currentBooking,
    loading,
    createBooking,
    calculatePrice,
    fetchAvailableTimes,
  }
}
