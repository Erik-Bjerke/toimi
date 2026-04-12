<template>
  <div class="flex flex-col h-full">
    <!-- Header -->
    <div class="flex items-center gap-3 px-4 py-3 border-b border-base-300 bg-base-100">
      <button class="btn btn-ghost btn-sm lg:hidden" @click="$emit('back')">←</button>
      <div class="avatar placeholder">
        <div
          class="w-9 h-9 rounded-full flex items-center justify-center text-sm"
          :class="mode === 'support' ? 'bg-success/20 text-success' : mode === 'group' ? 'bg-primary/20 text-primary' : 'bg-base-300 text-base-content'"
        >
          <span v-if="mode === 'support'">🛟</span>
          <span v-else>{{ headerInitial }}</span>
        </div>
      </div>
      <div class="flex-1 min-w-0">
        <h3 class="font-medium text-sm truncate">{{ title }}</h3>
        <p v-if="subtitle" class="text-xs text-base-content/50">{{ subtitle }}</p>
      </div>
      <div v-if="mode === 'group'" class="dropdown dropdown-end">
        <label tabindex="0" class="btn btn-ghost btn-sm">⚙</label>
        <ul tabindex="0" class="dropdown-content menu menu-sm bg-base-200 rounded-box shadow-lg z-10 w-40">
          <li><button @click="$emit('manageGroup')">Manage Group</button></li>
        </ul>
      </div>
    </div>

    <!-- Messages area -->
    <div ref="messagesContainer" class="flex-1 overflow-y-auto p-4 space-y-1">
      <!-- Load more -->
      <div v-if="hasMore" class="text-center py-2">
        <button class="btn btn-ghost btn-xs" :disabled="loading" @click="$emit('loadMore')">
          Load earlier messages
        </button>
      </div>

      <ChatMessageBubble
        v-for="msg in messages"
        :key="msg.id"
        :message="msg"
        :current-user-id="currentUserId"
        :sender-name="getSenderName(msg)"
        :file-url="fileUrls[msg.file_key] || ''"
        @delete="$emit('deleteMessage', $event)"
        @forward="$emit('forwardMessage', $event)"
        @download-file="handleDownloadFile"
      />

      <!-- Typing indicator -->
      <ChatTypingIndicator :visible="isTyping" :label="typingLabel" />

      <!-- Scroll anchor -->
      <div ref="scrollAnchor" />
    </div>

    <!-- Input area -->
    <div class="border-t border-base-300 p-3">
      <!-- File preview -->
      <div v-if="pendingFile" class="flex items-center gap-2 mb-2 p-2 bg-base-200 rounded-lg">
        <span>📎</span>
        <span class="text-sm truncate flex-1">{{ pendingFile.name }}</span>
        <button class="btn btn-ghost btn-xs" @click="pendingFile = null">✕</button>
      </div>

      <div class="flex items-end gap-2">
        <!-- File attach button -->
        <label class="btn btn-ghost btn-sm btn-circle cursor-pointer">
          <span>📎</span>
          <input
            ref="fileInput"
            type="file"
            class="hidden"
            @change="onFileSelected"
          />
        </label>

        <!-- Message input -->
        <textarea
          ref="messageInput"
          v-model="messageText"
          class="textarea textarea-bordered flex-1 min-h-[40px] max-h-32 resize-none text-sm"
          placeholder="Type a message..."
          rows="1"
          @keydown.enter.exact.prevent="handleSend"
          @input="handleTyping"
        />

        <!-- Send button -->
        <button
          class="btn btn-primary btn-sm"
          :disabled="!canSend || sending"
          @click="handleSend"
        >
          <span v-if="sending" class="loading loading-spinner loading-xs" />
          <span v-else>Send</span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * ChatWindow — merged from 4 old components (window + messages list + input + header).
 * Handles message display, input, file attachments, and typing indicators.
 * Validates: Requirements 18.1, 18.5, 18.6, 18.7
 */
const props = defineProps({
  /** Chat mode: 'dm', 'group', or 'support' */
  mode: { type: String, default: 'dm' },
  /** Conversation title */
  title: { type: String, default: '' },
  /** Subtitle (e.g. "online", member count) */
  subtitle: { type: String, default: '' },
  /** Messages array */
  messages: { type: Array, default: () => [] },
  /** Current user ID */
  currentUserId: { type: String, required: true },
  /** Whether more messages can be loaded */
  hasMore: { type: Boolean, default: false },
  /** Loading state */
  loading: { type: Boolean, default: false },
  /** Whether someone is typing */
  isTyping: { type: Boolean, default: false },
  /** Typing indicator label */
  typingLabel: { type: String, default: 'typing...' },
  /** Map of userId -> display name for group/support messages */
  memberNames: { type: Object, default: () => ({}) },
})

const emit = defineEmits([
  'send', 'deleteMessage', 'forwardMessage', 'loadMore',
  'typing', 'back', 'manageGroup', 'attachFile',
])

const messageText = ref('')
const pendingFile = ref(null)
const sending = ref(false)
const fileUrls = ref({})
const messagesContainer = ref(null)
const scrollAnchor = ref(null)
const messageInput = ref(null)
const fileInput = ref(null)

let typingTimer = null

const { uploadFile, downloadFile } = useFiles()

const headerInitial = computed(() => {
  if (props.mode === 'support') return '🛟'
  return (props.title || '?')[0].toUpperCase()
})

const canSend = computed(() => {
  return messageText.value.trim().length > 0 || pendingFile.value
})

/** Scroll to bottom when messages change */
watch(() => props.messages.length, () => {
  nextTick(() => {
    scrollAnchor.value?.scrollIntoView({ behavior: 'smooth' })
  })
})

onMounted(() => {
  nextTick(() => {
    scrollAnchor.value?.scrollIntoView()
  })
})

function getSenderName(msg) {
  if (msg.from_user_id === props.currentUserId) return ''
  return props.memberNames[msg.from_user_id] || msg.from_user_name || ''
}

function onFileSelected(e) {
  const file = e.target.files?.[0]
  if (file) {
    pendingFile.value = file
  }
  if (fileInput.value) fileInput.value.value = ''
}

function handleTyping() {
  clearTimeout(typingTimer)
  emit('typing', true)
  typingTimer = setTimeout(() => emit('typing', false), 2000)
}

async function handleSend() {
  if (!canSend.value || sending.value) return

  sending.value = true
  try {
    let fileKey, fileName, fileType
    if (pendingFile.value) {
      const result = await uploadFile({
        file: pendingFile.value,
        entityType: 'chat_attachment',
      })
      fileKey = result.objectKey
      fileName = pendingFile.value.name
      fileType = pendingFile.value.type
    }

    emit('send', {
      message: messageText.value.trim() || undefined,
      fileKey,
      fileName,
      fileType,
    })

    messageText.value = ''
    pendingFile.value = null
    emit('typing', false)
    clearTimeout(typingTimer)
  } finally {
    sending.value = false
  }
}

async function handleDownloadFile(msg) {
  if (!msg.file_key) return
  try {
    const url = await downloadFile(msg.file_key)
    window.open(url, '_blank')
  } catch {
    // Download failed silently
  }
}
</script>
