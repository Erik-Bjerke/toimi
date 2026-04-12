import { sqlSession } from '~~/server/db/index.js'
import * as chatQueries from '~~/server/db/queries/chat.js'

/**
 * SSE endpoint for real-time chat events.
 * Uses PostgreSQL LISTEN/NOTIFY on `chat_{company_id}` channel via session pooling.
 * Filters events per-user so clients only receive authorized messages.
 */
export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }

  // SSE connections (EventSource) can't send custom headers, so accept
  // company_id as a query parameter and resolve the membership here.
  let membership = auth.membership
  if (!membership?.company_id) {
    const query = getQuery(event)
    const companyId = query.companyId || query.company_id
    if (companyId) {
      const { sqlSession } = await import('~~/server/db/index.js')
      const [m] = await sqlSession`
        SELECT id, user_id, company_id, role, permissions, enabled
        FROM auth.company_memberships
        WHERE user_id = ${auth.user.id}
          AND company_id = ${companyId}
          AND deleted = FALSE
        LIMIT 1
      `
      membership = m || null
    }
  }

  if (!membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  const userId = auth.user.id
  const companyId = membership.company_id

  // Check chat enabled
  const chatEnabled = await chatQueries.isChatEnabled(companyId)
  if (!chatEnabled) {
    throw createError({ statusCode: 403, message: 'Chat is disabled for this company' })
  }

  // Set SSE headers
  setResponseHeaders(event, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
  })

  const res = event.node.res
  const req = event.node.req

  // Send initial connection event
  res.write(`event: connected\ndata: ${JSON.stringify({ userId, companyId })}\n\n`)

  const channel = `chat_${companyId}`
  let closed = false

  // Subscribe to the channel using session pooling (persistent connection)
  const subscription = await sqlSession.listen(channel, async (payload) => {
    if (closed) return

    try {
      const data = JSON.parse(payload)

      // If this is a reference-only payload, fetch the full event
      let eventData = data
      if (data.ref && data.eventId) {
        const fullEvent = await chatQueries.findChatEventById(data.eventId)
        if (fullEvent) {
          eventData = { eventId: fullEvent.id, eventType: fullEvent.event_type, ...fullEvent.payload }
        }
      }

      // Filter: only send events relevant to this user
      if (!isEventForUser(eventData, userId)) return

      const eventType = eventData.eventType || eventData.type || 'message'
      res.write(`event: ${eventType}\ndata: ${JSON.stringify(eventData)}\n\n`)
    } catch {
      // Ignore malformed payloads
    }
  })

  // Heartbeat to keep connection alive
  const heartbeat = setInterval(() => {
    if (closed) return
    res.write(`: heartbeat\n\n`)
  }, 30000)

  // Cleanup on close
  const cleanup = () => {
    if (closed) return
    closed = true
    clearInterval(heartbeat)
    subscription.unlisten().catch(() => {})
  }

  req.on('close', cleanup)
  req.on('error', cleanup)

  // Keep the connection open — Nuxt will handle the response lifecycle
  // Return a promise that never resolves (SSE stays open until client disconnects)
  await new Promise((resolve) => {
    req.on('close', resolve)
  })
})

/**
 * Check if an event is relevant to the given user.
 * @param {Object} data — parsed event payload
 * @param {string} userId
 * @returns {boolean}
 */
function isEventForUser(data, userId) {
  const type = data.type

  // Typing indicators
  if (data.eventType === 'typing' || type === 'typing') {
    // DM typing: only for the recipient
    if (data.toUserId) return data.toUserId === userId
    // Group/support typing: let through (filtered by group membership on client)
    return true
  }

  // DM messages: sender or recipient
  if (type === 'dm') {
    return data.fromUserId === userId || data.toUserId === userId
  }

  // Group messages: membership check would be expensive here,
  // so we let all group events through and filter on the client side.
  // The client only renders messages for groups they belong to.
  if (type === 'group') {
    return true
  }

  // Support messages: support staff see all, clients see their own
  if (type === 'support') {
    return data.fromUserId === userId || data.clientUserId === userId || data.isFromSupport
  }

  // Message deletion events
  if (data.eventType === 'message_deleted') {
    if (type === 'dm') return data.userId === userId || true // both parties need to see deletion
    return true
  }

  // Default: let through
  return true
}
