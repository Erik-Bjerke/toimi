import { sql } from '../index.js'

// ─── User lookups ────────────────────────────────────────────────────────────

/**
 * Find a user by ID (excludes password_hash).
 * @param {string} userId
 * @returns {Promise<Object|undefined>}
 */
export async function findUserById(userId) {
  const [user] = await sql`
    SELECT id, name, phone, email, photo,
           pending_email, pending_email_expiry,
           delete_request_date, fcm_token, is_super_admin,
           created_at, updated_at
    FROM auth.users
    WHERE id = ${userId}
    LIMIT 1
  `
  return user
}

// ─── Profile updates ─────────────────────────────────────────────────────────

/**
 * Update user profile fields. Only allowed fields are updated.
 * @param {string} userId
 * @param {Object} data
 * @returns {Promise<Object|undefined>}
 */
export async function updateUserProfile(userId, data) {
  const fields = {}
  const allowed = ['name', 'phone', 'email']
  for (const key of allowed) {
    if (data[key] !== undefined) {
      fields[key] = data[key]
    }
  }
  if (Object.keys(fields).length === 0) return findUserById(userId)

  const [updated] = await sql`
    UPDATE auth.users
    SET ${sql(fields)}, updated_at = NOW()
    WHERE id = ${userId}
    RETURNING id, name, phone, email, photo, pending_email, pending_email_expiry,
              delete_request_date, fcm_token, is_super_admin, created_at, updated_at
  `
  return updated
}


// ─── Photo operations ────────────────────────────────────────────────────────

/**
 * Update user photo URL.
 * @param {string} userId
 * @param {string} photo
 * @returns {Promise<Object|undefined>}
 */
export async function updateUserPhoto(userId, photo) {
  const [updated] = await sql`
    UPDATE auth.users
    SET photo = ${photo}, updated_at = NOW()
    WHERE id = ${userId}
    RETURNING id, name, phone, email, photo, created_at, updated_at
  `
  return updated
}

/**
 * Remove user photo (set to null).
 * @param {string} userId
 * @returns {Promise<Object|undefined>}
 */
export async function removeUserPhoto(userId) {
  const [updated] = await sql`
    UPDATE auth.users
    SET photo = NULL, updated_at = NOW()
    WHERE id = ${userId}
    RETURNING id, name, phone, email, photo, created_at, updated_at
  `
  return updated
}

// ─── Email change ────────────────────────────────────────────────────────────

/**
 * Set pending email change with verification token.
 * @param {string} userId
 * @param {string} email
 * @param {string} token
 * @param {number} expiryMinutes
 * @returns {Promise<Object|undefined>}
 */
export async function setPendingEmail(userId, email, token, expiryMinutes = 30) {
  const [updated] = await sql`
    UPDATE auth.users
    SET pending_email = ${email},
        pending_email_token = ${token},
        pending_email_expiry = NOW() + ${expiryMinutes + ' minutes'}::interval,
        updated_at = NOW()
    WHERE id = ${userId}
    RETURNING id, pending_email, pending_email_expiry
  `
  return updated
}

/**
 * Verify pending email token and move pending_email to email.
 * Returns the updated user if token is valid and not expired, undefined otherwise.
 * @param {string} userId
 * @param {string} token
 * @returns {Promise<Object|undefined>}
 */
export async function verifyPendingEmail(userId, token) {
  const [updated] = await sql`
    UPDATE auth.users
    SET email = pending_email,
        pending_email = NULL,
        pending_email_token = NULL,
        pending_email_expiry = NULL,
        updated_at = NOW()
    WHERE id = ${userId}
      AND pending_email_token = ${token}
      AND pending_email_expiry > NOW()
    RETURNING id, name, phone, email, photo, created_at, updated_at
  `
  return updated
}

// ─── Account deletion ────────────────────────────────────────────────────────

/**
 * Set delete_request_date to NOW().
 * @param {string} userId
 * @returns {Promise<Object|undefined>}
 */
export async function requestAccountDeletion(userId) {
  const [updated] = await sql`
    UPDATE auth.users
    SET delete_request_date = NOW(), updated_at = NOW()
    WHERE id = ${userId}
    RETURNING id, delete_request_date
  `
  return updated
}

/**
 * Clear delete_request_date (cancel deletion).
 * @param {string} userId
 * @returns {Promise<Object|undefined>}
 */
export async function cancelAccountDeletion(userId) {
  const [updated] = await sql`
    UPDATE auth.users
    SET delete_request_date = NULL, updated_at = NOW()
    WHERE id = ${userId}
    RETURNING id, delete_request_date
  `
  return updated
}


// ─── Client listing with pagination ──────────────────────────────────────────

/**
 * List clients for a company with pagination, optional group filter and search.
 * Joins users with memberships to return combined client data.
 * @param {string} companyId
 * @param {Object} [opts]
 * @param {number} [opts.limit=50]
 * @param {number} [opts.offset=0]
 * @param {string} [opts.groupId]
 * @param {string} [opts.search]
 * @returns {Promise<{ rows: Object[], total: number }>}
 */
export async function listClients(companyId, opts = {}) {
  const { limit = 50, offset = 0, groupId, search } = opts

  const conditions = [
    sql`m.company_id = ${companyId}`,
    sql`m.role = 'client'`,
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

  const where = conditions.reduce((a, b) => sql`${a} AND ${b}`)

  const [{ count }] = await sql`
    SELECT COUNT(*)::int AS count
    FROM auth.company_memberships m
    JOIN auth.users u ON u.id = m.user_id
    WHERE ${where}
  `

  const rows = await sql`
    SELECT u.id AS user_id, u.name AS user_name, u.phone AS user_phone,
           u.email AS user_email, u.photo AS user_photo,
           m.id AS membership_id, m.id AS id, m.address, m.city, m.postcode,
           m.emergency_name, m.emergency_number, m.emergency_email,
           m.can_book, m.default_staff_id, m.color, m.group_id,
           m.enabled, m.notes_searchable, m.notes_non_searchable,
           m.created_at AS membership_created_at, m.updated_at AS membership_updated_at,
           g.name AS group_name
    FROM auth.company_memberships m
    JOIN auth.users u ON u.id = m.user_id
    LEFT JOIN app.clients_groups g ON g.id = m.group_id
    WHERE ${where}
    ORDER BY u.name ASC
    LIMIT ${limit} OFFSET ${offset}
  `

  return { rows, total: count }
}

// ─── Client creation ─────────────────────────────────────────────────────────

/**
 * Create a new user record. Returns existing user if phone already exists.
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function createUser(data) {
  const [existing] = await sql`
    SELECT id, name, phone, email, photo, is_super_admin, created_at, updated_at
    FROM auth.users
    WHERE phone = ${data.phone}
    LIMIT 1
  `
  if (existing) return existing

  const [user] = await sql`
    INSERT INTO auth.users (name, phone, email)
    VALUES (${data.name}, ${data.phone}, ${data.email || null})
    RETURNING id, name, phone, email, photo, is_super_admin, created_at, updated_at
  `
  return user
}

/**
 * Bulk create users. Skips users whose phone already exists (returns existing).
 * @param {Object[]} users
 * @returns {Promise<Object[]>}
 */
export async function bulkCreateUsers(users) {
  const results = []
  for (const u of users) {
    const user = await createUser(u)
    results.push(user)
  }
  return results
}

// ─── Client update ───────────────────────────────────────────────────────────

/**
 * Update user core fields (name, phone, email).
 * @param {string} userId
 * @param {Object} data
 * @returns {Promise<Object|undefined>}
 */
export async function updateUserCore(userId, data) {
  const fields = {}
  const allowed = ['name', 'phone', 'email']
  for (const key of allowed) {
    if (data[key] !== undefined) {
      fields[key] = data[key]
    }
  }
  if (Object.keys(fields).length === 0) return findUserById(userId)

  const [updated] = await sql`
    UPDATE auth.users
    SET ${sql(fields)}, updated_at = NOW()
    WHERE id = ${userId}
    RETURNING id, name, phone, email, photo, is_super_admin, created_at, updated_at
  `
  return updated
}

// ─── Search (fuzzy pg_trgm + full-text tsvector) ─────────────────────────────

/**
 * Multi-field fuzzy search for clients within a company.
 * Uses pg_trgm similarity for fuzzy matching and tsvector for full-text search.
 * Searches across: name, phone, email, postcode, address, and resource names.
 * @param {string} companyId
 * @param {string} query
 * @param {Object} [opts]
 * @param {number} [opts.limit=20]
 * @returns {Promise<Object[]>}
 */
export async function searchClients(companyId, query, opts = {}) {
  const { limit = 20 } = opts
  const tsQuery = query.split(/\s+/).filter(Boolean).map((w) => w + ':*').join(' & ')

  return sql`
    SELECT DISTINCT ON (u.id)
      u.id AS user_id, u.name AS user_name, u.phone AS user_phone,
      u.email AS user_email, u.photo AS user_photo,
      m.id AS membership_id, m.id AS id, m.address, m.city, m.postcode,
      m.can_book, m.default_staff_id, m.group_id, m.enabled,
      GREATEST(
        similarity(u.name, ${query}),
        similarity(COALESCE(u.phone, ''), ${query}),
        similarity(COALESCE(u.email, ''), ${query}),
        similarity(COALESCE(m.address, ''), ${query}),
        similarity(COALESCE(m.postcode, ''), ${query})
      ) AS trgm_score,
      CASE WHEN m.search_vector @@ to_tsquery('english', ${tsQuery})
        THEN ts_rank(m.search_vector, to_tsquery('english', ${tsQuery}))
        ELSE 0
      END AS ts_score
    FROM auth.company_memberships m
    JOIN auth.users u ON u.id = m.user_id
    LEFT JOIN app.resources r ON r.owner_id = u.id AND r.company_id = ${companyId} AND r.deleted = FALSE
    WHERE m.company_id = ${companyId}
      AND m.role = 'client'
      AND m.deleted = FALSE
      AND (
        similarity(u.name, ${query}) > 0.1
        OR similarity(COALESCE(u.phone, ''), ${query}) > 0.1
        OR similarity(COALESCE(u.email, ''), ${query}) > 0.1
        OR similarity(COALESCE(m.address, ''), ${query}) > 0.1
        OR similarity(COALESCE(m.postcode, ''), ${query}) > 0.1
        OR similarity(COALESCE(r.name, ''), ${query}) > 0.1
        OR m.search_vector @@ to_tsquery('english', ${tsQuery})
      )
    ORDER BY u.id, GREATEST(
      similarity(u.name, ${query}),
      similarity(COALESCE(u.phone, ''), ${query}),
      similarity(COALESCE(u.email, ''), ${query}),
      similarity(COALESCE(m.address, ''), ${query}),
      similarity(COALESCE(m.postcode, ''), ${query})
    ) DESC
    LIMIT ${limit}
  `
}

// ─── Booking enable/disable ──────────────────────────────────────────────────

/**
 * Enable or disable a client's ability to book.
 * @param {string} membershipId
 * @param {boolean} canBook
 * @returns {Promise<Object|undefined>}
 */
export async function setClientCanBook(membershipId, canBook) {
  const [updated] = await sql`
    UPDATE auth.company_memberships
    SET can_book = ${canBook}, updated_at = NOW()
    WHERE id = ${membershipId} AND deleted = FALSE
    RETURNING id, can_book
  `
  return updated
}

// ─── Default staff assignment ────────────────────────────────────────────────

/**
 * Assign a default staff member to a client.
 * @param {string} membershipId
 * @param {string|null} staffId
 * @returns {Promise<Object|undefined>}
 */
export async function setDefaultStaff(membershipId, staffId) {
  const [updated] = await sql`
    UPDATE auth.company_memberships
    SET default_staff_id = ${staffId}, updated_at = NOW()
    WHERE id = ${membershipId} AND deleted = FALSE
    RETURNING id, default_staff_id
  `
  return updated
}

// ─── Invitation tracking ─────────────────────────────────────────────────────

/**
 * Find a user by phone (for invitation dedup).
 * @param {string} phone
 * @returns {Promise<Object|undefined>}
 */
export async function findUserByPhone(phone) {
  const [user] = await sql`
    SELECT id, name, phone, email, photo, is_super_admin, created_at, updated_at
    FROM auth.users
    WHERE phone = ${phone}
    LIMIT 1
  `
  return user
}

/**
 * Find a user by email (for invitation dedup).
 * @param {string} email
 * @returns {Promise<Object|undefined>}
 */
export async function findUserByEmail(email) {
  const [user] = await sql`
    SELECT id, name, phone, email, photo, is_super_admin, created_at, updated_at
    FROM auth.users
    WHERE email = ${email}
    LIMIT 1
  `
  return user
}

// ─── Export queries ──────────────────────────────────────────────────────────

/**
 * Get all clients for a company for export.
 * @param {string} companyId
 * @returns {Promise<Object[]>}
 */
export async function findClientsForExport(companyId) {
  return sql`
    SELECT u.name, u.phone, u.email,
           m.address, m.city, m.postcode,
           m.emergency_name, m.emergency_number, m.emergency_email,
           m.notes_searchable, m.can_book, m.default_staff_id,
           m.created_at
    FROM auth.company_memberships m
    JOIN auth.users u ON u.id = m.user_id
    WHERE m.company_id = ${companyId}
      AND m.role = 'client'
      AND m.deleted = FALSE
    ORDER BY u.name ASC
  `
}
