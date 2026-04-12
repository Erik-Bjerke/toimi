import { sql } from '~~/server/db/index.js'
import { ensureChatEnabled } from '~~/server/services/chatService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  await ensureChatEnabled(auth.membership.company_id)

  const isClient = auth.membership.role === 'client'

  if (isClient) {
    // Clients only see their own thread
    return { success: true, threads: [{ client_user_id: auth.user.id, client_name: auth.user.name }] }
  }

  // Staff/admin: get all active support threads (clients who have sent or received messages)
  const threads = await sql`
    SELECT DISTINCT ON (sm.from_user_id)
      CASE
        WHEN sm.is_from_support = false THEN sm.from_user_id
        ELSE NULL
      END AS client_user_id,
      sm.message AS last_message,
      sm.created_at AS last_message_at,
      sm.is_from_support
    FROM app.chat_support_messages sm
    WHERE sm.company_id = ${auth.membership.company_id}
      AND sm.deleted = false
    ORDER BY sm.from_user_id, sm.created_at DESC
  `

  // Get unique client IDs from support messages
  const clientThreads = await sql`
    WITH client_threads AS (
      SELECT DISTINCT
        CASE
          WHEN sm.is_from_support = false THEN sm.from_user_id
          ELSE NULL
        END AS client_id
      FROM app.chat_support_messages sm
      WHERE sm.company_id = ${auth.membership.company_id}
        AND sm.deleted = false
    ),
    last_msgs AS (
      SELECT DISTINCT ON (ct.client_id)
        ct.client_id,
        sm.message AS last_message,
        sm.created_at AS last_message_at,
        sm.from_user_id AS last_from_user_id,
        sm.is_from_support
      FROM client_threads ct
      JOIN app.chat_support_messages sm ON sm.company_id = ${auth.membership.company_id}
        AND (sm.from_user_id = ct.client_id OR sm.is_from_support = true)
      WHERE ct.client_id IS NOT NULL
      ORDER BY ct.client_id, sm.created_at DESC
    )
    SELECT lm.*, u.name AS client_name, u.photo AS client_photo
    FROM last_msgs lm
    JOIN auth.users u ON u.id = lm.client_id
    ORDER BY lm.last_message_at DESC
  `

  return {
    success: true,
    threads: clientThreads.map((t) => ({
      client_user_id: t.client_id,
      client_name: t.client_name,
      client_photo: t.client_photo,
      last_message: t.last_message,
      last_message_at: t.last_message_at,
      is_from_support: t.is_from_support,
    })),
  }
})
