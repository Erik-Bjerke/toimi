<template>
  <div class="p-4 max-w-3xl mx-auto space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="text-2xl font-bold">Client Details</h1>
      <button
        v-if="canDelete && currentClient"
        type="button"
        class="btn btn-error btn-outline btn-sm"
        @click="handleDelete"
      >
        Delete
      </button>
    </div>

    <!-- Forbidden -->
    <div v-if="!canEdit" class="alert alert-error">
      <span>You do not have permission to view this client.</span>
    </div>

    <div v-else-if="loading" class="flex justify-center py-12">
      <span class="loading loading-spinner loading-lg" />
    </div>

    <template v-else-if="currentClient">
      <!-- Client summary card -->
      <ClientCard :client="currentClient" />

      <!-- Tabs -->
      <div role="tablist" class="tabs tabs-bordered">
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
        <ClientForm mode="edit" :client="currentClient" @saved="onSaved" />
      </div>

      <!-- Resources tab -->
      <div v-show="activeTab === 'resources'" class="space-y-4">
        <div v-if="!clientResources.length" class="text-center py-8 text-base-content/50">
          <p>No {{ term('resource_plural', 'resources') }} linked to this client.</p>
        </div>
        <div v-else class="grid gap-3 sm:grid-cols-2">
          <NuxtLink
            v-for="res in clientResources"
            :key="res.id"
            :to="`/resources/${res.id}`"
            class="card card-bordered bg-base-100 shadow-sm hover:shadow-md transition-shadow"
          >
            <div class="card-body p-4 flex-row items-center gap-3">
              <div class="avatar placeholder">
                <div class="w-10 h-10 rounded-full bg-base-300 text-base-content flex items-center justify-center">
                  <img v-if="res.photo" :src="res.photo" class="rounded-full object-cover" />
                  <span v-else class="text-sm font-bold">{{ resInitials(res.name) }}</span>
                </div>
              </div>
              <div class="flex-1 min-w-0">
                <div class="font-medium truncate">{{ res.name }}</div>
              </div>
            </div>
          </NuxtLink>
        </div>
      </div>

      <!-- Bookings tab -->
      <div v-show="activeTab === 'bookings'" class="space-y-4">
        <div class="text-center py-8 text-base-content/50">
          <p>Bookings view coming soon.</p>
        </div>
      </div>

      <!-- Notes tab -->
      <div v-show="activeTab === 'notes'" class="space-y-4">
        <div v-if="currentClient.notes_searchable?.length" class="space-y-2">
          <h3 class="font-medium text-sm text-base-content/70">Searchable Notes</h3>
          <div v-for="(note, i) in currentClient.notes_searchable" :key="'s' + i" class="bg-base-200 rounded-lg p-3 text-sm">
            {{ note }}
          </div>
        </div>
        <div v-if="currentClient.notes_non_searchable?.length" class="space-y-2">
          <h3 class="font-medium text-sm text-base-content/70">Private Notes</h3>
          <div v-for="(note, i) in currentClient.notes_non_searchable" :key="'n' + i" class="bg-base-200 rounded-lg p-3 text-sm">
            {{ note }}
          </div>
        </div>
        <div v-if="!currentClient.notes_searchable?.length && !currentClient.notes_non_searchable?.length" class="text-center py-8 text-base-content/50">
          <p>No notes yet.</p>
        </div>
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
const { currentClient, loading, fetchClient, deleteClient } = useClients()
const { resources, fetchResources } = useResources()
const { canAccess, isAdmin, PERMISSIONS } = usePermissions()
const { term } = useTerminology()

const canEdit = computed(() => canAccess(PERMISSIONS.CLIENTS.VIEW))
const canDelete = computed(() => canAccess(PERMISSIONS.CLIENTS.DELETE))

const activeTab = ref('profile')
const tabs = [
  { key: 'profile', label: 'Profile' },
  { key: 'resources', label: 'Resources' },
  { key: 'bookings', label: 'Bookings' },
  { key: 'notes', label: 'Notes' },
]

const clientResources = computed(() => {
  if (!currentClient.value) return []
  const userId = currentClient.value.user_id
  return resources.value.filter((r) => r.owner_id === userId)
})

onMounted(async () => {
  if (canEdit.value) {
    await fetchClient(route.params.id)
    // Also fetch resources to show linked ones
    try {
      await fetchResources({ ownerId: currentClient.value?.user_id })
    } catch {
      // Resources may not be accessible
    }
  }
})

function onSaved(client) {
  // Refresh the client data
  fetchClient(route.params.id)
}

function resInitials(name) {
  if (!name) return '?'
  return name.split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2)
}

async function handleDelete() {
  if (!confirm('Are you sure you want to delete this client?')) return
  try {
    const clientId = currentClient.value?.id || currentClient.value?.membership_id
    await deleteClient(clientId)
    router.push('/clients')
  } catch (err) {
    console.error('Failed to delete client:', err)
  }
}
</script>
