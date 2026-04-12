import * as membershipQueries from '~~/server/db/queries/memberships.js'

/**
 * List guests — for clients: their granted guests; for admins: all guests in company.
 * GET /api/user/guests?all=true (admin only)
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

  const query = getQuery(event)
  const isAdmin = auth.membership.role === 'admin' || auth.user.is_super_admin

  let guests
  if (isAdmin && query.all === 'true') {
    guests = await membershipQueries.findAllGuestsInCompany(auth.membership.company_id)
  } else {
    guests = await membershipQueries.findGuestsByGrantor(auth.user.id, auth.membership.company_id)
  }

  return { success: true, guests }
})
