<template>
  <div class="p-4 max-w-3xl mx-auto space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="text-2xl font-bold">Staff Details</h1>
      <button
        v-if="canDelete && currentStaff"
        type="button"
        class="btn btn-error btn-outline btn-sm"
        @click="handleDelete"
      >
        Delete
      </button>
    </div>

    <!-- Forbidden -->
    <div v-if="!canView" class="alert alert-error">
      <span>You do not have permission to view this staff member.</span>
    </div>

    <div v-else-if="loading" class="flex justify-center py-12">
      <span class="loading loading-spinner loading-lg" />
    </div>

    <template v-else-if="currentStaff">
      <!-- Staff summary card -->
      <StaffCard :member="currentStaff" />

      <!-- Tabs -->
      <div role="tablist" class="tabs tabs-border">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          role="tab"
          class="tab"
          :class="{ 'tab-active': activeTab === tab.key }"
          type="button"
          @click="activeTab = tab.key"
        >
          {{ tab.label }}
        </button>
      </div>

      <!-- Profile tab -->
      <div v-show="activeTab === 'profile'">
        <StaffForm mode="edit" :member="currentStaff" @saved="onSaved" />
      </div>

      <!-- Permissions tab -->
      <div v-show="activeTab === 'permissions'">
        <StaffPermissionsEditor
          :staff-id="currentStaff.id"
          :permissions="currentStaff.permissions || []"
          @saved="onPermissionsSaved"
        />
      </div>
    </template>
  </div>
</template>

<script setup>
definePageMeta({
  layout: 'default',
  middleware: 'auth',
})

const route = useRoute()
const router = useRouter()
const { currentStaff, loading, fetchStaffMember, deleteStaffMember } = useStaff()
const { canAccess, PERMISSIONS } = usePermissions()

const canView = computed(() => canAccess(PERMISSIONS.TEAM.VIEW))
const canDelete = computed(() => canAccess(PERMISSIONS.TEAM.DELETE))

const activeTab = ref('profile')
const tabs = [
  { key: 'profile', label: 'Profile' },
  { key: 'permissions', label: 'Permissions' },
]

onMounted(async () => {
  if (canView.value) {
    await fetchStaffMember(route.params.id)
  }
})

function onSaved() {
  fetchStaffMember(route.params.id)
}

function onPermissionsSaved() {
  fetchStaffMember(route.params.id)
}

async function handleDelete() {
  if (!confirm('Are you sure you want to delete this staff member?')) return
  try {
    await deleteStaffMember(currentStaff.value.id)
    router.push('/staff')
  } catch (err) {
    console.error('Failed to delete staff member:', err)
  }
}
</script>
