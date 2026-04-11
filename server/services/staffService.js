import * as staffQueries from '../db/queries/staff.js'
import * as userQueries from '../db/queries/users.js'
import * as membershipQueries from '../db/queries/memberships.js'

// ─── Staff CRUD ──────────────────────────────────────────────────────────────

/**
 * List staff members for a company with pagination.
 * @param {string} companyId
 * @param {Object} [opts]
 * @param {number} [opts.limit]
 * @param {number} [opts.offset]
 * @param {string} [opts.search]
 * @returns {Promise<{ staff: Object[], total: number }>}
 */
export async function listStaff(companyId, opts = {}) {
  const { rows, total } = await staffQueries.listStaff(companyId, opts)
  return { staff: rows, total }
}

/**
 * Get a single staff member by membership ID within a company.
 * @param {string} membershipId
 * @param {string} companyId
 * @returns {Promise<Object>}
 */
export async function getStaff(membershipId, companyId) {
  const staff = await staffQueries.findStaffById(membershipId)
  if (!staff || staff.company_id !== companyId || staff.deleted || staff.role !== 'staff') {
    throw createError({ statusCode: 404, message: 'Staff member not found' })
  }
  return staff
}

/**
 * Create a staff member — creates user record if needed, then creates membership with role='staff'.
 * If user already has a deleted membership in this company, reactivate it.
 * @param {Object} data
 * @param {string} data.companyId
 * @param {string} data.name
 * @param {string} data.phone
 * @param {string} [data.email]
 * @param {string[]} [data.permissions]
 * @param {string} [data.address]
 * @param {string} [data.city]
 * @param {string} [data.postcode]
 * @returns {Promise<Object>}
 */
export async function createStaff(data) {
  // Create or find user
  const user = await userQueries.createUser({
    name: data.name,
    phone: data.phone,
    email: data.email,
  })

  // Check for existing membership (possibly deleted)
  const existing = await membershipQueries.findMembershipByUserAndCompany(user.id, data.companyId)

  if (existing && !existing.deleted) {
    throw createError({ statusCode: 409, message: 'User already has a membership in this company' })
  }

  const membershipData = {
    user_id: user.id,
    company_id: data.companyId,
    role: 'staff',
    permissions: data.permissions || [],
    address: data.address,
    city: data.city,
    postcode: data.postcode,
  }

  let membership
  if (existing && existing.deleted) {
    membership = await membershipQueries.reactivateMembership(existing.id, membershipData)
  } else {
    membership = await membershipQueries.createMembership(membershipData)
  }

  return {
    ...membership,
    user_name: user.name,
    user_phone: user.phone,
    user_email: user.email,
    user_photo: user.photo,
  }
}

/**
 * Update a staff member — updates both user core fields and membership fields.
 * @param {string} membershipId
 * @param {string} companyId
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function updateStaff(membershipId, companyId, data) {
  const staff = await staffQueries.findStaffById(membershipId)
  if (!staff || staff.company_id !== companyId || staff.deleted || staff.role !== 'staff') {
    throw createError({ statusCode: 404, message: 'Staff member not found' })
  }

  // Update user core fields
  const userFields = {}
  if (data.name !== undefined) userFields.name = data.name
  if (data.phone !== undefined) userFields.phone = data.phone
  if (data.email !== undefined) userFields.email = data.email

  if (Object.keys(userFields).length > 0) {
    await userQueries.updateUserCore(staff.user_id, userFields)
  }

  // Update membership fields
  const membershipFields = {}
  if (data.permissions !== undefined) membershipFields.permissions = data.permissions
  if (data.address !== undefined) membershipFields.address = data.address
  if (data.city !== undefined) membershipFields.city = data.city
  if (data.postcode !== undefined) membershipFields.postcode = data.postcode

  if (Object.keys(membershipFields).length > 0) {
    await membershipQueries.updateMembership(membershipId, membershipFields)
  }

  // Return updated staff
  return staffQueries.findStaffById(membershipId)
}

/**
 * Soft-delete a staff membership.
 * @param {string} membershipId
 * @param {string} companyId
 * @returns {Promise<void>}
 */
export async function deleteStaff(membershipId, companyId) {
  const staff = await staffQueries.findStaffById(membershipId)
  if (!staff || staff.company_id !== companyId || staff.deleted || staff.role !== 'staff') {
    throw createError({ statusCode: 404, message: 'Staff member not found' })
  }

  const deleted = await membershipQueries.softDeleteMembership(membershipId)
  if (!deleted) {
    throw createError({ statusCode: 404, message: 'Staff member not found' })
  }
}

/**
 * Assign permissions array to a staff member.
 * @param {string} membershipId
 * @param {string} companyId
 * @param {string[]} permissions
 * @returns {Promise<Object>}
 */
export async function assignPermissions(membershipId, companyId, permissions) {
  const staff = await staffQueries.findStaffById(membershipId)
  if (!staff || staff.company_id !== companyId || staff.deleted || staff.role !== 'staff') {
    throw createError({ statusCode: 404, message: 'Staff member not found' })
  }

  const updated = await staffQueries.updateStaffPermissions(membershipId, permissions)
  if (!updated) {
    throw createError({ statusCode: 404, message: 'Staff member not found' })
  }

  return staffQueries.findStaffById(membershipId)
}
