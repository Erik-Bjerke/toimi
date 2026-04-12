import { sql } from '../index.js'

// ─── Direct Messages ─────────────────────────────────────────────────────────

/**
 * Insert a direct message.
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function insertMessage(data) {
  const [row] = await sql`
    INSERT INTO app.chat_messages (company_id, from_user_id, to_user_id, message, file_key, file_name, file_type, forwarded_from)
    VALUES (${data.companyId}, ${data.fromUserId}, ${data.toUserId}, ${data.message || null}, ${data.fileKey || null}, ${data.fileName || null}, ${data.fileType || null}, ${data.forwardedFrom || null})
    RETURNING *
  `
  return row
}

/**
 * Get DM messages between two users within a company, paginated.
 * @param {string} companyId
 * @param {string} userA
 * @param {string} userB
 * @param {Object} [opts]
 * @param {number} [opts.limit]
 * @param {number} [opts.offset]
 * @returns {Promise<{ rows: Object[], total: number }>}
 */
export async function findMessages(companyId, userA, userB, opts = {}) {
  const limit = opts.limit || 50
  const offset = opts.offset || 0

  const [{ count }] = await sql`
    SELECT COUNT(*)::int AS count FROM app.chat_messages
    WHERE company_id = ${companyId}
      AND ((from_user_id = ${userA} AND to_user_id = ${userB})
        OR (from_user_id = ${userB} AND to_user_id = ${userA}))
  `

  const rows = await sql`
    SELECT m.*, u.name AS from_user_name, u.photo AS from_user_photo
    FROM app.chat_messages m
    JOIN auth.users u ON u.id = m.from_user_id
    WHERE m.company_id = ${companyId}
      AND ((m.from_user_id = ${userA} AND m.to_user_id = ${userB})
        OR (m.from_user_id = ${userB} AND m.to_user_id = ${userA}))
    ORDER BY m.created_at DESC
    LIMIT ${limit} OFFSET ${offset}
  `

  return { rows, total: count }
}


/**
 * Soft-delete a message (set deleted = true).
 * @param {string} messageId
 * @param {string} userId — only the sender can delete
 * @returns {Promise<Object|null>}
 */
export async function softDeleteMessage(messageId, userId) {
  const [row] = await sql`
    UPDATE app.chat_messages SET deleted = true
    WHERE id = ${messageId} AND from_user_id = ${userId}
    RETURNING *
  `
  return row || null
}

/**
 * Find a single DM by ID.
 * @param {string} messageId
 * @returns {Promise<Object|null>}
 */
export async function findMessageById(messageId) {
  const [row] = await sql`
    SELECT * FROM app.chat_messages WHERE id = ${messageId}
  `
  return row || null
}

// ─── Unread Counts (DM) ─────────────────────────────────────────────────────

/**
 * Increment unread count for a user from another user.
 * @param {string} userId — the user who has unread messages
 * @param {string} otherUserId — the user who sent the message
 * @param {string} companyId
 */
export async function incrementUnread(userId, otherUserId, companyId) {
  await sql`
    INSERT INTO app.chat_unread (user_id, other_user_id, company_id, count)
    VALUES (${userId}, ${otherUserId}, ${companyId}, 1)
    ON CONFLICT (user_id, other_user_id, company_id)
    DO UPDATE SET count = app.chat_unread.count + 1
  `
}

/**
 * Reset unread count for a conversation.
 * @param {string} userId
 * @param {string} otherUserId
 * @param {string} companyId
 */
export async function resetUnread(userId, otherUserId, companyId) {
  await sql`
    UPDATE app.chat_unread SET count = 0
    WHERE user_id = ${userId} AND other_user_id = ${otherUserId} AND company_id = ${companyId}
  `
}

/**
 * Get all unread counts for a user in a company.
 * @param {string} userId
 * @param {string} companyId
 * @returns {Promise<Object[]>}
 */
export async function findUnreadCounts(userId, companyId) {
  return sql`
    SELECT other_user_id, count FROM app.chat_unread
    WHERE user_id = ${userId} AND company_id = ${companyId} AND count > 0
  `
}

// ─── Group Chats ─────────────────────────────────────────────────────────────

/**
 * Create a group chat.
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function insertGroup(data) {
  const [row] = await sql`
    INSERT INTO app.chat_groups (company_id, name, created_by, type, description)
    VALUES (${data.companyId}, ${data.name}, ${data.createdBy}, ${data.type || 'group'}, ${data.description || null})
    RETURNING *
  `
  return row
}

/**
 * Add members to a group.
 * @param {string} groupId
 * @param {string[]} userIds
 */
export async function addGroupMembers(groupId, userIds) {
  if (!userIds.length) return
  const values = userIds.map((uid) => ({ group_id: groupId, user_id: uid }))
  await sql`INSERT INTO app.chat_group_members ${sql(values, 'group_id', 'user_id')} ON CONFLICT DO NOTHING`
}

/**
 * Remove members from a group.
 * @param {string} groupId
 * @param {string[]} userIds
 */
export async function removeGroupMembers(groupId, userIds) {
  if (!userIds.length) return
  await sql`
    DELETE FROM app.chat_group_members
    WHERE group_id = ${groupId} AND user_id = ANY(${userIds})
  `
}

/**
 * Find a group by ID.
 * @param {string} groupId
 * @returns {Promise<Object|null>}
 */
export async function findGroupById(groupId) {
  const [row] = await sql`
    SELECT * FROM app.chat_groups WHERE id = ${groupId}
  `
  return row || null
}

/**
 * List groups a user belongs to within a company.
 * @param {string} userId
 * @param {string} companyId
 * @returns {Promise<Object[]>}
 */
export async function findGroupsByUser(userId, companyId) {
  return sql`
    SELECT g.*, gm.joined_at
    FROM app.chat_groups g
    JOIN app.chat_group_members gm ON gm.group_id = g.id
    WHERE gm.user_id = ${userId} AND g.company_id = ${companyId}
    ORDER BY g.updated_at DESC
  `
}

/**
 * Get members of a group.
 * @param {string} groupId
 * @returns {Promise<Object[]>}
 */
export async function findGroupMembers(groupId) {
  return sql`
    SELECT gm.user_id, gm.joined_at, u.name, u.photo
    FROM app.chat_group_members gm
    JOIN auth.users u ON u.id = gm.user_id
    WHERE gm.group_id = ${groupId}
    ORDER BY gm.joined_at
  `
}

/**
 * Check if a user is a member of a group.
 * @param {string} groupId
 * @param {string} userId
 * @returns {Promise<boolean>}
 */
export async function isGroupMember(groupId, userId) {
  const [row] = await sql`
    SELECT 1 FROM app.chat_group_members WHERE group_id = ${groupId} AND user_id = ${userId}
  `
  return !!row
}

/**
 * Update group name.
 * @param {string} groupId
 * @param {string} name
 * @returns {Promise<Object>}
 */
export async function updateGroup(groupId, name) {
  const [row] = await sql`
    UPDATE app.chat_groups SET name = ${name}, updated_at = NOW()
    WHERE id = ${groupId}
    RETURNING *
  `
  return row
}

/**
 * Delete a group.
 * @param {string} groupId
 */
export async function deleteGroup(groupId) {
  await sql`DELETE FROM app.chat_groups WHERE id = ${groupId}`
}

// ─── Group Messages ──────────────────────────────────────────────────────────

/**
 * Insert a group message.
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function insertGroupMessage(data) {
  const [row] = await sql`
    INSERT INTO app.chat_group_messages (group_id, from_user_id, message, file_key, file_name, file_type)
    VALUES (${data.groupId}, ${data.fromUserId}, ${data.message || null}, ${data.fileKey || null}, ${data.fileName || null}, ${data.fileType || null})
    RETURNING *
  `
  return row
}

/**
 * Get group messages, paginated.
 * @param {string} groupId
 * @param {Object} [opts]
 * @returns {Promise<{ rows: Object[], total: number }>}
 */
export async function findGroupMessages(groupId, opts = {}) {
  const limit = opts.limit || 50
  const offset = opts.offset || 0

  const [{ count }] = await sql`
    SELECT COUNT(*)::int AS count FROM app.chat_group_messages WHERE group_id = ${groupId}
  `

  const rows = await sql`
    SELECT gm.*, u.name AS from_user_name, u.photo AS from_user_photo
    FROM app.chat_group_messages gm
    JOIN auth.users u ON u.id = gm.from_user_id
    WHERE gm.group_id = ${groupId}
    ORDER BY gm.created_at DESC
    LIMIT ${limit} OFFSET ${offset}
  `

  return { rows, total: count }
}

/**
 * Soft-delete a group message.
 * @param {string} messageId
 * @param {string} userId
 * @returns {Promise<Object|null>}
 */
export async function softDeleteGroupMessage(messageId, userId) {
  const [row] = await sql`
    UPDATE app.chat_group_messages SET deleted = true
    WHERE id = ${messageId} AND from_user_id = ${userId}
    RETURNING *
  `
  return row || null
}

// ─── Group Unread ────────────────────────────────────────────────────────────

/**
 * Increment unread count for all group members except the sender.
 * @param {string} groupId
 * @param {string} senderUserId
 */
export async function incrementGroupUnread(groupId, senderUserId) {
  await sql`
    INSERT INTO app.chat_group_unread (user_id, group_id, count)
    SELECT user_id, ${groupId}, 1
    FROM app.chat_group_members
    WHERE group_id = ${groupId} AND user_id != ${senderUserId}
    ON CONFLICT (user_id, group_id)
    DO UPDATE SET count = app.chat_group_unread.count + 1
  `
}

/**
 * Reset group unread count for a user.
 * @param {string} userId
 * @param {string} groupId
 */
export async function resetGroupUnread(userId, groupId) {
  await sql`
    UPDATE app.chat_group_unread SET count = 0
    WHERE user_id = ${userId} AND group_id = ${groupId}
  `
}

/**
 * Get group unread counts for a user.
 * @param {string} userId
 * @returns {Promise<Object[]>}
 */
export async function findGroupUnreadCounts(userId) {
  return sql`
    SELECT group_id, count FROM app.chat_group_unread
    WHERE user_id = ${userId} AND count > 0
  `
}


// ─── Support Chat ────────────────────────────────────────────────────────────

/**
 * Insert a support chat message.
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function insertSupportMessage(data) {
  const [row] = await sql`
    INSERT INTO app.chat_support_messages (company_id, from_user_id, message, file_key, file_name, file_type, is_from_support)
    VALUES (${data.companyId}, ${data.fromUserId}, ${data.message || null}, ${data.fileKey || null}, ${data.fileName || null}, ${data.fileType || null}, ${data.isFromSupport || false})
    RETURNING *
  `
  return row
}

/**
 * Get support messages for a client within a company, paginated.
 * @param {string} companyId
 * @param {string} clientUserId
 * @param {Object} [opts]
 * @returns {Promise<{ rows: Object[], total: number }>}
 */
export async function findSupportMessages(companyId, clientUserId, opts = {}) {
  const limit = opts.limit || 50
  const offset = opts.offset || 0

  const [{ count }] = await sql`
    SELECT COUNT(*)::int AS count FROM app.chat_support_messages
    WHERE company_id = ${companyId}
      AND (from_user_id = ${clientUserId} OR is_from_support = true)
  `

  const rows = await sql`
    SELECT sm.*, u.name AS from_user_name, u.photo AS from_user_photo
    FROM app.chat_support_messages sm
    JOIN auth.users u ON u.id = sm.from_user_id
    WHERE sm.company_id = ${companyId}
      AND (sm.from_user_id = ${clientUserId} OR sm.is_from_support = true)
    ORDER BY sm.created_at DESC
    LIMIT ${limit} OFFSET ${offset}
  `

  return { rows, total: count }
}

/**
 * Soft-delete a support message.
 * @param {string} messageId
 * @param {string} userId
 * @returns {Promise<Object|null>}
 */
export async function softDeleteSupportMessage(messageId, userId) {
  const [row] = await sql`
    UPDATE app.chat_support_messages SET deleted = true
    WHERE id = ${messageId} AND from_user_id = ${userId}
    RETURNING *
  `
  return row || null
}

// ─── Support Unread ──────────────────────────────────────────────────────────

/**
 * Increment support unread count for a user.
 * @param {string} userId
 * @param {string} companyId
 */
export async function incrementSupportUnread(userId, companyId) {
  await sql`
    INSERT INTO app.chat_support_unread (user_id, company_id, count)
    VALUES (${userId}, ${companyId}, 1)
    ON CONFLICT (user_id, company_id)
    DO UPDATE SET count = app.chat_support_unread.count + 1
  `
}

/**
 * Reset support unread count for a user.
 * @param {string} userId
 * @param {string} companyId
 */
export async function resetSupportUnread(userId, companyId) {
  await sql`
    UPDATE app.chat_support_unread SET count = 0
    WHERE user_id = ${userId} AND company_id = ${companyId}
  `
}

/**
 * Get support unread count for a user.
 * @param {string} userId
 * @param {string} companyId
 * @returns {Promise<number>}
 */
export async function findSupportUnreadCount(userId, companyId) {
  const [row] = await sql`
    SELECT count FROM app.chat_support_unread
    WHERE user_id = ${userId} AND company_id = ${companyId}
  `
  return row?.count || 0
}

// ─── Contact List / Last Message Previews ────────────────────────────────────

/**
 * Get contact list with last message preview for DMs.
 * Returns distinct conversation partners with the most recent message.
 * @param {string} userId
 * @param {string} companyId
 * @returns {Promise<Object[]>}
 */
export async function findContactsWithLastMessage(userId, companyId) {
  return sql`
    WITH conversations AS (
      SELECT DISTINCT
        CASE WHEN from_user_id = ${userId} THEN to_user_id ELSE from_user_id END AS contact_id
      FROM app.chat_messages
      WHERE company_id = ${companyId}
        AND (from_user_id = ${userId} OR to_user_id = ${userId})
    ),
    last_msgs AS (
      SELECT DISTINCT ON (c.contact_id)
        c.contact_id,
        m.id AS last_message_id,
        m.message AS last_message,
        m.created_at AS last_message_at,
        m.from_user_id AS last_message_from,
        m.file_key AS last_message_file_key,
        m.deleted AS last_message_deleted
      FROM conversations c
      JOIN app.chat_messages m ON m.company_id = ${companyId}
        AND ((m.from_user_id = ${userId} AND m.to_user_id = c.contact_id)
          OR (m.from_user_id = c.contact_id AND m.to_user_id = ${userId}))
      ORDER BY c.contact_id, m.created_at DESC
    )
    SELECT lm.*, u.name AS contact_name, u.photo AS contact_photo
    FROM last_msgs lm
    JOIN auth.users u ON u.id = lm.contact_id
    ORDER BY lm.last_message_at DESC
  `
}

/**
 * Get last message for each group a user belongs to.
 * @param {string} userId
 * @param {string} companyId
 * @returns {Promise<Object[]>}
 */
export async function findGroupsWithLastMessage(userId, companyId) {
  return sql`
    WITH user_groups AS (
      SELECT g.id, g.name
      FROM app.chat_groups g
      JOIN app.chat_group_members gm ON gm.group_id = g.id
      WHERE gm.user_id = ${userId} AND g.company_id = ${companyId}
    ),
    last_msgs AS (
      SELECT DISTINCT ON (ug.id)
        ug.id AS group_id,
        ug.name AS group_name,
        gm.id AS last_message_id,
        gm.message AS last_message,
        gm.created_at AS last_message_at,
        gm.from_user_id AS last_message_from,
        gm.deleted AS last_message_deleted
      FROM user_groups ug
      LEFT JOIN app.chat_group_messages gm ON gm.group_id = ug.id
      ORDER BY ug.id, gm.created_at DESC
    )
    SELECT lm.*, u.name AS from_user_name
    FROM last_msgs lm
    LEFT JOIN auth.users u ON u.id = lm.last_message_from
    ORDER BY lm.last_message_at DESC NULLS LAST
  `
}

// ─── Events (append-only) ────────────────────────────────────────────────────

/**
 * Append a chat event to the durable events table.
 * @param {string} companyId
 * @param {string} eventType
 * @param {Object} payload
 * @returns {Promise<Object>}
 */
export async function insertChatEvent(companyId, eventType, payload) {
  const [row] = await sql`
    INSERT INTO events.chat_events (company_id, event_type, payload)
    VALUES (${companyId}, ${eventType}, ${sql.json(payload)})
    RETURNING *
  `
  return row
}

/**
 * Fetch a chat event by ID.
 * @param {string|number} eventId
 * @returns {Promise<Object|null>}
 */
export async function findChatEventById(eventId) {
  const [row] = await sql`
    SELECT * FROM events.chat_events WHERE id = ${eventId}
  `
  return row || null
}

// ─── Chat Enabled Check ─────────────────────────────────────────────────────

/**
 * Check if chat is enabled for a company.
 * @param {string} companyId
 * @returns {Promise<boolean>}
 */
export async function isChatEnabled(companyId) {
  const [row] = await sql`
    SELECT chat_enabled FROM app.companies WHERE id = ${companyId}
  `
  return row?.chat_enabled !== false
}

/**
 * Get support chat config for a company.
 * @param {string} companyId
 * @returns {Promise<Object|null>}
 */
export async function findSupportChatConfig(companyId) {
  const [row] = await sql`
    SELECT * FROM app.company_support_chat WHERE company_id = ${companyId}
  `
  return row || null
}
