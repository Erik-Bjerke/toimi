/**
 * @typedef {Object} ChatMessage
 * @property {string} id
 * @property {string} from_user_id
 * @property {string} to_user_id
 * @property {string} [message]
 * @property {string} [file_key]
 * @property {string} [file_name]
 * @property {string} [file_type]
 * @property {string} [forwarded_from]
 * @property {boolean} [deleted]
 * @property {string} created_at
 */

/**
 * Chat composable — DM messaging, unread counts via `useState`.
 * Uses `$fetch` for API calls to /api/chat/* endpoints.
 *
 * Validates: Requirements 18.1, 18.4, 18.5, 18.6, 18.8
 */
export function useChat() {
  const messages = useState('chat-messages', () => [])
  const messagesTotal = useState('chat-messages-total', () => 0)
  const contacts = useState('chat-contacts', () => [])
  const unread = useState('chat-unread', () => ({ dm: [], groups: [], support: 0 }))
  const loading = useState('chat-loading', () => false)
  const activeContactId = useState('chat-active-contact', () => null)

  /**
   * Fetch DM messages for a conversation.
   * @param {string} contactId
   * @param {Object} [opts]
   * @param {number} [opts.limit]
   * @param {number} [opts.offset]
   * @returns {Promise<void>}
   */
  async function fetchMessages(contactId, opts = {}) {
    loading.value = true
    try {
      const data = await $fetch('/api/chat/messages', {
        params: { contactId, ...opts },
      })
      messages.value = data.messages || []
      messagesTotal.value = data.total || 0
    } finally {
      loading.value = false
    }
  }

  /**
   * Send a DM message.
   * @param {Object} params
   * @param {string} params.toUserId
   * @param {string} [params.message]
   * @param {string} [params.fileKey]
   * @param {string} [params.fileName]
   * @param {string} [params.fileType]
   * @returns {Promise<Object>}
   */
  async function sendMessage(params) {
    const data = await $fetch('/api/chat/messages', {
      method: 'POST',
      body: params,
    })
    if (data.message) {
      messages.value = [...messages.value, data.message]
    }
    return data.message
  }

  /**
   * Forward a message to another user.
   * @param {string} toUserId
   * @param {string} originalMessageId
   * @param {string} [message]
   * @returns {Promise<Object>}
   */
  async function forwardMessage(toUserId, originalMessageId, message) {
    const data = await $fetch('/api/chat/messages', {
      method: 'POST',
      body: { action: 'forward', toUserId, originalMessageId, message },
    })
    return data.message
  }

  /**
   * Delete a DM message (soft delete).
   * @param {string} messageId
   * @returns {Promise<void>}
   */
  async function deleteMessage(messageId) {
    await $fetch('/api/chat/messages', {
      method: 'POST',
      body: { action: 'delete', messageId },
    })
    messages.value = messages.value.map((m) =>
      m.id === messageId ? { ...m, deleted: true } : m,
    )
  }

  /**
   * Fetch all unread counts (DM + group + support).
   * @returns {Promise<void>}
   */
  async function fetchUnread() {
    try {
      const data = await $fetch('/api/chat/unread')
      unread.value = data.unread || { dm: [], groups: [], support: 0 }
    } catch {
      // Silently fail — chat may be disabled
    }
  }

  /**
   * Reset unread count for a DM conversation.
   * @param {string} otherUserId
   * @returns {Promise<void>}
   */
  async function resetUnread(otherUserId) {
    await $fetch('/api/chat/unread', {
      method: 'POST',
      body: { otherUserId },
    })
    unread.value = {
      ...unread.value,
      dm: (unread.value.dm || []).filter((u) => u.other_user_id !== otherUserId),
    }
  }

  /**
   * Get total unread count across all conversations.
   * @returns {import('vue').ComputedRef<number>}
   */
  const totalUnread = computed(() => {
    const dmCount = (unread.value.dm || []).reduce((sum, u) => sum + (u.count || 0), 0)
    const groupCount = (unread.value.groups || []).reduce((sum, u) => sum + (u.count || 0), 0)
    const supportCount = unread.value.support || 0
    return dmCount + groupCount + supportCount
  })

  /**
   * Get unread count for a specific DM contact.
   * @param {string} otherUserId
   * @returns {number}
   */
  function getUnreadForContact(otherUserId) {
    const entry = (unread.value.dm || []).find((u) => u.other_user_id === otherUserId)
    return entry?.count || 0
  }

  /**
   * Add a message received via SSE to the messages list.
   * @param {Object} msg
   */
  function addIncomingMessage(msg) {
    const exists = messages.value.some((m) => m.id === msg.id || m.id === msg.messageId)
    if (!exists) {
      messages.value = [...messages.value, msg]
    }
  }

  /**
   * Mark a message as deleted (from SSE event).
   * @param {string} messageId
   */
  function markMessageDeleted(messageId) {
    messages.value = messages.value.map((m) =>
      m.id === messageId ? { ...m, deleted: true } : m,
    )
  }

  return {
    messages,
    messagesTotal,
    contacts,
    unread,
    loading,
    activeContactId,
    totalUnread,
    fetchMessages,
    sendMessage,
    forwardMessage,
    deleteMessage,
    fetchUnread,
    resetUnread,
    getUnreadForContact,
    addIncomingMessage,
    markMessageDeleted,
  }
}
