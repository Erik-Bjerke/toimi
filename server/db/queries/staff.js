import { sql } from '../index.js'

// ─── Staff Membership CRUD ──────────────────────────────────────────────────

/**
 * List staff memberships for a company with user join, pagination, and search.
 * @param {string} companyId
 * @param {Object} [opts]
 * @param {number} [opts.limit=50]
 * @param {number} [opts.offset=0]
 * @param {string} [opts.search]
 * @returns {Promise<{ rows: Object[], total: number }>}
 */
export async function listStaff(companyId, opts = {}) {
  const { limit = 50, offset = 0, search } = opts

  const conditions = [
    sql`m.company_id = ${companyId}`,
    sql`m.role = 'staff'`,
    sql`m.deleted = FALSE`,
  ]

  if (search) {
    conditions.push(sql`(
      u.name ILIKE ${'%' + search + '%'}
      OR u.phone ILIKE ${'%' + search + '%'}
      OR u.email ILIKE ${'%' + search + '%'}
    )`)
  }

  const where = conditions.reduce((a, b) => sql`${a} AND ${b}`)

  const [{ count }] = await sql`
    SELECT COUNT(*)::int AS count
    FROM auth.company_memberships m
    JOIN auth.users u ON u.id = m.user_id
    WHERE ${where}
  `

  const rows = await sql`
    SELECT m.id, m.user_id, m.company_id, m.role, m.permissions,
           m.address, m.city, m.postcode,
           m.enabled, m.created_at, m.updated_at,
           u.name AS user_name, u.phone AS user_phone,
           u.email AS user_email, u.photo AS user_photo
    FROM auth.company_memberships m
    JOIN auth.users u ON u.id = m.user_id
    WHERE ${where}
    ORDER BY u.name ASC
    LIMIT ${limit} OFFSET ${offset}
  `

  return { rows, total: count }
}

/**
 * Find a staff membership by ID with user join.
 * @param {string} membershipId
 * @returns {Promise<Object|undefined>}
 */
export async function findStaffById(membershipId) {
  const [staff] = await sql`
    SELECT m.id, m.user_id, m.company_id, m.role, m.permissions,
           m.address, m.city, m.postcode,
           m.enabled, m.deleted, m.created_at, m.updated_at,
           u.name AS user_name, u.phone AS user_phone,
           u.email AS user_email, u.photo AS user_photo
    FROM auth.company_memberships m
    JOIN auth.users u ON u.id = m.user_id
    WHERE m.id = ${membershipId}
    LIMIT 1
  `
  return staff
}

/**
 * Update the permissions array on a staff membership.
 * @param {string} membershipId
 * @param {string[]} permissions
 * @returns {Promise<Object|undefined>}
 */
export async function updateStaffPermissions(membershipId, permissions) {
  const [updated] = await sql`
    UPDATE auth.company_memberships
    SET permissions = ${permissions}, updated_at = NOW()
    WHERE id = ${membershipId} AND deleted = FALSE
    RETURNING *
  `
  return updated
}
