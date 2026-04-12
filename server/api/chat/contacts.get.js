import { sql } from '~~/server/db/index.js'
import { ensureChatEnabled, getContactList } from '~~/server/services/chatService.js'
import { findSupportChatConfig } from '~~/server/db/queries/companies.js'

/**
 * GET /api/chat/contacts
 *
 * Returns all available chat contacts for the current user, based on role:
 *  - Admin: sees all staff + all clients
 *  - Staff: sees all staff + admin. Sees clients only if has CHAT_CLIENTS permission (and disableDMs is off).
 *  - Client: sees admin + staff with CHAT_CLIENTS permission (unless disableDMs is on).
 *
 * Also returns last-message previews for contacts the user has already chatted with.
 */
export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  await ensureChatEnabled(auth.membership.company_id)

  const companyId = auth.membership.company_id
  const userId = auth.user.id
  const role = auth.membership.role
  const permissions = auth.membership.permissions || []

  const supportConfig = await findSupportChatConfig(companyId) || {}
  const disableDMs = supportConfig.disable_dms || false

  // Get last-message previews for existing conversations
  const { dm: dmPreviews } = await getContactList(userId, companyId)
  const previewMap = {}
  for (const p of dmPreviews) {
    previewMap[p.contact_id] = {
      last_message: p.last_message_deleted ? 'Message deleted' : p.last_message,
      last_message_at: p.last_message_at,
    }
  }

  let contacts = []

  if (role === 'client') {
    // Clients see: admin + staff who have CHAT_CLIENTS permission (unless disableDMs)
    if (!disableDMs) {
      const rows = await sql`
        SELECT m.user_id, u.name AS user_name, u.photo AS user_photo, m.role
        FROM auth.company_memberships m
        JOIN auth.users u ON u.id = m.user_id
        WHERE m.company_id = ${companyId}
          AND m.deleted = FALSE
          AND m.user_id != ${userId}
          AND (
            m.role = 'admin'
            OR (m.role = 'staff' AND 'CHAT_CLIENTS' = ANY(m.permissions))
          )
        ORDER BY u.name ASC
      `
      contacts = rows.map((r) => ({
        user_id: r.user_id,
        user_name: r.user_name,
        user_photo: r.user_photo,
        tab: 'team',
        ...previewMap[r.user_id],
      }))
    }
  } else {
    // Admin or Staff: always see all other staff + admin
    const teamRows = await sql`
      SELECT m.user_id, u.name AS user_name, u.photo AS user_photo, m.role
      FROM auth.company_memberships m
      JOIN auth.users u ON u.id = m.user_id
      WHERE m.company_id = ${companyId}
        AND m.deleted = FALSE
        AND m.user_id != ${userId}
        AND m.role IN ('admin', 'staff')
      ORDER BY u.name ASC
    `
    for (const r of teamRows) {
      contacts.push({
        user_id: r.user_id,
        user_name: r.user_name,
        user_photo: r.user_photo,
        tab: 'team',
        ...previewMap[r.user_id],
      })
    }

    // Admin sees all clients; staff sees clients only if has CHAT_CLIENTS and disableDMs is off
    const canSeeClients = role === 'admin' || (!disableDMs && permissions.includes('CHAT_CLIENTS'))
    if (canSeeClients) {
      const clientRows = await sql`
        SELECT m.user_id, u.name AS user_name, u.photo AS user_photo
        FROM auth.company_memberships m
        JOIN auth.users u ON u.id = m.user_id
        WHERE m.company_id = ${companyId}
          AND m.deleted = FALSE
          AND m.role = 'client'
        ORDER BY u.name ASC
      `
      for (const r of clientRows) {
        contacts.push({
          user_id: r.user_id,
          user_name: r.user_name,
          user_photo: r.user_photo,
          tab: 'clients',
          ...previewMap[r.user_id],
        })
      }
    }
  }

  return { success: true, contacts }
})
