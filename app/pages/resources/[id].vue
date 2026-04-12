<template>
  <div class="p-4 max-w-3xl mx-auto space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="text-2xl font-bold">
        {{ isNew ? `New ${term('resource', 'Resource')}` : `Edit ${term('resource', 'Resource')}` }}
      </h1>
      <button
        v-if="!isNew && canDelete"
        type="button"
        class="btn btn-error btn-outline btn-sm"
        @click="handleDelete"
      >
        Delete
      </button>
    </div>

    <!-- Forbidden -->
    <div v-if="!canEdit" class="alert alert-error">
      <span>You do not have permission to edit {{ term('resource_plural', 'resources') }}.</span>
    </div>

    <div v-else-if="loading && !isNew" class="flex justify-center py-12">
      <span class="loading loading-spinner loading-lg" />
    </div>

    <template v-else>
      <!-- Tabs -->
      <div class="tabs tabs-border">
        <button class="tab" :class="{ 'tab-active': activeTab === 'details' }" @click="activeTab = 'details'">Details</button>
        <button v-if="!isNew" class="tab" :class="{ 'tab-active': activeTab === 'records' }" @click="activeTab = 'records'">Records</button>
        <button v-if="!isNew" class="tab" :class="{ 'tab-active': activeTab === 'photo' }" @click="activeTab = 'photo'">Photo</button>
      </div>

      <!-- Details tab -->
      <div v-show="activeTab === 'details'">
        <ResourceForm :resource="currentResource" @saved="onSaved" />
      </div>

      <!-- Records tab -->
      <div v-if="!isNew && currentResource?.id" v-show="activeTab === 'records'">
        <ResourceRecords
          :resource-id="currentResource.id"
          :records="currentResource.records || []"
          @updated="onRecordsUpdated"
        />
      </div>

      <!-- Photo tab -->
      <div v-if="!isNew && currentResource?.id" v-show="activeTab === 'photo'">
        <ResourcePhotos
          :resource-id="currentResource.id"
          :photo="currentResource.photo || ''"
          :placeholder="initials(currentResource.name)"
          @updated="onPhotoUpdated"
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
const { currentResource, loading, fetchResource, deleteResource } = useResources()
const { canAccess, isAdmin, PERMISSIONS } = usePermissions()
const { term } = useTerminology()

const canEdit = computed(() => canAccess(PERMISSIONS.RESOURCES.EDIT) || canAccess(PERMISSIONS.RESOURCES.CREATE))
const canDelete = computed(() => isAdmin.value)

const isNew = computed(() => route.params.id === 'new')
const activeTab = ref('details')

onMounted(async () => {
  if (!isNew.value && canEdit.value) {
    await fetchResource(route.params.id)
  } else {
    currentResource.value = null
  }
})

function initials(name) {
  if (!name) return '?'
  return name.split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2)
}

function onSaved(res) {
  if (isNew.value && res?.id) {
    router.push(`/resources/${res.id}`)
  }
}

async function onRecordsUpdated() {
  // Refresh resource to get updated records with expiry status
  await fetchResource(route.params.id)
}

function onPhotoUpdated() {
  // currentResource is already updated by the composable
}

async function handleDelete() {
  if (!confirm(`Are you sure you want to delete this ${term('resource', 'resource')}?`)) return
  try {
    await deleteResource(route.params.id)
    router.push('/resources')
  } catch (err) {
    console.error('Failed to delete resource:', err)
  }
}
</script>
