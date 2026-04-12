import { isValidPhone } from '~~/shared/user.js'
import * as userQueries from '~~/server/db/queries/users.js'
import * as membershipQueries from '~~/server/db/queries/memberships.js'

/**
 * Grant guest access to another user for a client's data.
 * POST /api/user/:id/guest
 *
 * The `id` param is the client's membership ID.
 * Body: { phone, name, permissionLevel: 'read_only' | 'full' }
 *
 * Only the client themselves (or admin) can grant guest access.
 * Creates user record if needed (via phone lookup).
 * Creates membership with role='guest' in the same company.
 *
 * Validates: Requirements 5.9, 5.10
 */
export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  const clientMembershipId = getRouterParam(event, 'id')

  // Look up the client membership to verify ownership
  const clientMembership = await membershipQueries.findMembershipById(clientMembershipId)
  if (!clientMembership || clientMembership.deleted) {
    throw createError({ statusCode: 404, message: 'Client membership not found' })
  }
  if (clientMembership.company_id !== auth.membership.company_id) {
    throw createError({ statusCode: 403, message: 'Membership belongs to a different company' })
  }
  if (clientMembership.role !== 'client') {
    throw createError({ statusCode: 400, message: 'Guest access can only be granted by a client membership' })
  }

  // Only the client themselves or admin can grant guest access
  const isOwner = clientMembership.user_id === auth.user.id
  const isAdmin = auth.membership.role === 'admin' || auth.user.is_super_admin
  if (!isOwner && !isAdmin) {
    throw createError({ statusCode: 403, message: 'Only the client or admin can grant guest access' })
  }

  const body = await readBody(event)

  // Validate body
  if (!body.phone || typeof body.phone !== 'string') {
    throw createError({ statusCode: 400, message: 'phone is required' })
  }
  if (!isValidPhone(body.phone)) {
    throw createError({ statusCode: 400, message: 'phone format is invalid' })
  }
  if (!body.name || typeof body.name !== 'string') {
    throw createError({ statusCode: 400, message: 'name is required' })
  }

  const permissionLevel = body.permissionLevel || 'read_only'
  if (!['read_only', 'full'].includes(permissionLevel)) {
    throw createError({ statusCode: 400, message: 'permissionLevel must be read_only or full' })
  }

  // Find or create the guest user by phone
  const guestUser = await userQueries.createUser({
    name: body.name,
    phone: body.phone,
  })

  // Check if this user already has an active guest membership granted by this client
  const existingMembership = await membershipQueries.findMembershipByUserAndCompany(
    guestUser.id,
    auth.membership.company_id,
  )

  if (existingMembership && !existingMembership.deleted) {
    throw createError({ statusCode: 409, message: 'User already has a membership in this company' })
  }

  // Create guest membership
  let guestMembership
  if (existingMembership && existingMembership.deleted) {
    guestMembership = await membershipQueries.reactivateMembership(existingMembership.id, {
      role: 'guest',
    })
    // Update guest-specific fields after reactivation
    guestMembership = await membershipQueries.updateMembership(existingMembership.id, {
      guest_permission_level: permissionLevel,
    })
  } else {
    guestMembership = await membershipQueries.createMembership({
      user_id: guestUser.id,
      company_id: auth.membership.company_id,
      role: 'guest',
      granted_by_user_id: clientMembership.user_id,
      guest_permission_level: permissionLevel,
    })
  }

  return {
    success: true,
    guest: {
      ...guestMembership,
      user_name: guestUser.name,
      user_phone: guestUser.phone,
      user_email: guestUser.email,
      user_photo: guestUser.photo,
    },
  }
})
