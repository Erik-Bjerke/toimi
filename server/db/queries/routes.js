import { sql } from '../index.js'

// ─── Route CRUD ──────────────────────────────────────────────────────────────

/**
 * Find all routes for a company with optional filters.
 * Joins route_stops to include stops with session info.
 * @param {string} companyId
 * @param {{ date?: string, staffId?: string }} [filters]
 * @returns {Promise<Object[]>}
 */
export async function findRoutesByCompany(companyId, filters = {}) {
  const conditions = [sql`r.company_id = ${companyId}`]

  if (filters.date) {
    conditions.push(sql`r.date = ${filters.date}`)
  }
  if (filters.staffId) {
    conditions.push(sql`r.assigned_staff = ${filters.staffId}`)
  }

  const where = conditions.reduce((acc, cond, i) => {
    return i === 0 ? cond : sql`${acc} AND ${cond}`
  })

  const routes = await sql`
    SELECT r.id, r.company_id, r.name, r.date, r.assigned_staff,
           r.created_at, r.updated_at,
           COALESCE(
             json_agg(
               json_build_object(
                 'id', rs.id,
                 'route_id', rs.route_id,
                 'session_id', rs.session_id,
                 'stop_order', rs.stop_order,
                 'location', rs.location,
                 'estimated_arrival', rs.estimated_arrival,
                 'stop_type', rs.stop_type,
                 'notes', rs.notes,
                 'session', json_build_object(
                   'id', ss.id,
                   'service_name', ss.service_name,
                   'start_time', ss.start_time,
                   'end_time', ss.end_time,
                   'status', ss.status,
                   'assigned_staff', ss.assigned_staff
                 )
               ) ORDER BY rs.stop_order ASC
             ) FILTER (WHERE rs.id IS NOT NULL),
             '[]'::json
           ) AS stops
    FROM app.routes r
    LEFT JOIN app.route_stops rs ON rs.route_id = r.id
    LEFT JOIN app.service_sessions ss ON ss.id = rs.session_id
    WHERE ${where}
    GROUP BY r.id
    ORDER BY r.date ASC, r.created_at ASC
  `
  return routes
}


/**
 * Find a single route by ID with stops and session info.
 * @param {string} routeId
 * @returns {Promise<Object|undefined>}
 */
export async function findRouteById(routeId) {
  const rows = await sql`
    SELECT r.id, r.company_id, r.name, r.date, r.assigned_staff,
           r.created_at, r.updated_at,
           COALESCE(
             json_agg(
               json_build_object(
                 'id', rs.id,
                 'route_id', rs.route_id,
                 'session_id', rs.session_id,
                 'stop_order', rs.stop_order,
                 'location', rs.location,
                 'estimated_arrival', rs.estimated_arrival,
                 'stop_type', rs.stop_type,
                 'notes', rs.notes,
                 'session', json_build_object(
                   'id', ss.id,
                   'service_name', ss.service_name,
                   'start_time', ss.start_time,
                   'end_time', ss.end_time,
                   'status', ss.status,
                   'assigned_staff', ss.assigned_staff
                 )
               ) ORDER BY rs.stop_order ASC
             ) FILTER (WHERE rs.id IS NOT NULL),
             '[]'::json
           ) AS stops
    FROM app.routes r
    LEFT JOIN app.route_stops rs ON rs.route_id = r.id
    LEFT JOIN app.service_sessions ss ON ss.id = rs.session_id
    WHERE r.id = ${routeId}
    GROUP BY r.id
    LIMIT 1
  `
  return rows[0]
}

/**
 * Create a new route.
 * @param {Object} data
 * @param {string} data.company_id
 * @param {string} [data.name]
 * @param {string} data.date
 * @param {string} [data.assigned_staff]
 * @returns {Promise<Object>}
 */
export async function createRoute(data) {
  const [route] = await sql`
    INSERT INTO app.routes (company_id, name, date, assigned_staff)
    VALUES (
      ${data.company_id},
      ${data.name ?? null},
      ${data.date},
      ${data.assigned_staff ?? null}
    )
    RETURNING *
  `
  return route
}

/**
 * Update a route. Only updates provided fields.
 * @param {string} routeId
 * @param {Object} data
 * @returns {Promise<Object|undefined>}
 */
export async function updateRoute(routeId, data) {
  const fields = {}
  const allowed = ['name', 'date', 'assigned_staff']
  for (const key of allowed) {
    if (data[key] !== undefined) {
      fields[key] = data[key]
    }
  }
  if (Object.keys(fields).length === 0) return findRouteById(routeId)

  const [updated] = await sql`
    UPDATE app.routes
    SET ${sql(fields)}, updated_at = NOW()
    WHERE id = ${routeId}
    RETURNING *
  `
  return updated
}

/**
 * Delete a route and cascade stops (FK cascade handles route_stops).
 * @param {string} routeId
 * @returns {Promise<Object|undefined>}
 */
export async function deleteRoute(routeId) {
  await sql`DELETE FROM app.route_stops WHERE route_id = ${routeId}`
  const [deleted] = await sql`
    DELETE FROM app.routes WHERE id = ${routeId}
    RETURNING id
  `
  return deleted
}

// ─── Route Stops ─────────────────────────────────────────────────────────────

/**
 * Find all stops for a route, ordered, with session info.
 * @param {string} routeId
 * @returns {Promise<Object[]>}
 */
export async function findStopsByRoute(routeId) {
  return sql`
    SELECT rs.id, rs.route_id, rs.session_id, rs.stop_order,
           rs.location, rs.estimated_arrival, rs.stop_type, rs.notes,
           rs.created_at, rs.updated_at,
           ss.service_name, ss.start_time, ss.end_time, ss.status AS session_status
    FROM app.route_stops rs
    LEFT JOIN app.service_sessions ss ON ss.id = rs.session_id
    WHERE rs.route_id = ${routeId}
    ORDER BY rs.stop_order ASC
  `
}

/**
 * Add a stop to a route.
 * @param {Object} data
 * @param {string} data.route_id
 * @param {string} data.session_id
 * @param {number} data.stop_order
 * @param {Object} [data.location]
 * @param {string} [data.estimated_arrival]
 * @param {string} [data.stop_type]
 * @param {string} [data.notes]
 * @returns {Promise<Object>}
 */
export async function addStop(data) {
  const [stop] = await sql`
    INSERT INTO app.route_stops (route_id, session_id, stop_order, location, estimated_arrival, stop_type, notes)
    VALUES (
      ${data.route_id},
      ${data.session_id},
      ${data.stop_order},
      ${data.location ?? null},
      ${data.estimated_arrival ?? null},
      ${data.stop_type ?? 'pickup'},
      ${data.notes ?? null}
    )
    RETURNING *
  `
  return stop
}

/**
 * Remove a stop by ID.
 * @param {string} stopId
 * @returns {Promise<Object|undefined>}
 */
export async function removeStop(stopId) {
  const [deleted] = await sql`
    DELETE FROM app.route_stops WHERE id = ${stopId}
    RETURNING id
  `
  return deleted
}

/**
 * Reorder stops within a route. Updates stop_order for multiple stops in a transaction.
 * @param {string} routeId
 * @param {Array<{stopId: string, stopOrder: number}>} items
 * @returns {Promise<void>}
 */
export async function reorderStops(routeId, items) {
  if (!items.length) return
  await sql.begin(async (tx) => {
    for (const item of items) {
      await tx`
        UPDATE app.route_stops
        SET stop_order = ${item.stopOrder}, updated_at = NOW()
        WHERE id = ${item.stopId} AND route_id = ${routeId}
      `
    }
  })
}
