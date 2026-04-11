import { sql } from '../index.js'

// ─── Booking CRUD ────────────────────────────────────────────────────────────

/**
 * Find a booking by ID.
 * @param {string} bookingId
 * @returns {Promise<Object|undefined>}
 */
export async function findBookingById(bookingId) {
  const [booking] = await sql`
    SELECT id, user_id, company_id, service_id, service_name, service_pricing,
           total_price, discounts, comment, status, payment_method, payment_id,
           payment_info, added_manually, booked_by, start_time, end_time,
           booking_mandate_id, created_at
    FROM app.bookings
    WHERE id = ${bookingId}
    LIMIT 1
  `
  return booking
}

/**
 * Find bookings for a company with optional filters.
 * @param {string} companyId
 * @param {Object} [filters]
 * @param {string} [filters.startDate] - ISO date string
 * @param {string} [filters.endDate] - ISO date string
 * @param {string} [filters.userId]
 * @param {string} [filters.serviceId]
 * @param {string} [filters.status]
 * @returns {Promise<Object[]>}
 */
export async function findBookingsByCompany(companyId, filters = {}) {
  const conditions = [sql`b.company_id = ${companyId}`]

  if (filters.userId) {
    conditions.push(sql`b.user_id = ${filters.userId}`)
  }
  if (filters.serviceId) {
    conditions.push(sql`b.service_id = ${filters.serviceId}`)
  }
  if (filters.status) {
    conditions.push(sql`b.status = ${filters.status}`)
  }
  if (filters.startDate) {
    conditions.push(sql`b.created_at >= ${filters.startDate}::timestamptz`)
  }
  if (filters.endDate) {
    conditions.push(sql`b.created_at <= ${filters.endDate}::timestamptz`)
  }

  const where = conditions.reduce((acc, c, i) => i === 0 ? c : sql`${acc} AND ${c}`)

  return sql`
    SELECT b.id, b.user_id, b.company_id, b.service_id, b.service_name,
           b.service_pricing, b.total_price, b.discounts, b.comment, b.status,
           b.payment_method, b.payment_id, b.payment_info, b.added_manually,
           b.booked_by, b.start_time, b.end_time, b.booking_mandate_id, b.created_at
    FROM app.bookings b
    WHERE ${where}
    ORDER BY b.created_at DESC
  `
}

/**
 * Create a new booking.
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function createBooking(data) {
  const [booking] = await sql`
    INSERT INTO app.bookings (
      user_id, company_id, service_id, service_name, service_pricing,
      total_price, discounts, comment, status, payment_method, payment_id,
      payment_info, added_manually, booked_by, start_time, end_time,
      booking_mandate_id
    ) VALUES (
      ${data.user_id},
      ${data.company_id},
      ${data.service_id},
      ${data.service_name},
      ${data.service_pricing},
      ${data.total_price},
      ${data.discounts ?? null},
      ${data.comment ?? null},
      ${data.status ?? 'confirmed'},
      ${data.payment_method ?? 'PAY_UPON_BOOKING'},
      ${data.payment_id ?? null},
      ${data.payment_info ?? null},
      ${data.added_manually ?? false},
      ${data.booked_by ?? null},
      ${data.start_time ?? null},
      ${data.end_time ?? null},
      ${data.booking_mandate_id ?? null}
    )
    RETURNING *
  `
  return booking
}

/**
 * Update a booking. Only updates provided fields.
 * @param {string} bookingId
 * @param {Object} data
 * @returns {Promise<Object|undefined>}
 */
export async function updateBooking(bookingId, data) {
  const fields = {}
  const allowed = [
    'status', 'payment_method', 'payment_id', 'payment_info',
    'total_price', 'comment',
  ]
  for (const key of allowed) {
    if (data[key] !== undefined) {
      fields[key] = data[key]
    }
  }
  if (Object.keys(fields).length === 0) return findBookingById(bookingId)

  const [updated] = await sql`
    UPDATE app.bookings
    SET ${sql(fields)}
    WHERE id = ${bookingId}
    RETURNING *
  `
  return updated
}
