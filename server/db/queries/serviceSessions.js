import { sql } from '../index.js'

// ─── Session CRUD ────────────────────────────────────────────────────────────

/**
 * Find a session by ID.
 * @param {string} sessionId
 * @returns {Promise<Object|undefined>}
 */
export async function findSessionById(sessionId) {
  const [session] = await sql`
    SELECT id, booking_id, user_id, company_id, service_id, service_name,
           service_pricing, service_color, booking_flow_type, timestamp, price,
           status, start_time, end_time, payment_method, payment_date,
           used_payment_method, payment_intent, fee_transfer_id, paid_out_of_band,
           invoice_id, invoice_item_id, payout_id, payout_timestamp, fee, app_fee,
           gateway_fee, do_not_invoice, refund_cost, refund_cost_collection_date,
           payout_note, refund_id, cancelled_by, cancelled_by_admin, cancelled_at,
           rescheduled_by, rescheduled_at, rescheduled_from_ts, assigned_staff,
           comment, display_order, check_in_time, checked_in_by, check_out_time,
           checked_out_by, pickup_address, dropoff_address, group_id,
           booking_mandate_id, created_at, updated_at
    FROM app.service_sessions
    WHERE id = ${sessionId}
    LIMIT 1
  `
  return session
}

/**
 * Find sessions by booking ID.
 * @param {string} bookingId
 * @returns {Promise<Object[]>}
 */
export async function findSessionsByBooking(bookingId) {
  return sql`
    SELECT id, booking_id, user_id, company_id, service_id, service_name,
           service_pricing, service_color, booking_flow_type, timestamp, price,
           status, start_time, end_time, payment_method, payment_date,
           assigned_staff, comment, display_order, check_in_time, check_out_time,
           pickup_address, dropoff_address, cancelled_at, rescheduled_at,
           created_at, updated_at
    FROM app.service_sessions
    WHERE booking_id = ${bookingId}
    ORDER BY timestamp ASC
  `
}

/**
 * Find sessions for a company with filters. Joins session_resources for resource info.
 * @param {string} companyId
 * @param {Object} [filters]
 * @param {string} [filters.startDate] - start timestamp (epoch ms)
 * @param {string} [filters.endDate] - end timestamp (epoch ms)
 * @param {string} [filters.status]
 * @param {string} [filters.serviceId]
 * @param {string} [filters.staffId]
 * @param {string} [filters.userId]
 * @returns {Promise<Object[]>}
 */
export async function findSessionsByCompany(companyId, filters = {}) {
  const conditions = [sql`ss.company_id = ${companyId}`]

  if (filters.startDate) {
    const start = Number(filters.startDate) || new Date(filters.startDate).getTime()
    conditions.push(sql`ss.timestamp >= ${start}`)
  }
  if (filters.endDate) {
    const end = Number(filters.endDate) || new Date(filters.endDate).getTime()
    conditions.push(sql`ss.timestamp <= ${end}`)
  }
  if (filters.status) {
    conditions.push(sql`ss.status = ${filters.status}`)
  }
  if (filters.serviceId) {
    conditions.push(sql`ss.service_id = ${filters.serviceId}`)
  }
  if (filters.staffId) {
    conditions.push(sql`ss.assigned_staff = ${filters.staffId}`)
  }
  if (filters.userId) {
    conditions.push(sql`ss.user_id = ${filters.userId}`)
  }

  const where = conditions.reduce((acc, c, i) => i === 0 ? c : sql`${acc} AND ${c}`)

  return sql`
    SELECT ss.id, ss.booking_id, ss.user_id, ss.company_id, ss.service_id,
           ss.service_name, ss.service_pricing, ss.service_color,
           ss.booking_flow_type, ss.timestamp, ss.price, ss.status,
           ss.start_time, ss.end_time, ss.payment_method, ss.payment_date,
           ss.assigned_staff, ss.comment, ss.display_order,
           ss.check_in_time, ss.check_out_time,
           ss.pickup_address, ss.dropoff_address,
           ss.cancelled_by, ss.cancelled_by_admin, ss.cancelled_at,
           ss.rescheduled_by, ss.rescheduled_at, ss.rescheduled_from_ts,
           ss.used_payment_method, ss.paid_out_of_band, ss.do_not_invoice,
           ss.group_id, ss.created_at, ss.updated_at,
           COALESCE(
             (SELECT json_agg(json_build_object('resource_id', sr.resource_id, 'name', r.name, 'photo', r.photo))
              FROM app.session_resources sr
              JOIN app.resources r ON r.id = sr.resource_id
              WHERE sr.session_id = ss.id),
             '[]'
           ) AS resources
    FROM app.service_sessions ss
    WHERE ${where}
    ORDER BY ss.timestamp ASC, ss.display_order ASC NULLS LAST
  `
}


/**
 * Get session counts per day for a date range (for calendar day counts).
 * @param {string} companyId
 * @param {number} startDate - epoch ms
 * @param {number} endDate - epoch ms
 * @returns {Promise<Object[]>} - array of { day, count }
 */
export async function findSessionCountsByDateRange(companyId, startDate, endDate) {
  return sql`
    SELECT
      to_char(to_timestamp(timestamp / 1000) AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day,
      COUNT(*)::int AS count
    FROM app.service_sessions
    WHERE company_id = ${companyId}
      AND timestamp >= ${Number(startDate) || new Date(startDate).getTime()}
      AND timestamp <= ${Number(endDate) || new Date(endDate).getTime()}
      AND status != 'cancelled'
    GROUP BY day
    ORDER BY day ASC
  `
}

/**
 * Create a new session.
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function createSession(data) {
  const [session] = await sql`
    INSERT INTO app.service_sessions (
      booking_id, user_id, company_id, service_id, service_name,
      service_pricing, service_color, booking_flow_type, timestamp, price,
      status, start_time, end_time, payment_method, assigned_staff,
      comment, pickup_address, dropoff_address, booking_mandate_id
    ) VALUES (
      ${data.booking_id},
      ${data.user_id},
      ${data.company_id},
      ${data.service_id},
      ${data.service_name},
      ${data.service_pricing},
      ${data.service_color ?? '#DDD'},
      ${data.booking_flow_type},
      ${data.timestamp},
      ${data.price},
      ${data.status ?? 'scheduled'},
      ${data.start_time ?? null},
      ${data.end_time ?? null},
      ${data.payment_method ?? 'PAY_UPON_BOOKING'},
      ${data.assigned_staff ?? null},
      ${data.comment ?? null},
      ${data.pickup_address ?? null},
      ${data.dropoff_address ?? null},
      ${data.booking_mandate_id ?? null}
    )
    RETURNING *
  `
  return session
}

/**
 * Create session-resource links.
 * @param {string} sessionId
 * @param {string[]} resourceIds
 * @returns {Promise<void>}
 */
export async function createSessionResources(sessionId, resourceIds) {
  if (!resourceIds.length) return
  for (const resourceId of resourceIds) {
    await sql`
      INSERT INTO app.session_resources (session_id, resource_id)
      VALUES (${sessionId}, ${resourceId})
      ON CONFLICT DO NOTHING
    `
  }
}

/**
 * Update a session. Only updates provided fields.
 * @param {string} sessionId
 * @param {Object} data
 * @returns {Promise<Object|undefined>}
 */
export async function updateSession(sessionId, data) {
  const fields = {}
  const allowed = [
    'status', 'start_time', 'end_time', 'payment_method', 'payment_date',
    'used_payment_method', 'payment_intent', 'paid_out_of_band',
    'assigned_staff', 'comment', 'display_order', 'check_in_time',
    'checked_in_by', 'check_out_time', 'checked_out_by',
    'pickup_address', 'dropoff_address', 'price', 'fee', 'app_fee',
    'gateway_fee', 'do_not_invoice', 'refund_cost', 'refund_id',
    'cancelled_by', 'cancelled_by_admin', 'cancelled_at',
    'rescheduled_by', 'rescheduled_at', 'rescheduled_from_ts',
    'timestamp', 'group_id', 'invoice_id', 'invoice_item_id',
    'payout_id', 'payout_timestamp', 'payout_note',
  ]
  for (const key of allowed) {
    if (data[key] !== undefined) {
      fields[key] = data[key]
    }
  }
  if (Object.keys(fields).length === 0) return findSessionById(sessionId)

  const [updated] = await sql`
    UPDATE app.service_sessions
    SET ${sql(fields)}, updated_at = NOW()
    WHERE id = ${sessionId}
    RETURNING *
  `
  return updated
}

/**
 * Update session status.
 * @param {string} sessionId
 * @param {string} newStatus
 * @returns {Promise<Object|undefined>}
 */
export async function updateSessionStatus(sessionId, newStatus) {
  const [updated] = await sql`
    UPDATE app.service_sessions
    SET status = ${newStatus}, updated_at = NOW()
    WHERE id = ${sessionId}
    RETURNING *
  `
  return updated
}

/**
 * Insert a status transition log entry.
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function insertStatusTransition(data) {
  const [transition] = await sql`
    INSERT INTO app.status_transitions (
      session_id, from_status, to_status, triggered_by, notes
    ) VALUES (
      ${data.session_id},
      ${data.from_status ?? null},
      ${data.to_status},
      ${data.triggered_by ?? null},
      ${data.notes ?? null}
    )
    RETURNING *
  `
  return transition
}

/**
 * Bulk cancel sessions.
 * @param {string[]} sessionIds
 * @param {string} cancelledBy
 * @param {boolean} cancelledByAdmin
 * @returns {Promise<Object[]>}
 */
export async function bulkCancelSessions(sessionIds, cancelledBy, cancelledByAdmin) {
  if (!sessionIds.length) return []
  return sql`
    UPDATE app.service_sessions
    SET status = 'cancelled',
        cancelled_by = ${cancelledBy},
        cancelled_by_admin = ${cancelledByAdmin},
        cancelled_at = NOW(),
        updated_at = NOW()
    WHERE id = ANY(${sessionIds})
    RETURNING *
  `
}

// ─── Notes ───────────────────────────────────────────────────────────────────

/**
 * Find notes for a session.
 * @param {string} sessionId
 * @returns {Promise<Object[]>}
 */
export async function findSessionNotes(sessionId) {
  return sql`
    SELECT id, session_id, resource_id, timestamp, note
    FROM app.session_notes
    WHERE session_id = ${sessionId}
    ORDER BY timestamp ASC
  `
}

/**
 * Add a note to a session.
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function addSessionNote(data) {
  const [note] = await sql`
    INSERT INTO app.session_notes (session_id, resource_id, timestamp, note)
    VALUES (
      ${data.session_id},
      ${data.resource_id ?? null},
      ${data.timestamp},
      ${data.note}
    )
    RETURNING *
  `
  return note
}

// ─── Tags ────────────────────────────────────────────────────────────────────

/**
 * Find tags for a session.
 * @param {string} sessionId
 * @returns {Promise<Object[]>}
 */
export async function findSessionTags(sessionId) {
  return sql`
    SELECT id, session_id, resource_id, value
    FROM app.session_tags
    WHERE session_id = ${sessionId}
    ORDER BY value ASC
  `
}

/**
 * Add a tag to a session.
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function addSessionTag(data) {
  const [tag] = await sql`
    INSERT INTO app.session_tags (session_id, resource_id, value)
    VALUES (${data.session_id}, ${data.resource_id}, ${data.value})
    RETURNING *
  `
  return tag
}

// ─── Ordering ────────────────────────────────────────────────────────────────

/**
 * Find resources linked to a session.
 * @param {string} sessionId
 * @returns {Promise<Object[]>}
 */
export async function findResourcesBySession(sessionId) {
  return sql`
    SELECT r.id, r.name, r.photo, r.data
    FROM app.session_resources sr
    JOIN app.resources r ON r.id = sr.resource_id
    WHERE sr.session_id = ${sessionId}
    ORDER BY r.name ASC
  `
}

// ─── Ordering (display) ─────────────────────────────────────────────────────

/**
 * Update display order for sessions within a day.
 * @param {Array<{id: string, display_order: number}>} items
 * @returns {Promise<void>}
 */
export async function updateSessionOrder(items) {
  if (!items.length) return
  await sql.begin(async (tx) => {
    for (const item of items) {
      await tx`
        UPDATE app.service_sessions
        SET display_order = ${item.display_order}, updated_at = NOW()
        WHERE id = ${item.id}
      `
    }
  })
}
