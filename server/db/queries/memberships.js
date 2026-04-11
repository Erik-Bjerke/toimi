import { sql } from '../index.js'

// ─── Membership CRUD ─────────────────────────────────────────────────────────

/**
 * Find a membership by ID.
 * @param {string} membershipId
 * @returns {Promise<Object|undefined>}
 */
export async function findMembershipById(membershipId) {
  const [membership] = await sql`
    SELECT m.*, u.name AS user_name, u.phone AS user_phone, u.email AS user_email, u.photo AS user_photo
    FROM auth.company_memberships m
    JOIN auth.users u ON u.id = m.user_id
    WHERE m.id = ${membershipId}
    LIMIT 1
  `
  return membership
}

/**
 * Find a membership by user_id + company_id (including deleted).
 * @param {string} userId
 * @param {string} companyId
 * @returns {Promise<Object|undefined>}
 */
export async function findMembershipByUserAndCompany(userId, companyId) {
  const [membership] = await sql`
    SELECT *
    FROM auth.company_memberships
    WHERE user_id = ${userId} AND company_id = ${companyId}
    LIMIT 1
  `
  return membership
}

/**
 * Find active (non-deleted) membership by user_id + company_id.
 * @param {string} userId
 * @param {string} companyId
 * @returns {Promise<Object|undefined>}
 */
export async function findActiveMembership(userId, companyId) {
  const [membership] = await sql`
    SELECT *
    FROM auth.company_memberships
    WHERE user_id = ${userId} AND company_id = ${companyId} AND deleted = FALSE
    LIMIT 1
  `
  return membership
}


/**
 * Create a new membership.
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function createMembership(data) {
  const [membership] = await sql`
    INSERT INTO auth.company_memberships (
      user_id, company_id, role, permissions,
      address, city, postcode,
      emergency_name, emergency_number, emergency_email, emergency_address,
      house_access, house_access_note,
      notes_searchable, notes_non_searchable,
      can_book, default_staff_id, color, group_id,
      custom_payment_method, custom_recurring_payment_method,
      granted_by_user_id, guest_permission_level,
      enabled
    )
    VALUES (
      ${data.user_id},
      ${data.company_id},
      ${data.role},
      ${data.permissions || []},
      ${data.address || null},
      ${data.city || null},
      ${data.postcode || null},
      ${data.emergency_name || null},
      ${data.emergency_number || null},
      ${data.emergency_email || null},
      ${data.emergency_address || null},
      ${data.house_access || null},
      ${data.house_access_note || null},
      ${data.notes_searchable || []},
      ${data.notes_non_searchable || []},
      ${data.can_book ?? true},
      ${data.default_staff_id || null},
      ${data.color || null},
      ${data.group_id || null},
      ${data.custom_payment_method || null},
      ${data.custom_recurring_payment_method || null},
      ${data.granted_by_user_id || null},
      ${data.guest_permission_level || null},
      ${data.enabled ?? true}
    )
    RETURNING *
  `
  return membership
}

/**
 * Update a membership. Only updates provided fields.
 * @param {string} membershipId
 * @param {Object} data
 * @returns {Promise<Object|undefined>}
 */
export async function updateMembership(membershipId, data) {
  const fields = {}
  const allowed = [
    'role', 'permissions',
    'address', 'city', 'postcode',
    'emergency_name', 'emergency_number', 'emergency_email', 'emergency_address',
    'house_access', 'house_access_note',
    'notes_searchable', 'notes_non_searchable',
    'can_book', 'default_staff_id', 'color', 'group_id',
    'custom_payment_method', 'custom_recurring_payment_method',
    'enabled', 'guest_permission_level',
  ]
  for (const key of allowed) {
    if (data[key] !== undefined) {
      fields[key] = data[key]
    }
  }
  if (Object.keys(fields).length === 0) return findMembershipById(membershipId)

  const [updated] = await sql`
    UPDATE auth.company_memberships
    SET ${sql(fields)}, updated_at = NOW()
    WHERE id = ${membershipId} AND deleted = FALSE
    RETURNING *
  `
  return updated
}

/**
 * Soft-delete a membership.
 * @param {string} membershipId
 * @returns {Promise<Object|undefined>}
 */
export async function softDeleteMembership(membershipId) {
  const [deleted] = await sql`
    UPDATE auth.company_memberships
    SET deleted = TRUE, enabled = FALSE, updated_at = NOW()
    WHERE id = ${membershipId} AND deleted = FALSE
    RETURNING id
  `
  return deleted
}

/**
 * Reactivate a previously soft-deleted membership.
 * @param {string} membershipId
 * @param {Object} data — fields to update on reactivation
 * @returns {Promise<Object|undefined>}
 */
export async function reactivateMembership(membershipId, data) {
  const fields = { deleted: false, enabled: true }
  const allowed = [
    'role', 'address', 'city', 'postcode',
    'emergency_name', 'emergency_number', 'emergency_email', 'emergency_address',
    'house_access', 'house_access_note',
    'notes_searchable', 'notes_non_searchable',
    'can_book', 'default_staff_id', 'color', 'group_id',
  ]
  for (const key of allowed) {
    if (data[key] !== undefined) {
      fields[key] = data[key]
    }
  }

  const [updated] = await sql`
    UPDATE auth.company_memberships
    SET ${sql(fields)}, updated_at = NOW()
    WHERE id = ${membershipId}
    RETURNING *
  `
  return updated
}

// ─── Guest Delegation ────────────────────────────────────────────────────────

/**
 * Find all guest memberships granted by a specific user in a company.
 * @param {string} grantedByUserId
 * @param {string} companyId
 * @returns {Promise<Object[]>}
 */
export async function findGuestsByGrantor(grantedByUserId, companyId) {
  return sql`
    SELECT m.*, u.name AS user_name, u.phone AS user_phone, u.email AS user_email, u.photo AS user_photo
    FROM auth.company_memberships m
    JOIN auth.users u ON u.id = m.user_id
    WHERE m.granted_by_user_id = ${grantedByUserId}
      AND m.company_id = ${companyId}
      AND m.role = 'guest'
      AND m.deleted = FALSE
    ORDER BY m.created_at DESC
  `
}

/**
 * Find all guest memberships in a company (admin view).
 * @param {string} companyId
 * @returns {Promise<Object[]>}
 */
export async function findAllGuestsInCompany(companyId) {
  return sql`
    SELECT m.*, u.name AS user_name, u.phone AS user_phone, u.email AS user_email, u.photo AS user_photo,
           grantor.name AS grantor_name
    FROM auth.company_memberships m
    JOIN auth.users u ON u.id = m.user_id
    LEFT JOIN auth.users grantor ON grantor.id = m.granted_by_user_id
    WHERE m.company_id = ${companyId}
      AND m.role = 'guest'
      AND m.deleted = FALSE
    ORDER BY m.created_at DESC
  `
}

/**
 * Find all memberships for a user across companies.
 * @param {string} userId
 * @returns {Promise<Object[]>}
 */
export async function findAllMembershipsByUser(userId) {
  return sql`
    SELECT m.*, c.name AS company_name
    FROM auth.company_memberships m
    JOIN app.companies c ON c.id = m.company_id
    WHERE m.user_id = ${userId} AND m.deleted = FALSE
    ORDER BY m.created_at ASC
  `
}

// ─── Listing ─────────────────────────────────────────────────────────────────

/**
 * List memberships for a company by role with pagination.
 * @param {string} companyId
 * @param {string} role
 * @param {Object} [opts]
 * @param {number} [opts.limit=50]
 * @param {number} [opts.offset=0]
 * @param {string} [opts.groupId]
 * @param {string} [opts.search]
 * @returns {Promise<{ rows: Object[], total: number }>}
 */
export async function listMembershipsByRole(companyId, role, opts = {}) {
  const { limit = 50, offset = 0, groupId, search } = opts

  const conditions = [
    sql`m.company_id = ${companyId}`,
    sql`m.role = ${role}`,
    sql`m.deleted = FALSE`,
  ]

  if (groupId) {
    conditions.push(sql`m.group_id = ${groupId}`)
  }

  if (search) {
    conditions.push(sql`(
      u.name ILIKE ${'%' + search + '%'}
      OR u.phone ILIKE ${'%' + search + '%'}
      OR u.email ILIKE ${'%' + search + '%'}
    )`)
  }

  const where = sql`${conditions.reduce((a, b) => sql`${a} AND ${b}`)}` 

  const [{ count }] = await sql`
    SELECT COUNT(*)::int AS count
    FROM auth.company_memberships m
    JOIN auth.users u ON u.id = m.user_id
    WHERE ${where}
  `

  const rows = await sql`
    SELECT m.id, m.user_id, m.company_id, m.role, m.permissions,
           m.address, m.city, m.postcode,
           m.emergency_name, m.emergency_number, m.emergency_email,
           m.can_book, m.default_staff_id, m.color, m.group_id,
           m.enabled, m.created_at, m.updated_at,
           u.name AS user_name, u.phone AS user_phone, u.email AS user_email, u.photo AS user_photo
    FROM auth.company_memberships m
    JOIN auth.users u ON u.id = m.user_id
    WHERE ${where}
    ORDER BY u.name ASC
    LIMIT ${limit} OFFSET ${offset}
  `

  return { rows, total: count }
}
