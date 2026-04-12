import * as chatQueries from '../db/queries/chat.js'
import { sql } from '../db/index.js'

// ─── Chat Enabled Guard ─────────────────────────────────────────────────────

/**
 * Throw 403 if chat is disabled for the company.
 * @param {string} companyId
 */
export async function ensureChatEnabled(companyId) {
  const enabled = await chatQueries.isChatEnabled(companyId)
  if (!enabled) {
    throw createError({ statusCode: 403, message: 'Chat is disabled for this company' })
  }
}

// ─── Direct Messages ─────────────────────────────────────────────────────────

/**
 * Send a direct message.
 * @param {Object} params
 * @param {string} params.companyId
 * @param {string} params.fromUserId
 * @param {string} params.toUserId
 * @param {string} [params.message]
 * @param {string} [params.fileKey]
 * @param {string} [params.fileName]
 * @param {string} [params.fileType]
 * @returns {Promise<Object>}
 */
export async function sendMessage(params) {
  await ensureChatEnabled(params.companyId)

  const msg = await chatQueries.insertMessage(params)

  // Increment unread for recipient
  await chatQueries.incrementUnread(params.toUserId, params.fromUserId, params.companyId)

  // Append to durable events table + NOTIFY
  await appendAndNotify(params.companyId, 'message', {
    type: 'dm',
    messageId: msg.id,
    fromUserId: params.fromUserId,
    toUserId: params.toUserId,
    message: params.message || null,
    fileKey: params.fileKey || null,
  })

  return msg
}

/**
 * Get DM messages for a conversation.
 * @param {string} companyId
 * @param {string} userId
 * @param {string} contactId
 * @param {Object} [opts]
 * @returns {Promise<{ messages: Object[], total: number }>}
 */
export async function getMessages(companyId, userId, contactId, opts = {}) {
  await ensureChatEnabled(companyId)
  const { rows, total } = await chatQueries.findMessages(companyId, userId, contactId, opts)
  return { messages: rows, total }
}


/**
 * Forward a DM message.
 * @param {Object} params
 * @param {string} params.companyId
 * @param {string} params.fromUserId
 * @param {string} params.toUserId
 * @param {string} params.originalMessageId
 * @param {string} [params.message]
 * @returns {Promise<Object>}
 */
export async function forwardMessage(params) {
  await ensureChatEnabled(params.companyId)

  const original = await chatQueries.findMessageById(params.originalMessageId)
  if (!original) {
    throw createError({ statusCode: 404, message: 'Original message not found' })
  }

  const msg = await chatQueries.insertMessage({
    companyId: params.companyId,
    fromUserId: params.fromUserId,
    toUserId: params.toUserId,
    message: params.message || original.message,
    fileKey: original.file_key,
    fileName: original.file_name,
    fileType: original.file_type,
    forwardedFrom: params.originalMessageId,
  })

  await chatQueries.incrementUnread(params.toUserId, params.fromUserId, params.companyId)

  await appendAndNotify(params.companyId, 'message', {
    type: 'dm',
    messageId: msg.id,
    fromUserId: params.fromUserId,
    toUserId: params.toUserId,
    forwarded: true,
  })

  return msg
}

/**
 * Delete a DM message (soft delete).
 * @param {string} messageId
 * @param {string} userId
 * @param {string} companyId
 * @returns {Promise<Object>}
 */
export async function deleteMessage(messageId, userId, companyId) {
  const deleted = await chatQueries.softDeleteMessage(messageId, userId)
  if (!deleted) {
    throw createError({ statusCode: 404, message: 'Message not found or not authorized' })
  }

  await appendAndNotify(companyId, 'message_deleted', {
    type: 'dm',
    messageId,
    userId,
  })

  return deleted
}

// ─── Group Chat ──────────────────────────────────────────────────────────────

/**
 * Create a group chat.
 * @param {Object} params
 * @param {string} params.companyId
 * @param {string} params.createdBy
 * @param {string} params.name
 * @param {string[]} params.memberIds
 * @returns {Promise<Object>}
 */
export async function createGroup(params) {
  await ensureChatEnabled(params.companyId)

  const group = await chatQueries.insertGroup({
    companyId: params.companyId,
    name: params.name,
    createdBy: params.createdBy,
    type: params.type || 'group',
    description: params.description || null,
  })

  // Add creator + members
  const allMembers = [...new Set([params.createdBy, ...params.memberIds])]
  await chatQueries.addGroupMembers(group.id, allMembers)

  const members = await chatQueries.findGroupMembers(group.id)
  return { ...group, members }
}

/**
 * List groups for a user.
 * @param {string} userId
 * @param {string} companyId
 * @returns {Promise<Object[]>}
 */
export async function listGroups(userId, companyId) {
  await ensureChatEnabled(companyId)
  return chatQueries.findGroupsByUser(userId, companyId)
}

/**
 * Get a single group with members.
 * @param {string} groupId
 * @param {string} userId
 * @returns {Promise<Object>}
 */
export async function getGroup(groupId, userId) {
  const group = await chatQueries.findGroupById(groupId)
  if (!group) {
    throw createError({ statusCode: 404, message: 'Group not found' })
  }

  const isMember = await chatQueries.isGroupMember(groupId, userId)
  if (!isMember) {
    throw createError({ statusCode: 403, message: 'Not a member of this group' })
  }

  const members = await chatQueries.findGroupMembers(groupId)
  return { ...group, members }
}

/**
 * Update a group (name, members).
 * @param {Object} params
 * @param {string} params.groupId
 * @param {string} params.userId
 * @param {string} [params.name]
 * @param {string[]} [params.addMemberIds]
 * @param {string[]} [params.removeMemberIds]
 * @returns {Promise<Object>}
 */
export async function updateGroup(params) {
  const group = await chatQueries.findGroupById(params.groupId)
  if (!group) {
    throw createError({ statusCode: 404, message: 'Group not found' })
  }

  if (group.created_by !== params.userId) {
    throw createError({ statusCode: 403, message: 'Only the group creator can update the group' })
  }

  if (params.name) {
    await chatQueries.updateGroup(params.groupId, params.name)
  }
  if (params.addMemberIds?.length) {
    await chatQueries.addGroupMembers(params.groupId, params.addMemberIds)
  }
  if (params.removeMemberIds?.length) {
    await chatQueries.removeGroupMembers(params.groupId, params.removeMemberIds)
  }

  return getGroup(params.groupId, params.userId)
}

/**
 * Delete a group.
 * @param {string} groupId
 * @param {string} userId
 */
export async function deleteGroup(groupId, userId) {
  const group = await chatQueries.findGroupById(groupId)
  if (!group) {
    throw createError({ statusCode: 404, message: 'Group not found' })
  }
  if (group.created_by !== userId) {
    throw createError({ statusCode: 403, message: 'Only the group creator can delete the group' })
  }
  await chatQueries.deleteGroup(groupId)
}

/**
 * Send a group message.
 * @param {Object} params
 * @returns {Promise<Object>}
 */
export async function sendGroupMessage(params) {
  const isMember = await chatQueries.isGroupMember(params.groupId, params.fromUserId)
  if (!isMember) {
    throw createError({ statusCode: 403, message: 'Not a member of this group' })
  }

  const msg = await chatQueries.insertGroupMessage(params)

  // Increment unread for all other members
  await chatQueries.incrementGroupUnread(params.groupId, params.fromUserId)

  const group = await chatQueries.findGroupById(params.groupId)

  await appendAndNotify(group.company_id, 'message', {
    type: 'group',
    groupId: params.groupId,
    messageId: msg.id,
    fromUserId: params.fromUserId,
  })

  return msg
}

/**
 * Get group messages.
 * @param {string} groupId
 * @param {string} userId
 * @param {Object} [opts]
 * @returns {Promise<{ messages: Object[], total: number }>}
 */
export async function getGroupMessages(groupId, userId, opts = {}) {
  const isMember = await chatQueries.isGroupMember(groupId, userId)
  if (!isMember) {
    throw createError({ statusCode: 403, message: 'Not a member of this group' })
  }

  const { rows, total } = await chatQueries.findGroupMessages(groupId, opts)
  return { messages: rows, total }
}

/**
 * Delete a group message.
 * @param {string} messageId
 * @param {string} userId
 * @param {string} companyId
 * @returns {Promise<Object>}
 */
export async function deleteGroupMessage(messageId, userId, companyId) {
  const deleted = await chatQueries.softDeleteGroupMessage(messageId, userId)
  if (!deleted) {
    throw createError({ statusCode: 404, message: 'Message not found or not authorized' })
  }

  await appendAndNotify(companyId, 'message_deleted', {
    type: 'group',
    messageId,
    groupId: deleted.group_id,
    userId,
  })

  return deleted
}


// ─── Support Chat ────────────────────────────────────────────────────────────

/**
 * Send a support chat message.
 * @param {Object} params
 * @param {string} params.companyId
 * @param {string} params.fromUserId
 * @param {boolean} params.isFromSupport
 * @param {string} [params.message]
 * @param {string} [params.fileKey]
 * @param {string} [params.fileName]
 * @param {string} [params.fileType]
 * @param {string} params.clientUserId — the client whose support thread this is
 * @returns {Promise<Object>}
 */
export async function sendSupportMessage(params) {
  await ensureChatEnabled(params.companyId)

  const config = await chatQueries.findSupportChatConfig(params.companyId)
  if (!config?.enabled) {
    throw createError({ statusCode: 403, message: 'Support chat is not enabled' })
  }

  const msg = await chatQueries.insertSupportMessage(params)

  // Increment unread for the other side
  if (params.isFromSupport) {
    // Support sent → increment unread for client
    await chatQueries.incrementSupportUnread(params.clientUserId, params.companyId)
  } else {
    // Client sent → increment unread for all support staff + admins
    const staffIds = config.staff_ids || []
    for (const staffId of staffIds) {
      await chatQueries.incrementSupportUnread(staffId, params.companyId)
    }
  }

  await appendAndNotify(params.companyId, 'message', {
    type: 'support',
    messageId: msg.id,
    fromUserId: params.fromUserId,
    isFromSupport: params.isFromSupport,
    clientUserId: params.clientUserId,
  })

  return msg
}

/**
 * Get support messages for a client.
 * @param {string} companyId
 * @param {string} clientUserId
 * @param {Object} [opts]
 * @returns {Promise<{ messages: Object[], total: number }>}
 */
export async function getSupportMessages(companyId, clientUserId, opts = {}) {
  await ensureChatEnabled(companyId)
  const { rows, total } = await chatQueries.findSupportMessages(companyId, clientUserId, opts)
  return { messages: rows, total }
}

/**
 * Delete a support message.
 * @param {string} messageId
 * @param {string} userId
 * @param {string} companyId
 * @returns {Promise<Object>}
 */
export async function deleteSupportMessage(messageId, userId, companyId) {
  const deleted = await chatQueries.softDeleteSupportMessage(messageId, userId)
  if (!deleted) {
    throw createError({ statusCode: 404, message: 'Message not found or not authorized' })
  }

  await appendAndNotify(companyId, 'message_deleted', {
    type: 'support',
    messageId,
    userId,
  })

  return deleted
}

// ─── Unread Counts ───────────────────────────────────────────────────────────

/**
 * Get all unread counts for a user (DM + group + support).
 * @param {string} userId
 * @param {string} companyId
 * @returns {Promise<Object>}
 */
export async function getUnreadCounts(userId, companyId) {
  await ensureChatEnabled(companyId)

  const [dmUnread, groupUnread, supportUnread] = await Promise.all([
    chatQueries.findUnreadCounts(userId, companyId),
    chatQueries.findGroupUnreadCounts(userId),
    chatQueries.findSupportUnreadCount(userId, companyId),
  ])

  return {
    dm: dmUnread,
    groups: groupUnread,
    support: supportUnread,
  }
}

/**
 * Reset unread counts for a conversation.
 * @param {Object} params
 * @param {string} params.userId
 * @param {string} params.companyId
 * @param {string} [params.otherUserId] — for DM
 * @param {string} [params.groupId] — for group
 * @param {boolean} [params.support] — for support
 */
export async function resetUnreadCounts(params) {
  if (params.otherUserId) {
    await chatQueries.resetUnread(params.userId, params.otherUserId, params.companyId)
  }
  if (params.groupId) {
    await chatQueries.resetGroupUnread(params.userId, params.groupId)
  }
  if (params.support) {
    await chatQueries.resetSupportUnread(params.userId, params.companyId)
  }
}

// ─── Contact List ────────────────────────────────────────────────────────────

/**
 * Get contact list with last message previews (DM + groups).
 * @param {string} userId
 * @param {string} companyId
 * @returns {Promise<Object>}
 */
export async function getContactList(userId, companyId) {
  await ensureChatEnabled(companyId)

  const [dmContacts, groupContacts] = await Promise.all([
    chatQueries.findContactsWithLastMessage(userId, companyId),
    chatQueries.findGroupsWithLastMessage(userId, companyId),
  ])

  return { dm: dmContacts, groups: groupContacts }
}

// ─── Typing Indicators ──────────────────────────────────────────────────────

/**
 * Broadcast a typing indicator via LISTEN/NOTIFY.
 * @param {Object} params
 * @param {string} params.companyId
 * @param {string} params.userId
 * @param {string} [params.toUserId] — for DM
 * @param {string} [params.groupId] — for group
 * @param {boolean} [params.support] — for support
 * @param {boolean} params.isTyping
 */
export async function broadcastTyping(params) {
  const channel = `chat_${params.companyId}`
  const payload = JSON.stringify({
    type: 'typing',
    userId: params.userId,
    toUserId: params.toUserId || null,
    groupId: params.groupId || null,
    support: params.support || false,
    isTyping: params.isTyping,
  })

  // Typing indicators are ephemeral — no durable storage needed
  // Use NOTIFY directly (payload is small, well under 8KB)
  await sql`SELECT pg_notify(${channel}, ${payload})`
}

// ─── File Attachments ────────────────────────────────────────────────────────

/**
 * Generate a secure file URL for a chat message attachment.
 * Delegates to the file service for presigned URL generation.
 * @param {string} fileKey
 * @returns {string} The file key (URL generation handled by file service at API layer)
 */
export function getFileKey(fileKey) {
  return fileKey
}

// ─── Internal: Append event + NOTIFY ─────────────────────────────────────────

/**
 * Append a chat event to the durable events table and send a NOTIFY.
 * If the payload exceeds ~7KB, only the event ID is sent in the NOTIFY.
 * @param {string} companyId
 * @param {string} eventType
 * @param {Object} payload
 */
async function appendAndNotify(companyId, eventType, payload) {
  const event = await chatQueries.insertChatEvent(companyId, eventType, payload)

  const channel = `chat_${companyId}`
  const notifyPayload = JSON.stringify({ eventId: event.id, eventType, ...payload })

  // Check ~8KB NOTIFY limit — if too large, send only the event ID
  if (Buffer.byteLength(notifyPayload, 'utf8') > 7000) {
    const refPayload = JSON.stringify({ eventId: event.id, eventType, ref: true })
    await sql`SELECT pg_notify(${channel}, ${refPayload})`
  } else {
    await sql`SELECT pg_notify(${channel}, ${notifyPayload})`
  }
}
