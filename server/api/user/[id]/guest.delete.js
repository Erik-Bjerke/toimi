import * as membershipQueries from '~~/server/db/queries/memberships.js'

/**
 * Revoke guest access by soft-deleting the guest membership.
 * DELETE /api/user/:id/guest
 *
 * The `id` param is the guest's membership ID.
 * Only the granting client (or admin) can revoke guest access.
 *
 * Validates: Requirements 5.11
 */
export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  const guestMembershipId = getRouterParam(event, 'id')

  // Look up the guest membership
  const guestMembership = await membershipQueries.findMembershipById(guestMembershipId)
  if (!guestMembership || guestMembership.deleted) {
    throw createError({ statusCode: 404, message: 'Guest membership not found' })
  }
  if (guestMembership.company_id !== auth.membership.company_id) {
    throw createError({ statusCode: 403, message: 'Membership belongs to a different company' })
  }
  if (guestMembership.role !== 'guest') {
    throw createError({ statusCode: 400, message: 'Membership is not a guest role' })
  }

  // Only the granting client or admin can revoke
  const isGrantor = guestMembership.granted_by_user_id === auth.user.id
  const isAdmin = auth.membership.role === 'admin' || auth.user.is_super_admin
  if (!isGrantor && !isAdmin) {
    throw createError({ statusCode: 403, message: 'Only the granting client or admin can revoke guest access' })
  }

  await membershipQueries.softDeleteMembership(guestMembershipId)

  return { success: true }
})
