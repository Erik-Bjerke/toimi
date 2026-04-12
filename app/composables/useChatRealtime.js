/**
 * Chat realtime composable — SSE/EventSource connection, typing indicators,
 * unread updates. Merged from 3 old hooks into a single composable.
 *
 * Manages a single EventSource connection to /api/chat/stream.
 * Receives events: message, typing, message_deleted.
 * Updates reactive state in useChat/useGroupChat/useSupportChat when events arrive.
 * Handles reconnection on disconnect.
 *
 * Validates: Requirements 18.1, 18.7, 18.4
 */
export function useChatRealtime() {
  const connected = useState('chat-realtime-connected', () => false)
  const typingUsers = useState('chat-typing-users', () => ({}))

  let eventSource = null
  let reconnectTimer = null
  let typingTimers = {}
  const RECONNECT_DELAY = 3000
  const TYPING_TIMEOUT = 4000

  /**
   * Connect to the SSE stream.
   * Should be called once when the chat page mounts.
   */
  function connect() {
    if (eventSource) return

    try {
      const { activeMembership } = usePermissions()
      const companyId = activeMembership.value?.company_id || ''
      eventSource = new EventSource(`/api/chat/stream?companyId=${encodeURIComponent(companyId)}`)

      eventSource.addEventListener('connected', () => {
        connected.value = true
        clearTimeout(reconnectTimer)
      })

      eventSource.addEventListener('message', (e) => {
        handleMessageEvent(JSON.parse(e.data))
      })

      eventSource.addEventListener('typing', (e) => {
        handleTypingEvent(JSON.parse(e.data))
      })

      eventSource.addEventListener('message_deleted', (e) => {
        handleDeleteEvent(JSON.parse(e.data))
      })

      eventSource.onerror = () => {
        connected.value = false
        cleanup()
        scheduleReconnect()
      }
    } catch {
      scheduleReconnect()
    }
  }

  /**
   * Disconnect from the SSE stream.
   * Should be called when the chat page unmounts.
   */
  function disconnect() {
    cleanup()
    clearTimeout(reconnectTimer)
    connected.value = false
    typingUsers.value = {}
    Object.values(typingTimers).forEach(clearTimeout)
    typingTimers = {}
  }

  /** @private */
  function cleanup() {
    if (eventSource) {
      eventSource.close()
      eventSource = null
    }
  }

  /** @private */
  function scheduleReconnect() {
    clearTimeout(reconnectTimer)
    reconnectTimer = setTimeout(() => connect(), RECONNECT_DELAY)
  }

  /**
   * Handle incoming message events from SSE.
   * Routes to the appropriate composable based on message type.
   * @param {Object} data
   * @private
   */
  function handleMessageEvent(data) {
    const { addIncomingMessage, fetchUnread, activeContactId } = useChat()
    const { addIncomingGroupMessage, currentGroup } = useGroupChat()
    const { addIncomingSupportMessage } = useSupportChat()

    if (data.type === 'dm') {
      // If viewing this conversation, add message directly
      const contactId = activeContactId.value
      if (contactId && (data.fromUserId === contactId || data.toUserId === contactId)) {
        addIncomingMessage(data)
      }
      // Always refresh unread counts
      fetchUnread()
    } else if (data.type === 'group') {
      // If viewing this group, add message directly
      if (currentGroup.value?.id === data.groupId) {
        addIncomingGroupMessage(data)
      }
      fetchUnread()
    } else if (data.type === 'support') {
      addIncomingSupportMessage(data)
      fetchUnread()
    }
  }

  /**
   * Handle typing indicator events from SSE.
   * @param {Object} data
   * @private
   */
  function handleTypingEvent(data) {
    const { userId, toUserId, groupId, support, isTyping } = data
    let key = ''

    if (toUserId) {
      key = `dm:${userId}`
    } else if (groupId) {
      key = `group:${groupId}:${userId}`
    } else if (support) {
      key = `support:${userId}`
    }

    if (!key) return

    if (isTyping) {
      typingUsers.value = { ...typingUsers.value, [key]: { userId, groupId, support, timestamp: Date.now() } }
      // Auto-clear after timeout
      clearTimeout(typingTimers[key])
      typingTimers[key] = setTimeout(() => {
        const updated = { ...typingUsers.value }
        delete updated[key]
        typingUsers.value = updated
        delete typingTimers[key]
      }, TYPING_TIMEOUT)
    } else {
      const updated = { ...typingUsers.value }
      delete updated[key]
      typingUsers.value = updated
      clearTimeout(typingTimers[key])
      delete typingTimers[key]
    }
  }

  /**
   * Handle message deletion events from SSE.
   * @param {Object} data
   * @private
   */
  function handleDeleteEvent(data) {
    const { markMessageDeleted } = useChat()
    const { markGroupMessageDeleted } = useGroupChat()
    const { markSupportMessageDeleted } = useSupportChat()

    if (data.type === 'dm') {
      markMessageDeleted(data.messageId)
    } else if (data.type === 'group') {
      markGroupMessageDeleted(data.messageId)
    } else if (data.type === 'support') {
      markSupportMessageDeleted(data.messageId)
    }
  }

  /**
   * Send a typing indicator to the server.
   * @param {Object} params
   * @param {string} [params.toUserId] — for DM
   * @param {string} [params.groupId] — for group
   * @param {boolean} [params.support] — for support
   * @param {boolean} params.isTyping
   * @returns {Promise<void>}
   */
  async function sendTyping(params) {
    try {
      await $fetch('/api/chat/typing', {
        method: 'POST',
        body: params,
      })
    } catch {
      // Typing indicators are best-effort
    }
  }

  /**
   * Get typing users for a DM conversation.
   * @param {string} userId — the other user's ID
   * @returns {boolean}
   */
  function isUserTyping(userId) {
    return !!typingUsers.value[`dm:${userId}`]
  }

  /**
   * Get typing users for a group.
   * @param {string} groupId
   * @returns {string[]} — array of user IDs currently typing
   */
  function getGroupTypingUsers(groupId) {
    return Object.entries(typingUsers.value)
      .filter(([key]) => key.startsWith(`group:${groupId}:`))
      .map(([, val]) => val.userId)
  }

  /**
   * Check if anyone is typing in support chat.
   * @returns {boolean}
   */
  function isSupportTyping() {
    return Object.keys(typingUsers.value).some((key) => key.startsWith('support:'))
  }

  return {
    connected,
    typingUsers,
    connect,
    disconnect,
    sendTyping,
    isUserTyping,
    getGroupTypingUsers,
    isSupportTyping,
  }
}
