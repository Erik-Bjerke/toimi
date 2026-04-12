import { updateMembershipConsents } from '~~/server/db/queries/auth.js'

/**
 * POST /api/auth/consent
 * Updates the consents JSONB field on the user's active membership.
 * Body: { consentType: 'client_terms' | 'staff_terms' }
 */
export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user || !auth?.membership) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }

  const body = await readBody(event)
  const { consentType } = body || {}

  const validTypes = ['client_terms', 'staff_terms']
  if (!consentType || !validTypes.includes(consentType)) {
    throw createError({ statusCode: 400, message: 'Invalid consent type. Must be one of: ' + validTypes.join(', ') })
  }

  const consents = { [consentType]: new Date().toISOString() }
  const updated = await updateMembershipConsents(auth.membership.id, consents)

  if (!updated) {
    throw createError({ statusCode: 404, message: 'Membership not found' })
  }

  return {
    success: true,
    consents: updated.consents,
  }
})
