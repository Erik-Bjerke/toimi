/**
 * Group chat composable — group chat operations via `useState`.
 * Uses `$fetch` for API calls to /api/chat/groups endpoints.
 *
 * Validates: Requirements 18.2, 18.4, 18.5, 18.6
 */
export function useGroupChat() {
  const groups = useState('chat-groups', () => [])
  const currentGroup = useState('chat-current-group', () => null)
  const groupMessages = useState('chat-group-messages', () => [])
  const groupMessagesTotal = useState('chat-group-messages-total', () => 0)
  const loading = useState('chat-groups-loading', () => false)

  /**
   * Fetch all groups for the current user.
   * @returns {Promise<void>}
   */
  async function fetchGroups() {
    loading.value = true
    try {
      const data = await $fetch('/api/chat/groups')
      groups.value = data.groups || []
    } finally {
      loading.value = false
    }
  }

  /**
   * Fetch a single group with members.
   * @param {string} groupId
   * @returns {Promise<Object>}
   */
  async function fetchGroup(groupId) {
    const data = await $fetch('/api/chat/groups', { params: { groupId } })
    currentGroup.value = data.group
    return data.group
  }

  /**
   * Create a new group.
   * @param {string} name
   * @param {string[]} memberIds
   * @returns {Promise<Object>}
   */
  async function createGroup(name, memberIds) {
    const data = await $fetch('/api/chat/groups', {
      method: 'POST',
      body: { name, memberIds },
    })
    await fetchGroups()
    return data.group
  }

  /**
   * Update a group (name, add/remove members).
   * @param {Object} params
   * @param {string} params.groupId
   * @param {string} [params.name]
   * @param {string[]} [params.addMemberIds]
   * @param {string[]} [params.removeMemberIds]
   * @returns {Promise<Object>}
   */
  async function updateGroup(params) {
    const data = await $fetch('/api/chat/groups', {
      method: 'POST',
      body: { action: 'update', ...params },
    })
    currentGroup.value = data.group
    await fetchGroups()
    return data.group
  }

  /**
   * Delete a group.
   * @param {string} groupId
   * @returns {Promise<void>}
   */
  async function deleteGroup(groupId) {
    await $fetch('/api/chat/groups', {
      method: 'POST',
      body: { action: 'delete', groupId },
    })
    groups.value = groups.value.filter((g) => g.id !== groupId)
    if (currentGroup.value?.id === groupId) {
      currentGroup.value = null
    }
  }

  /**
   * Fetch messages for a group.
   * @param {string} groupId
   * @param {Object} [opts]
   * @param {number} [opts.limit]
   * @param {number} [opts.offset]
   * @returns {Promise<void>}
   */
  async function fetchGroupMessages(groupId, opts = {}) {
    loading.value = true
    try {
      const data = await $fetch('/api/chat/groups', {
        method: 'POST',
        body: { action: 'getMessages', groupId, ...opts },
      })
      groupMessages.value = data.messages || []
      groupMessagesTotal.value = data.total || 0
    } finally {
      loading.value = false
    }
  }

  /**
   * Send a message to a group.
   * @param {Object} params
   * @param {string} params.groupId
   * @param {string} [params.message]
   * @param {string} [params.fileKey]
   * @param {string} [params.fileName]
   * @param {string} [params.fileType]
   * @returns {Promise<Object>}
   */
  async function sendGroupMessage(params) {
    const data = await $fetch('/api/chat/groups', {
      method: 'POST',
      body: { action: 'sendMessage', ...params },
    })
    if (data.message) {
      groupMessages.value = [...groupMessages.value, data.message]
    }
    return data.message
  }

  /**
   * Delete a group message.
   * @param {string} messageId
   * @returns {Promise<void>}
   */
  async function deleteGroupMessage(messageId) {
    await $fetch('/api/chat/groups', {
      method: 'POST',
      body: { action: 'deleteMessage', messageId },
    })
    groupMessages.value = groupMessages.value.map((m) =>
      m.id === messageId ? { ...m, deleted: true } : m,
    )
  }

  /**
   * Reset unread count for a group.
   * @param {string} groupId
   * @returns {Promise<void>}
   */
  async function resetGroupUnread(groupId) {
    await $fetch('/api/chat/unread', {
      method: 'POST',
      body: { groupId },
    })
  }

  /**
   * Add an incoming group message from SSE.
   * @param {Object} msg
   */
  function addIncomingGroupMessage(msg) {
    const exists = groupMessages.value.some((m) => m.id === msg.id || m.id === msg.messageId)
    if (!exists) {
      groupMessages.value = [...groupMessages.value, msg]
    }
  }

  /**
   * Mark a group message as deleted (from SSE event).
   * @param {string} messageId
   */
  function markGroupMessageDeleted(messageId) {
    groupMessages.value = groupMessages.value.map((m) =>
      m.id === messageId ? { ...m, deleted: true } : m,
    )
  }

  return {
    groups,
    currentGroup,
    groupMessages,
    groupMessagesTotal,
    loading,
    fetchGroups,
    fetchGroup,
    createGroup,
    updateGroup,
    deleteGroup,
    fetchGroupMessages,
    sendGroupMessage,
    deleteGroupMessage,
    resetGroupUnread,
    addIncomingGroupMessage,
    markGroupMessageDeleted,
  }
}
