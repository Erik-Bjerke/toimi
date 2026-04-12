<template>
  <div class="card card-border bg-base-100 shadow-sm">
    <div class="card-body p-4 space-y-4">
      <h3 class="card-title text-base">{{ isEditing ? 'Edit Group' : 'New Group' }}</h3>

      <!-- Group name -->
      <div class="flex flex-col">
        <label class="label"><span class="text-sm">Name</span></label>
        <input v-model="groupName" type="text" class="input-sm" placeholder="Enter group name" />
      </div>

      <!-- Type selector (create mode only) -->
      <div v-if="!isEditing" class="flex flex-col">
        <label class="label"><span class="text-sm">Type</span></label>
        <div class="flex gap-2">
          <button
            class="btn btn-sm flex-1"
            :class="groupType === 'group' ? 'btn-primary' : 'btn-outline'"
            @click="groupType = 'group'"
          >
            👥 Group
          </button>
          <button
            class="btn btn-sm flex-1"
            :class="groupType === 'broadcast' ? 'btn-warning' : 'btn-outline'"
            @click="groupType = 'broadcast'"
          >
            📢 Broadcast
          </button>
        </div>
        <p class="text-xs text-base-content/60 mt-1">
          {{ groupType === 'broadcast' ? 'Only admins can send messages in a broadcast channel.' : 'All members can send messages.' }}
        </p>
      </div>

      <!-- Member search -->
      <div class="flex flex-col">
        <label class="label"><span class="text-sm">Add Members</span></label>
        <input v-model="memberSearch" type="text" class="input-sm" placeholder="Search staff and clients..." />
      </div>

      <!-- Search results -->
      <div v-if="filteredSearchResults.length" class="max-h-40 overflow-y-auto border border-base-300 rounded-lg">
        <button
          v-for="user in filteredSearchResults"
          :key="user.user_id"
          class="w-full flex items-center justify-between gap-2 px-3 py-1.5 hover:bg-base-200 text-left text-sm"
          @click="addMember(user)"
        >
          <span>{{ user.user_name }}</span>
          <span class="badge badge-xs" :class="user.tab === 'clients' ? 'badge-info' : 'badge-ghost'">{{ user.tab === 'clients' ? 'Client' : 'Staff' }}</span>
        </button>
      </div>

      <!-- Selected members -->
      <div v-if="selectedMembers.length" class="space-y-1">
        <label class="label"><span class="text-sm">Members ({{ selectedMembers.length }})</span></label>
        <div class="flex flex-wrap gap-1">
          <span v-for="member in selectedMembers" :key="member.user_id" class="badge badge-sm gap-1">
            {{ member.user_name }}
            <button class="text-xs" @click="removeMember(member.user_id)">✕</button>
          </span>
        </div>
      </div>

      <!-- Existing members (edit mode) -->
      <div v-if="isEditing && existingMembers.length" class="space-y-1">
        <label class="label"><span class="text-sm">Current Members</span></label>
        <div class="flex flex-wrap gap-1">
          <span v-for="member in existingMembers" :key="member.user_id" class="badge badge-sm badge-outline gap-1">
            {{ member.user_name || member.name }}
            <button v-if="member.user_id !== currentUserId" class="text-xs" @click="$emit('removeMember', member.user_id)">✕</button>
          </span>
        </div>
      </div>

      <!-- Actions -->
      <div class="card-actions justify-end pt-2">
        <button class="btn btn-ghost btn-sm" @click="$emit('cancel')">Cancel</button>
        <button v-if="isEditing" class="btn btn-error btn-sm btn-outline" @click="$emit('deleteGroup')">Delete</button>
        <button class="btn btn-primary btn-sm" :disabled="!canSave" @click="handleSave">
          {{ isEditing ? 'Update' : 'Create' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
const props = defineProps({
  group: { type: Object, default: null },
  currentUserId: { type: String, default: '' },
  existingMembers: { type: Array, default: () => [] },
  /** All available contacts from the chat contacts endpoint */
  allContacts: { type: Array, default: () => [] },
})

const emit = defineEmits(['save', 'cancel', 'deleteGroup', 'removeMember'])

const groupName = ref(props.group?.name || '')
const groupType = ref(props.group?.type || 'group')
const memberSearch = ref('')
const selectedMembers = ref([])

const isEditing = computed(() => !!props.group)

const canSave = computed(() => {
  if (!groupName.value.trim()) return false
  if (!isEditing.value && selectedMembers.value.length === 0) return false
  return true
})

// Filter contacts by search query, excluding already selected and existing members
const filteredSearchResults = computed(() => {
  if (!memberSearch.value.trim()) return []
  const q = memberSearch.value.toLowerCase()
  const selectedIds = new Set(selectedMembers.value.map((m) => m.user_id))
  const existingIds = new Set(props.existingMembers.map((m) => m.user_id))
  return props.allContacts.filter((c) =>
    (c.user_name || '').toLowerCase().includes(q)
    && !selectedIds.has(c.user_id)
    && !existingIds.has(c.user_id)
    && c.user_id !== props.currentUserId,
  )
})

function addMember(user) {
  if (selectedMembers.value.some((m) => m.user_id === user.user_id)) return
  selectedMembers.value = [...selectedMembers.value, { user_id: user.user_id, user_name: user.user_name }]
  memberSearch.value = ''
}

function removeMember(userId) {
  selectedMembers.value = selectedMembers.value.filter((m) => m.user_id !== userId)
}

function handleSave() {
  if (!canSave.value) return
  emit('save', {
    name: groupName.value.trim(),
    type: groupType.value,
    memberIds: selectedMembers.value.map((m) => m.user_id),
  })
}
</script>
