/**
 * Support chat composable — support chat operations via `useState`.
 * Uses `$fetch` for API calls to /api/chat/support endpoints.
 *
 * Validates: Requirements 18.3, 18.4, 18.10
 */
export function useSupportChat() {
  const supportMessages = useState('chat-support-messages', () => [])
  const supportMessagesTotal = useState('chat-support-messages-total', () => 0)
  const loading = useState('chat-support-loading', () => false)

  /**
   * Fetch support chat messages.
   * @param {Object} [opts]
   * @param {string} [opts.clientUserId] — admin/staff can view a specific client's thread
   * @param {number} [opts.limit]
   * @param {number} [opts.offset]
   * @returns {Promise<void>}
   */
  async function fetchSupportMessages(opts = {}) {
    loading.value = true
    try {
      const data = await $fetch('/api/chat/support', { params: opts })
      supportMessages.value = data.messages || []
      supportMessagesTotal.value = data.total || 0
    } finally {
      loading.value = false
    }
  }

  /**
   * Send a support chat message.
   * @param {Object} params
   * @param {string} [params.message]
   * @param {string} [params.fileKey]
   * @param {string} [params.fileName]
   * @param {string} [params.fileType]
   * @param {string} [params.clientUserId] — required for staff/admin
   * @returns {Promise<Object>}
   */
  async function sendSupportMessage(params) {
    const data = await $fetch('/api/chat/support', {
      method: 'POST',
      body: params,
    })
    if (data.message) {
      supportMessages.value = [...supportMessages.value, data.message]
    }
    return data.message
  }

  /**
   * Delete a support message.
   * @param {string} messageId
   * @returns {Promise<void>}
   */
  async function deleteSupportMessage(messageId) {
    await $fetch('/api/chat/support', {
      method: 'POST',
      body: { action: 'delete', messageId },
    })
    supportMessages.value = supportMessages.value.map((m) =>
      m.id === messageId ? { ...m, deleted: true } : m,
    )
  }

  /**
   * Reset support unread count.
   * @returns {Promise<void>}
   */
  async function resetSupportUnread() {
    await $fetch('/api/chat/unread', {
      method: 'POST',
      body: { support: true },
    })
  }

  /**
   * Add an incoming support message from SSE.
   * @param {Object} msg
   */
  function addIncomingSupportMessage(msg) {
    const exists = supportMessages.value.some((m) => m.id === msg.id || m.id === msg.messageId)
    if (!exists) {
      supportMessages.value = [...supportMessages.value, msg]
    }
  }

  /**
   * Mark a support message as deleted (from SSE event).
   * @param {string} messageId
   */
  function markSupportMessageDeleted(messageId) {
    supportMessages.value = supportMessages.value.map((m) =>
      m.id === messageId ? { ...m, deleted: true } : m,
    )
  }

  return {
    supportMessages,
    supportMessagesTotal,
    loading,
    fetchSupportMessages,
    sendSupportMessage,
    deleteSupportMessage,
    resetSupportUnread,
    addIncomingSupportMessage,
    markSupportMessageDeleted,
  }
}
