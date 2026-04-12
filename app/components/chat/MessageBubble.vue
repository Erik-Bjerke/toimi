<template>
  <div class="chat" :class="isMine ? 'chat-end' : 'chat-start'">
    <div class="chat-header text-xs text-base-content/50 mb-1">
      <span v-if="!isMine && senderName">{{ senderName }}</span>
      <time class="ml-2">{{ formattedTime }}</time>
    </div>

    <div
      class="chat-bubble max-w-xs sm:max-w-sm md:max-w-md break-words"
      :class="bubbleClass"
    >
      <!-- Deleted message -->
      <template v-if="message.deleted">
        <span class="italic text-base-content/40">Message deleted</span>
      </template>

      <!-- Forwarded label -->
      <div v-if="message.forwarded_from && !message.deleted" class="text-xs opacity-60 mb-1 italic">
        Forwarded
      </div>

      <!-- File attachment -->
      <div v-if="message.file_key && !message.deleted" class="mb-1">
        <div v-if="isImage" class="cursor-pointer" @click="$emit('viewFile', message)">
          <img :src="fileUrl || '#'" :alt="message.file_name" class="rounded max-h-48 object-cover" />
        </div>
        <a
          v-else
          :href="fileUrl || '#'"
          target="_blank"
          class="link link-hover flex items-center gap-1 text-sm"
          @click.prevent="$emit('downloadFile', message)"
        >
          <span>📎</span>
          <span class="truncate max-w-[200px]">{{ message.file_name || 'Attachment' }}</span>
        </a>
      </div>

      <!-- Text content -->
      <p v-if="message.message && !message.deleted">{{ message.message }}</p>
    </div>

    <!-- Actions -->
    <div v-if="!message.deleted" class="chat-footer mt-1">
      <div class="dropdown dropdown-top" :class="isMine ? 'dropdown-end' : 'dropdown-start'">
        <label tabindex="0" class="btn btn-ghost btn-xs opacity-0 group-hover:opacity-100 transition-opacity">⋯</label>
        <ul tabindex="0" class="dropdown-content menu menu-xs bg-base-200 rounded-box shadow-lg z-10 w-36">
          <li v-if="isMine">
            <button @click="$emit('delete', message.id)">Delete</button>
          </li>
          <li>
            <button @click="$emit('forward', message)">Forward</button>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * MessageBubble — displays a single chat message with DaisyUI chat bubble styling.
 * Supports text, file attachments, forwarded messages, and deleted state.
 * Validates: Requirements 18.1, 18.5, 18.6
 */
const props = defineProps({
  /** The message object */
  message: { type: Object, required: true },
  /** Current user ID to determine bubble alignment */
  currentUserId: { type: String, required: true },
  /** Sender display name (for incoming messages) */
  senderName: { type: String, default: '' },
  /** Pre-resolved file URL for attachments */
  fileUrl: { type: String, default: '' },
})

defineEmits(['delete', 'forward', 'viewFile', 'downloadFile'])

const isMine = computed(() => props.message.from_user_id === props.currentUserId)

const bubbleClass = computed(() => {
  if (props.message.deleted) return 'chat-bubble-ghost'
  return isMine.value ? 'chat-bubble-primary' : ''
})

const isImage = computed(() => {
  const type = props.message.file_type || ''
  return type.startsWith('image/')
})

const formattedTime = computed(() => {
  if (!props.message.created_at) return ''
  const d = new Date(props.message.created_at)
  return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
})
</script>
