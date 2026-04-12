<template>
  <!-- Chat disabled state -->
  <div v-if="!chatEnabled && !chatLoading" class="h-[calc(100vh-4rem)] flex items-center justify-center">
    <div class="text-center max-w-md">
      <!-- Admin: show toggle to enable -->
      <template v-if="isAdmin">
        <ChatToggle :enabled="false" :loading="toggling" @toggle="toggleChat" />
      </template>
      <!-- Non-admin: show disabled message -->
      <template v-else>
        <p class="text-2xl font-bold">Chat disabled by company</p>
      </template>
    </div>
  </div>

  <!-- Chat enabled -->
  <div v-else-if="!chatLoading" class="h-[calc(100vh-4rem)] flex">
    <!-- Left panel: Contact list -->
    <div
      class="w-full lg:w-80 lg:min-w-[320px] border-r border-base-300 flex flex-col"
      :class="{ 'hidden lg:flex': activeConversation }"
    >
      <ChatContactList
        :contacts="contacts"
        :groups="chatGroups"
        :unread="unread"
        :selected-id="selectedId"
        :support-threads="supportThreads"
        :is-client="isClient"
        :is-admin="isAdmin"
        :support-enabled="supportChatEnabled"
        @select-dm="selectDm"
        @select-group="selectGroup"
        @select-support="selectSupport"
        @create-group="showGroupManager = true"
      />
    </div>

    <!-- Right panel: Chat window or empty state -->
    <div
      class="flex-1 flex flex-col min-w-0"
      :class="{ 'hidden lg:flex': !activeConversation }"
    >
      <!-- Group manager overlay -->
      <div v-if="showGroupManager" class="p-4">
        <ChatGroupChatManager
          :group="editingGroup"
          :current-user-id="user?.id"
          :existing-members="editingGroupMembers"
          :all-contacts="contacts"
          @save="handleGroupSave"
          @cancel="closeGroupManager"
          @delete-group="handleGroupDelete"
          @remove-member="handleRemoveGroupMember"
        />
      </div>

      <!-- Chat window -->
      <template v-else-if="activeConversation">
        <ChatWindow
          :mode="activeConversation.mode"
          :title="activeConversation.title"
          :subtitle="activeConversation.subtitle"
          :messages="currentMessages"
          :current-user-id="user?.id || ''"
          :has-more="hasMoreMessages"
          :loading="messagesLoading"
          :is-typing="currentTyping"
          :typing-label="currentTypingLabel"
          :member-names="memberNames"
          @send="handleSend"
          @delete-message="handleDelete"
          @forward-message="handleForward"
          @load-more="handleLoadMore"
          @typing="handleTypingInput"
          @back="activeConversation = null"
          @manage-group="openGroupManager"
        />
      </template>

      <!-- Empty state -->
      <div v-else class="flex-1 flex items-center justify-center text-base-content/40">
        <div class="text-center">
          <p class="text-4xl mb-2">💬</p>
          <p>Select a conversation to start chatting</p>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * Unified chat page — DM + group + support.
 * Left panel: ContactList with last message previews, unread badges.
 * Right panel: ChatWindow showing messages for selected conversation.
 * Validates: Requirements 18.1, 18.2, 18.3, 18.4, 18.5, 18.6, 18.7, 18.8, 18.9, 18.10, 18.11
 */
definePageMeta({
  layout: 'default',
  middleware: 'auth',
})

const { user } = useAuth()
const { company, fetchCompany, updateCompany: updateCompanyProfile } = useCompany()
const { isAdmin } = usePermissions()
const {
  messages: dmMessages,
  messagesTotal: dmTotal,
  unread,
  loading: dmLoading,
  activeContactId,
  fetchMessages,
  sendMessage,
  forwardMessage,
  deleteMessage,
  fetchUnread,
  resetUnread,
} = useChat()

const {
  groups: chatGroups,
  currentGroup,
  groupMessages,
  groupMessagesTotal,
  loading: groupLoading,
  fetchGroups,
  fetchGroup,
  createGroup,
  updateGroup,
  deleteGroup,
  fetchGroupMessages,
  sendGroupMessage,
  deleteGroupMessage,
  resetGroupUnread,
} = useGroupChat()

const {
  supportMessages,
  supportMessagesTotal,
  loading: supportLoading,
  fetchSupportMessages,
  sendSupportMessage,
  deleteSupportMessage,
  resetSupportUnread,
} = useSupportChat()

const {
  connected,
  connect,
  disconnect,
  sendTyping,
  isUserTyping,
  getGroupTypingUsers,
  isSupportTyping,
} = useChatRealtime()

const activeConversation = ref(null)
const showGroupManager = ref(false)
const editingGroup = ref(null)
const editingGroupMembers = ref([])
const contacts = ref([])
const supportThreads = ref([])
const messageOffset = ref(0)
const PAGE_SIZE = 50
const chatLoading = ref(true)
const toggling = ref(false)

const chatEnabled = computed(() => company.value?.chat_enabled !== false)
const isClient = computed(() => {
  const { activeMembership } = usePermissions()
  return activeMembership.value?.role === 'client'
})
const supportChatEnabled = computed(() => company.value?.supportChat?.enabled || false)

const selectedId = computed(() => {
  if (!activeConversation.value) return ''
  if (activeConversation.value.mode === 'support' && activeConversation.value.clientUserId) {
    return `support-${activeConversation.value.clientUserId}`
  }
  return activeConversation.value.id || ''
})

const currentMessages = computed(() => {
  if (!activeConversation.value) return []
  if (activeConversation.value.mode === 'dm') return dmMessages.value
  if (activeConversation.value.mode === 'group') return groupMessages.value
  if (activeConversation.value.mode === 'support') return supportMessages.value
  return []
})

const messagesLoading = computed(() => dmLoading.value || groupLoading.value || supportLoading.value)

const hasMoreMessages = computed(() => {
  if (!activeConversation.value) return false
  const mode = activeConversation.value.mode
  if (mode === 'dm') return currentMessages.value.length < dmTotal.value
  if (mode === 'group') return currentMessages.value.length < groupMessagesTotal.value
  if (mode === 'support') return currentMessages.value.length < supportMessagesTotal.value
  return false
})

const currentTyping = computed(() => {
  if (!activeConversation.value) return false
  const mode = activeConversation.value.mode
  if (mode === 'dm') return isUserTyping(activeConversation.value.contactId)
  if (mode === 'group') return getGroupTypingUsers(activeConversation.value.id).length > 0
  if (mode === 'support') return isSupportTyping()
  return false
})

const currentTypingLabel = computed(() => {
  if (!activeConversation.value) return ''
  const mode = activeConversation.value.mode
  if (mode === 'group') {
    const users = getGroupTypingUsers(activeConversation.value.id)
    if (users.length === 1) return `${memberNames.value[users[0]] || 'Someone'} is typing...`
    if (users.length > 1) return `${users.length} people are typing...`
  }
  return 'typing...'
})

const memberNames = computed(() => {
  if (!currentGroup.value?.members) return {}
  const map = {}
  for (const m of currentGroup.value.members) {
    map[m.user_id] = m.user_name || m.name || 'Unknown'
  }
  return map
})

onMounted(async () => {
  try {
    await fetchCompany()
  } finally {
    chatLoading.value = false
  }
  if (!chatEnabled.value) return
  connect()
  await Promise.all([
    fetchUnread(),
    fetchGroups(),
    loadContacts(),
    loadSupportThreads(),
  ])
})

onUnmounted(() => {
  disconnect()
})

async function toggleChat(enabled) {
  toggling.value = true
  try {
    await updateCompanyProfile({ chat_enabled: enabled })
    if (enabled) {
      connect()
      await Promise.all([fetchUnread(), fetchGroups(), loadContacts(), loadSupportThreads()])
    } else {
      disconnect()
      activeConversation.value = null
    }
  } finally {
    toggling.value = false
  }
}

async function loadContacts() {
  try {
    const data = await $fetch('/api/chat/contacts')
    contacts.value = data.contacts || []
  } catch {
    contacts.value = []
  }
}

async function loadSupportThreads() {
  try {
    const data = await $fetch('/api/chat/support-threads')
    supportThreads.value = data.threads || []
  } catch {
    supportThreads.value = []
  }
}

async function selectDm(contact) {
  activeConversation.value = {
    mode: 'dm',
    id: contact.user_id,
    contactId: contact.user_id,
    title: contact.user_name || 'Unknown',
    subtitle: '',
  }
  activeContactId.value = contact.user_id
  messageOffset.value = 0
  showGroupManager.value = false
  await fetchMessages(contact.user_id, { limit: PAGE_SIZE, offset: 0 })
  await resetUnread(contact.user_id)
}

async function selectGroup(group) {
  activeConversation.value = {
    mode: 'group',
    id: group.id,
    title: group.name,
    subtitle: `${group.member_count || '?'} members`,
  }
  activeContactId.value = null
  messageOffset.value = 0
  showGroupManager.value = false
  await fetchGroup(group.id)
  await fetchGroupMessages(group.id, { limit: PAGE_SIZE, offset: 0 })
  await resetGroupUnread(group.id)
}

async function selectSupport(client) {
  const { activeMembership } = usePermissions()
  const isClientRole = activeMembership.value?.role === 'client'
  const clientUserId = isClientRole ? user.value?.id : (client?.client_user_id || client?.user_id || client?.id || null)
  const clientName = isClientRole ? 'Support' : (client?.client_name || client?.user_name || client?.name || 'Support')

  activeConversation.value = {
    mode: 'support',
    id: clientUserId ? `support-${clientUserId}` : 'support',
    title: clientName,
    subtitle: isClientRole ? 'Get help from the team' : 'Support thread',
    clientUserId,
  }
  activeContactId.value = null
  messageOffset.value = 0
  showGroupManager.value = false
  const fetchOpts = { limit: PAGE_SIZE, offset: 0 }
  if (clientUserId) fetchOpts.clientUserId = clientUserId
  await fetchSupportMessages(fetchOpts)
  await resetSupportUnread()
}

async function handleSend(payload) {
  if (!activeConversation.value) return
  const mode = activeConversation.value.mode

  if (mode === 'dm') {
    await sendMessage({
      toUserId: activeConversation.value.contactId,
      ...payload,
    })
  } else if (mode === 'group') {
    await sendGroupMessage({
      groupId: activeConversation.value.id,
      ...payload,
    })
  } else if (mode === 'support') {
    // Staff/admin must specify which client's thread they're replying to
    const clientId = activeConversation.value.clientUserId
    await sendSupportMessage(clientId ? { ...payload, clientUserId: clientId } : payload)
  }
}

async function handleDelete(messageId) {
  if (!activeConversation.value) return
  const mode = activeConversation.value.mode

  if (mode === 'dm') await deleteMessage(messageId)
  else if (mode === 'group') await deleteGroupMessage(messageId)
  else if (mode === 'support') await deleteSupportMessage(messageId)
}

async function handleForward(message) {
  // Simple forward: prompt for recipient (could be enhanced with a modal)
  const toUserId = prompt('Enter user ID to forward to:')
  if (!toUserId) return
  await forwardMessage(toUserId, message.id, message.message)
}

async function handleLoadMore() {
  if (!activeConversation.value) return
  messageOffset.value += PAGE_SIZE
  const mode = activeConversation.value.mode

  if (mode === 'dm') {
    await fetchMessages(activeConversation.value.contactId, {
      limit: PAGE_SIZE,
      offset: messageOffset.value,
    })
  } else if (mode === 'group') {
    await fetchGroupMessages(activeConversation.value.id, {
      limit: PAGE_SIZE,
      offset: messageOffset.value,
    })
  } else if (mode === 'support') {
    const fetchOpts = { limit: PAGE_SIZE, offset: messageOffset.value }
    if (activeConversation.value.clientUserId) fetchOpts.clientUserId = activeConversation.value.clientUserId
    await fetchSupportMessages(fetchOpts)
  }
}

function handleTypingInput(isTyping) {
  if (!activeConversation.value) return
  const mode = activeConversation.value.mode

  const params = { isTyping }
  if (mode === 'dm') params.toUserId = activeConversation.value.contactId
  else if (mode === 'group') params.groupId = activeConversation.value.id
  else if (mode === 'support') params.support = true

  sendTyping(params)
}

function openGroupManager() {
  if (!currentGroup.value) return
  editingGroup.value = currentGroup.value
  editingGroupMembers.value = currentGroup.value.members || []
  showGroupManager.value = true
}

function closeGroupManager() {
  showGroupManager.value = false
  editingGroup.value = null
  editingGroupMembers.value = []
}

async function handleGroupSave(payload) {
  if (editingGroup.value) {
    await updateGroup({
      groupId: editingGroup.value.id,
      name: payload.name,
      addMemberIds: payload.memberIds,
    })
  } else {
    await createGroup(payload.name, payload.memberIds)
  }
  closeGroupManager()
  await fetchGroups()
}

async function handleGroupDelete() {
  if (!editingGroup.value) return
  await deleteGroup(editingGroup.value.id)
  closeGroupManager()
  activeConversation.value = null
}

async function handleRemoveGroupMember(userId) {
  if (!editingGroup.value) return
  await updateGroup({
    groupId: editingGroup.value.id,
    removeMemberIds: [userId],
  })
  editingGroupMembers.value = editingGroupMembers.value.filter((m) => m.user_id !== userId)
}
</script>
