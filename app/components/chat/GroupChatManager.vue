<template>
  <div class="card card-bordered bg-base-100 shadow-sm">
    <div class="card-body p-4 space-y-4">
      <h3 class="card-title text-base">{{ isEditing ? 'Edit Group' : 'New Group' }}</h3>

      <!-- Group name -->
      <div class="form-control">
        <label class="label"><span class="label-text">Group Name</span></label>
        <input
          v-model="groupName"
          type="text"
          class="input input-bordered input-sm"
          placeholder="Enter group name"
        />
      </div>

      <!-- Member search -->
      <div class="form-control">
        <label class="label"><span class="label-text">Add Members</span></label>
        <input
          v-model="memberSearch"
          type="text"
          class="input input-bordered input-sm"
          placeholder="Search users..."
          @input="onSearchInput"
        />
      </div>

      <!-- Search results -->
      <div v-if="searchResults.length" class="max-h-32 overflow-y-auto border border-base-300 rounded-lg">
        <button
          v-for="user in searchResults"
          :key="user.id || user.user_id"
          class="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-base-200 text-left text-sm"
          @click="addMember(user)"
        >
          <span>{{ user.user_name || user.name }}</span>
          <span class="text-xs text-base-content/50">{{ user.user_phone || user.phone }}</span>
        </button>
      </div>

      <!-- Selected members -->
      <div v-if="selectedMembers.length" class="space-y-1">
        <label class="label"><span class="label-text text-sm">Members ({{ selectedMembers.length }})</span></label>
        <div class="flex flex-wrap gap-1">
          <span
            v-for="member in selectedMembers"
            :key="member.id"
            class="badge badge-sm gap-1"
          >
            {{ member.user_name || member.name }}
            <button class="text-xs" @click="removeMember(member.id)">✕</button>
          </span>
        </div>
      </div>

      <!-- Existing members (edit mode) -->
      <div v-if="isEditing && existingMembers.length" class="space-y-1">
        <label class="label"><span class="label-text text-sm">Current Members</span></label>
        <div class="flex flex-wrap gap-1">
          <span
            v-for="member in existingMembers"
            :key="member.user_id"
            class="badge badge-sm badge-outline gap-1"
          >
            {{ member.user_name || member.name }}
            <button
              v-if="member.user_id !== currentUserId"
              class="text-xs"
              @click="$emit('removeMember', member.user_id)"
            >
              ✕
            </button>
          </span>
        </div>
      </div>

      <!-- Actions -->
      <div class="card-actions justify-end pt-2">
        <button class="btn btn-ghost btn-sm" @click="$emit('cancel')">Cancel</button>
        <button
          v-if="isEditing"
          class="btn btn-error btn-sm btn-outline"
          @click="$emit('deleteGroup')"
        >
          Delete Group
        </button>
        <button
          class="btn btn-primary btn-sm"
          :disabled="!canSave"
          @click="handleSave"
        >
          {{ isEditing ? 'Update' : 'Create' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * GroupChatManager — group creation and management.
 * Validates: Requirements 18.2
 */
const props = defineProps({
  /** Group being edited (null for create mode) */
  group: { type: Object, default: null },
  /** Current user ID */
  currentUserId: { type: String, default: '' },
  /** Existing group members (edit mode) */
  existingMembers: { type: Array, default: () => [] },
})

const emit = defineEmits(['save', 'cancel', 'deleteGroup', 'removeMember'])

const { searchClients, searchResults: clientSearchResults } = useClients()

const groupName = ref(props.group?.name || '')
const memberSearch = ref('')
const selectedMembers = ref([])
const searchResults = ref([])

let searchTimer = null

const isEditing = computed(() => !!props.group)

const canSave = computed(() => {
  if (!groupName.value.trim()) return false
  if (!isEditing.value && selectedMembers.value.length === 0) return false
  return true
})

function onSearchInput() {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(async () => {
    if (!memberSearch.value.trim()) {
      searchResults.value = []
      return
    }
    await searchClients(memberSearch.value, { limit: 10 })
    // Filter out already selected members
    const selectedIds = new Set(selectedMembers.value.map((m) => m.id))
    searchResults.value = (clientSearchResults.value || []).filter(
      (u) => !selectedIds.has(u.id) && !selectedIds.has(u.user_id),
    )
  }, 300)
}

function addMember(user) {
  const id = user.id || user.user_id
  if (selectedMembers.value.some((m) => m.id === id)) return
  selectedMembers.value = [...selectedMembers.value, { id, user_name: user.user_name || user.name, name: user.name }]
  memberSearch.value = ''
  searchResults.value = []
}

function removeMember(id) {
  selectedMembers.value = selectedMembers.value.filter((m) => m.id !== id)
}

function handleSave() {
  if (!canSave.value) return
  emit('save', {
    name: groupName.value.trim(),
    memberIds: selectedMembers.value.map((m) => m.id),
  })
}
</script>
