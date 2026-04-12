import { sql } from '../index.js'

// ─── Audit Log CRUD ──────────────────────────────────────────────────────────

/**
 * Insert an audit log entry.
 * @param {Object} data
 * @param {string} data.actor_id — UUID of the user performing the action
 * @param {string} data.actor_role — role of the actor (e.g. 'super_admin')
 * @param {string} data.action — action performed (e.g. 'company.suspend')
 * @param {string} data.target_type — type of target (e.g. 'company', 'user')
 * @param {string} [data.target_id] — UUID of the target entity
 * @param {Object} [data.details] — additional details as JSONB
 * @param {string} [data.ip_address] — IP address of the actor
 * @returns {Promise<Object>}
 */
export async function insertAuditEntry(data) {
  const [entry] = await sql`
    INSERT INTO events.audit_log (
      actor_id, actor_role, action, target_type, target_id, details, ip_address
    )
    VALUES (
      ${data.actor_id},
      ${data.actor_role || 'super_admin'},
      ${data.action},
      ${data.target_type},
      ${data.target_id || null},
      ${data.details ? JSON.stringify(data.details) : null},
      ${data.ip_address || null}
    )
    RETURNING *
  `
  return entry
}

/**
 * Search audit log entries with pagination and optional filters.
 * @param {Object} [filters]
 * @param {string} [filters.actor_id]
 * @param {string} [filters.action]
 * @param {string} [filters.target_type]
 * @param {string} [filters.target_id]
 * @param {string} [filters.from] — ISO date string for start of date range
 * @param {string} [filters.to] — ISO date string for end of date range
 * @param {number} [filters.limit=50]
 * @param {number} [filters.offset=0]
 * @returns {Promise<Object[]>}
 */
export async function findAuditEntries(filters = {}) {
  const { limit = 50, offset = 0 } = filters

  const conditions = [sql`1 = 1`]

  if (filters.actor_id) {
    conditions.push(sql`a.actor_id = ${filters.actor_id}`)
  }
  if (filters.action) {
    conditions.push(sql`a.action = ${filters.action}`)
  }
  if (filters.target_type) {
    conditions.push(sql`a.target_type = ${filters.target_type}`)
  }
  if (filters.target_id) {
    conditions.push(sql`a.target_id = ${filters.target_id}`)
  }
  if (filters.from) {
    conditions.push(sql`a.created_at >= ${filters.from}`)
  }
  if (filters.to) {
    conditions.push(sql`a.created_at <= ${filters.to}`)
  }

  const where = conditions.reduce((a, b) => sql`${a} AND ${b}`)

  return sql`
    SELECT a.id, a.actor_id, a.actor_role, a.action,
           a.target_type, a.target_id, a.details, a.ip_address,
           a.created_at,
           u.name AS actor_name
    FROM events.audit_log a
    LEFT JOIN auth.users u ON u.id = a.actor_id
    WHERE ${where}
    ORDER BY a.created_at DESC
    LIMIT ${limit} OFFSET ${offset}
  `
}

/**
 * Count audit log entries matching filters (for pagination).
 * @param {Object} [filters]
 * @param {string} [filters.actor_id]
 * @param {string} [filters.action]
 * @param {string} [filters.target_type]
 * @param {string} [filters.target_id]
 * @param {string} [filters.from]
 * @param {string} [filters.to]
 * @returns {Promise<number>}
 */
export async function countAuditEntries(filters = {}) {
  const conditions = [sql`1 = 1`]

  if (filters.actor_id) {
    conditions.push(sql`actor_id = ${filters.actor_id}`)
  }
  if (filters.action) {
    conditions.push(sql`action = ${filters.action}`)
  }
  if (filters.target_type) {
    conditions.push(sql`target_type = ${filters.target_type}`)
  }
  if (filters.target_id) {
    conditions.push(sql`target_id = ${filters.target_id}`)
  }
  if (filters.from) {
    conditions.push(sql`created_at >= ${filters.from}`)
  }
  if (filters.to) {
    conditions.push(sql`created_at <= ${filters.to}`)
  }

  const where = conditions.reduce((a, b) => sql`${a} AND ${b}`)

  const [{ count }] = await sql`
    SELECT COUNT(*)::int AS count
    FROM events.audit_log
    WHERE ${where}
  `
  return count
}
