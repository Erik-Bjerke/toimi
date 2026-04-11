<template>
  <div class="space-y-4">
    <div class="flex items-center justify-between">
      <h3 class="text-lg font-semibold">Client Groups</h3>
      <button type="button" class="btn btn-primary btn-sm" @click="showCreateForm = !showCreateForm">
        {{ showCreateForm ? 'Cancel' : '+ New Group' }}
      </button>
    </div>

    <!-- Create form -->
    <div v-if="showCreateForm" class="card card-bordered bg-base-200 p-4 space-y-3">
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div class="form-control">
          <label class="label"><span class="label-text">Group name</span></label>
          <input v-model="newGroup.name" type="text" class="input input-bordered input-sm w-full" placeholder="Group name" />
        </div>
        <div class="form-control">
          <label class="label"><span class="label-text">Color</span></label>
          <input v-model="newGroup.color" type="color" class="input input-bordered input-sm w-16 h-8 p-1 cursor-pointer" />
        </div>
      </div>
      <button type="button" class="btn btn-primary btn-sm" :disabled="!newGroup.name" @click="handleCreate">
        Create Group
      </button>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="flex justify-center py-4">
      <span class="loading loading-spinner loading-md" />
    </div>

    <!-- Groups list -->
    <div v-else-if="groups.length === 0" class="text-center py-6 text-base-content/50">
      <p>No groups yet.</p>
    </div>

    <div v-else class="space-y-2">
      <div
        v-for="group in groups"
        :key="group.id"
        class="card card-bordered bg-base-100 shadow-sm"
      >
        <div class="card-body p-3 flex-row items-center gap-3">
          <div
            class="w-4 h-4 rounded-full flex-shrink-0"
            :style="{ backgroundColor: group.color || '#94a3b8' }"
          />
          <template v-if="editingId === group.id">
            <input
              v-model="editForm.name"
              type="text"
              class="input input-bordered input-sm flex-1"
            />
            <input
              v-model="editForm.color"
              type="color"
              class="input input-bordered input-sm w-10 h-8 p-1 cursor-pointer"
            />
            <button type="button" class="btn btn-success btn-xs" @click="handleUpdate(group.id)">Save</button>
            <button type="button" class="btn btn-ghost btn-xs" @click="editingId = null">Cancel</button>
          </template>
          <template v-else>
            <NuxtLink :to="`/groups/${group.id}`" class="flex-1 font-medium hover:underline">
              {{ group.name }}
            </NuxtLink>
            <span v-if="group.member_count != null" class="badge badge-sm badge-ghost">
              {{ group.member_count }} members
            </span>
            <button type="button" class="btn btn-ghost btn-xs" @click="startEdit(group)">Edit</button>
            <button type="button" class="btn btn-error btn-ghost btn-xs" @click="handleDelete(group)">Delete</button>
          </template>
        </div>
      </div>
    </div>

    <div v-if="error" class="alert alert-error mt-2">
      <span>{{ error }}</span>
    </div>
  </div>
</template>

<script setup>
/**
 * ClientGroupsManager — manage client groups: create, edit, delete groups,
 * assign/remove clients. Merged from 3 old components into 1.
 * Validates: Requirements 22.1, 22.2, 22.5
 */
const { groups, fetchGroups, createGroup, updateGroup, deleteGroup } = useClients()

const loading = ref(false)
const error = ref('')
const showCreateForm = ref(false)
const editingId = ref(null)

const newGroup = ref({ name: '', color: '#3b82f6' })
const editForm = ref({ name: '', color: '' })

onMounted(async () => {
  loading.value = true
  try {
    await fetchGroups()
  } finally {
    loading.value = false
  }
})

async function handleCreate() {
  if (!newGroup.value.name) return
  error.value = ''
  try {
    await createGroup(newGroup.value)
    newGroup.value = { name: '', color: '#3b82f6' }
    showCreateForm.value = false
  } catch (err) {
    error.value = err?.data?.message || err?.message || 'Failed to create group'
  }
}

function startEdit(group) {
  editingId.value = group.id
  editForm.value = { name: group.name, color: group.color || '#3b82f6' }
}

async function handleUpdate(groupId) {
  error.value = ''
  try {
    await updateGroup(groupId, editForm.value)
    editingId.value = null
  } catch (err) {
    error.value = err?.data?.message || err?.message || 'Failed to update group'
  }
}

async function handleDelete(group) {
  if (!confirm(`Delete group "${group.name}"?`)) return
  error.value = ''
  try {
    await deleteGroup(group.id)
  } catch (err) {
    error.value = err?.data?.message || err?.message || 'Failed to delete group'
  }
}
</script>
