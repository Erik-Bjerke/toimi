import { sql } from '../db/index.js'
import * as companyQueries from '../db/queries/companies.js'
import * as userQueries from '../db/queries/users.js'
import * as membershipQueries from '../db/queries/memberships.js'
import * as subscriptionQueries from '../db/queries/subscriptions.js'
import * as instanceConfigQueries from '../db/queries/instanceConfig.js'
import * as auditQueries from '../db/queries/audit.js'

// ─── Instance Statistics ─────────────────────────────────────────────────────

/**
 * Get instance-wide statistics.
 * @returns {Promise<Object>}
 */
export async function getInstanceStats() {
  const [stats] = await sql`
    SELECT
      (SELECT COUNT(*)::int FROM app.companies) AS total_companies,
      (SELECT COUNT(*)::int FROM auth.users) AS total_users,
      (SELECT COUNT(*)::int FROM app.subscriptions WHERE status = 'active') AS active_subscriptions,
      (SELECT COUNT(*)::int FROM app.bookings) AS total_bookings,
      (SELECT COUNT(*)::int FROM app.bookings WHERE created_at >= NOW() - INTERVAL '30 days') AS bookings_last_30_days,
      (SELECT COUNT(*)::int FROM app.service_sessions WHERE status = 'confirmed' AND date >= CURRENT_DATE) AS upcoming_sessions,
      (SELECT COALESCE(SUM(plan_amount), 0)::numeric FROM app.subscriptions WHERE status = 'active') AS monthly_revenue
  `
  return {
    totalCompanies: stats.total_companies,
    totalUsers: stats.total_users,
    activeSubscriptions: stats.active_subscriptions,
    totalBookings: stats.total_bookings,
    bookingsLast30Days: stats.bookings_last_30_days,
    upcomingSessions: stats.upcoming_sessions,
    monthlyRevenue: stats.monthly_revenue,
    systemHealth: 'ok',
  }
}

// ─── Company Management ──────────────────────────────────────────────────────

/**
 * List all companies with pagination and optional search.
 * @param {Object} [opts]
 * @param {number} [opts.limit=50]
 * @param {number} [opts.offset=0]
 * @param {string} [opts.search]
 * @returns {Promise<{ rows: Object[], total: number }>}
 */
export async function listAllCompanies(opts = {}) {
  const { limit = 50, offset = 0, search } = opts

  const conditions = [sql`1 = 1`]
  if (search) {
    conditions.push(sql`(
      c.name ILIKE ${'%' + search + '%'}
      OR c.city ILIKE ${'%' + search + '%'}
      OR c.business_type ILIKE ${'%' + search + '%'}
    )`)
  }

  const where = conditions.reduce((a, b) => sql`${a} AND ${b}`)

  const [{ count }] = await sql`
    SELECT COUNT(*)::int AS count
    FROM app.companies c
    WHERE ${where}
  `

  const rows = await sql`
    SELECT c.id, c.name, c.address, c.city, c.postcode, c.business_type,
           c.enabled, c.created_at, c.updated_at,
           (SELECT COUNT(*)::int FROM auth.company_memberships m WHERE m.company_id = c.id AND m.deleted = FALSE) AS member_count,
           (SELECT s.status FROM app.subscriptions s WHERE s.company_id = c.id ORDER BY s.created_at DESC LIMIT 1) AS subscription_status
    FROM app.companies c
    WHERE ${where}
    ORDER BY c.created_at DESC
    LIMIT ${limit} OFFSET ${offset}
  `

  return { rows, total: count }
}


/**
 * Get detailed company info for super admin view.
 * @param {string} companyId
 * @returns {Promise<Object>}
 */
export async function getCompanyDetails(companyId) {
  const company = await companyQueries.findCompanyById(companyId)
  if (!company) {
    throw createError({ statusCode: 404, message: 'Company not found' })
  }

  const [contacts, subscription, memberCounts] = await Promise.all([
    companyQueries.findCompanyContacts(companyId),
    subscriptionQueries.findSubscriptionByCompany(companyId),
    sql`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE role = 'admin')::int AS admins,
        COUNT(*) FILTER (WHERE role = 'staff')::int AS staff,
        COUNT(*) FILTER (WHERE role = 'client')::int AS clients
      FROM auth.company_memberships
      WHERE company_id = ${companyId} AND deleted = FALSE
    `.then((r) => r[0]),
  ])

  return {
    ...company,
    contacts: contacts || null,
    subscription: subscription || null,
    memberCounts,
  }
}

/**
 * Update a company (super admin — broader field access).
 * @param {string} companyId
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function updateCompany(companyId, data) {
  const company = await companyQueries.findCompanyById(companyId)
  if (!company) {
    throw createError({ statusCode: 404, message: 'Company not found' })
  }
  return companyQueries.updateCompany(companyId, data)
}

/**
 * Suspend a company (set enabled = false).
 * @param {string} companyId
 * @returns {Promise<Object>}
 */
export async function suspendCompany(companyId) {
  const company = await companyQueries.findCompanyById(companyId)
  if (!company) {
    throw createError({ statusCode: 404, message: 'Company not found' })
  }
  return companyQueries.updateCompany(companyId, { enabled: false })
}

/**
 * Reactivate a company (set enabled = true).
 * @param {string} companyId
 * @returns {Promise<Object>}
 */
export async function reactivateCompany(companyId) {
  const company = await companyQueries.findCompanyById(companyId)
  if (!company) {
    throw createError({ statusCode: 404, message: 'Company not found' })
  }
  return companyQueries.updateCompany(companyId, { enabled: true })
}

// ─── User Management ─────────────────────────────────────────────────────────

/**
 * List all users across all companies with pagination and search.
 * @param {Object} [opts]
 * @param {number} [opts.limit=50]
 * @param {number} [opts.offset=0]
 * @param {string} [opts.search]
 * @returns {Promise<{ rows: Object[], total: number }>}
 */
export async function listAllUsers(opts = {}) {
  const { limit = 50, offset = 0, search } = opts

  const conditions = [sql`1 = 1`]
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
    FROM auth.users u
    WHERE ${where}
  `

  const rows = await sql`
    SELECT u.id, u.name, u.phone, u.email, u.photo, u.is_super_admin,
           u.created_at, u.updated_at,
           (SELECT COUNT(*)::int FROM auth.company_memberships m WHERE m.user_id = u.id AND m.deleted = FALSE) AS membership_count
    FROM auth.users u
    WHERE ${where}
    ORDER BY u.created_at DESC
    LIMIT ${limit} OFFSET ${offset}
  `

  return { rows, total: count }
}

/**
 * Get user details with all memberships.
 * @param {string} userId
 * @returns {Promise<Object>}
 */
export async function getUserDetails(userId) {
  const user = await userQueries.findUserById(userId)
  if (!user) {
    throw createError({ statusCode: 404, message: 'User not found' })
  }

  const memberships = await sql`
    SELECT m.id, m.company_id, m.role, m.permissions, m.enabled, m.deleted,
           m.created_at, m.updated_at,
           c.name AS company_name
    FROM auth.company_memberships m
    JOIN app.companies c ON c.id = m.company_id
    WHERE m.user_id = ${userId}
    ORDER BY m.created_at DESC
  `

  return { ...user, memberships }
}

/**
 * Update a user (super admin — broader field access).
 * @param {string} userId
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function updateUser(userId, data) {
  const user = await userQueries.findUserById(userId)
  if (!user) {
    throw createError({ statusCode: 404, message: 'User not found' })
  }

  const fields = {}
  const allowed = ['name', 'phone', 'email', 'is_super_admin']
  for (const key of allowed) {
    if (data[key] !== undefined) {
      fields[key] = data[key]
    }
  }
  if (Object.keys(fields).length === 0) return user

  const [updated] = await sql`
    UPDATE auth.users
    SET ${sql(fields)}, updated_at = NOW()
    WHERE id = ${userId}
    RETURNING id, name, phone, email, photo, is_super_admin, created_at, updated_at
  `
  return updated
}

// ─── Subscription Management ─────────────────────────────────────────────────

/**
 * List all subscriptions with pagination.
 * @param {Object} [opts]
 * @param {number} [opts.limit=50]
 * @param {number} [opts.offset=0]
 * @param {string} [opts.status]
 * @returns {Promise<{ rows: Object[], total: number }>}
 */
export async function listAllSubscriptions(opts = {}) {
  const { limit = 50, offset = 0, status } = opts

  const conditions = [sql`1 = 1`]
  if (status) {
    conditions.push(sql`s.status = ${status}`)
  }

  const where = conditions.reduce((a, b) => sql`${a} AND ${b}`)

  const [{ count }] = await sql`
    SELECT COUNT(*)::int AS count
    FROM app.subscriptions s
    WHERE ${where}
  `

  const rows = await sql`
    SELECT s.*, c.name AS company_name
    FROM app.subscriptions s
    JOIN app.companies c ON c.id = s.company_id
    WHERE ${where}
    ORDER BY s.created_at DESC
    LIMIT ${limit} OFFSET ${offset}
  `

  return { rows, total: count }
}

/**
 * Update a subscription status (super admin override).
 * @param {string} subscriptionId
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function updateSubscription(subscriptionId, data) {
  const [existing] = await sql`
    SELECT * FROM app.subscriptions WHERE id = ${subscriptionId}
  `
  if (!existing) {
    throw createError({ statusCode: 404, message: 'Subscription not found' })
  }

  const fields = {}
  const allowed = ['status', 'plan_name', 'plan_amount', 'max_staff',
    'current_period_start', 'current_period_end', 'trial_end']
  for (const key of allowed) {
    if (data[key] !== undefined) {
      fields[key] = data[key]
    }
  }
  if (Object.keys(fields).length === 0) return existing

  const [updated] = await sql`
    UPDATE app.subscriptions
    SET ${sql(fields)}, updated_at = NOW()
    WHERE id = ${subscriptionId}
    RETURNING *
  `
  return updated
}

// ─── Data Maintenance ────────────────────────────────────────────────────────

/**
 * Run orphan record cleanup.
 * Finds and removes records that reference non-existent parent records.
 * @returns {Promise<Object>}
 */
export async function cleanupOrphanRecords() {
  const results = {}

  // Orphan memberships (user deleted)
  const orphanMemberships = await sql`
    DELETE FROM auth.company_memberships m
    WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = m.user_id)
    RETURNING id
  `
  results.orphanMemberships = orphanMemberships.length

  // Orphan resources (owner deleted)
  const orphanResources = await sql`
    DELETE FROM app.resources r
    WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = r.owner_id)
    RETURNING id
  `
  results.orphanResources = orphanResources.length

  // Orphan subscriptions (company deleted)
  const orphanSubscriptions = await sql`
    DELETE FROM app.subscriptions s
    WHERE NOT EXISTS (SELECT 1 FROM app.companies c WHERE c.id = s.company_id)
    RETURNING id
  `
  results.orphanSubscriptions = orphanSubscriptions.length

  return results
}

/**
 * Run database integrity checks.
 * @returns {Promise<Object>}
 */
export async function runIntegrityChecks() {
  const checks = {}

  // Users without any membership
  const [usersWithoutMembership] = await sql`
    SELECT COUNT(*)::int AS count
    FROM auth.users u
    WHERE NOT EXISTS (
      SELECT 1 FROM auth.company_memberships m WHERE m.user_id = u.id AND m.deleted = FALSE
    )
    AND u.is_super_admin = FALSE
  `
  checks.usersWithoutMembership = usersWithoutMembership.count

  // Companies without any admin
  const [companiesWithoutAdmin] = await sql`
    SELECT COUNT(*)::int AS count
    FROM app.companies c
    WHERE NOT EXISTS (
      SELECT 1 FROM auth.company_memberships m
      WHERE m.company_id = c.id AND m.role = 'admin' AND m.deleted = FALSE
    )
  `
  checks.companiesWithoutAdmin = companiesWithoutAdmin.count

  // Active subscriptions for disabled companies
  const [mismatchedSubscriptions] = await sql`
    SELECT COUNT(*)::int AS count
    FROM app.subscriptions s
    JOIN app.companies c ON c.id = s.company_id
    WHERE s.status = 'active' AND c.enabled = FALSE
  `
  checks.mismatchedSubscriptions = mismatchedSubscriptions.count

  return checks
}

// ─── Audit Logging ───────────────────────────────────────────────────────────

/**
 * Log a super admin action.
 * @param {Object} params
 * @param {string} params.actorId
 * @param {string} params.action
 * @param {string} params.targetType
 * @param {string} [params.targetId]
 * @param {Object} [params.details]
 * @param {string} [params.ipAddress]
 * @returns {Promise<Object>}
 */
export async function logAction(params) {
  return auditQueries.insertAuditEntry({
    actor_id: params.actorId,
    actor_role: 'super_admin',
    action: params.action,
    target_type: params.targetType,
    target_id: params.targetId,
    details: params.details,
    ip_address: params.ipAddress,
  })
}
