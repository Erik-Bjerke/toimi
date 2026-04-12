<template>
  <div class="p-4 max-w-5xl mx-auto space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="text-2xl font-bold">Clients</h1>
      <div class="flex gap-2">
        <NuxtLink v-if="canCreate" to="/clients/bulk-add" class="btn btn-outline btn-sm">Bulk Add</NuxtLink>
        <NuxtLink v-if="canCreate" to="/clients/new" class="btn btn-primary btn-sm">+ New Client</NuxtLink>
      </div>
    </div>

    <!-- Forbidden -->
    <div v-if="!canView" class="alert alert-error">
      <span>You do not have permission to view clients.</span>
    </div>

    <template v-else>
      <!-- Search and filters -->
      <div class="flex flex-col sm:flex-row gap-3">
        <div class="flex flex-col flex-1">
          <label for="client-search" class="sr-only">Search clients</label>
          <input
            id="client-search"
            v-model="searchQuery"
            type="text"
            class="input w-full"
            placeholder="Search by name, phone, email..."
            @input="onSearchInput"
          />
        </div>
        <select v-model="selectedGroupId" class="select w-full sm:w-48" aria-label="Filter by group" @change="loadClients">
          <option value="">All groups</option>
          <option v-for="g in groups" :key="g.id" :value="g.id">{{ g.name }}</option>
        </select>
      </div>

      <!-- Loading -->
      <div v-if="loading" class="flex justify-center py-12">
        <span class="loading loading-spinner loading-lg" />
      </div>

      <!-- Empty state -->
      <div v-else-if="!clients.length" class="text-center py-12 text-base-content/50">
        <p>No clients found.</p>
        <NuxtLink v-if="canCreate && !searchQuery" to="/clients/new" class="btn btn-primary btn-sm mt-4">
          Add your first client
        </NuxtLink>
      </div>

      <!-- Clients table -->
      <div v-else class="overflow-x-auto">
        <table class="table table-zebra w-full">
          <thead>
            <tr>
              <th>Name</th>
              <th>Phone</th>
              <th>Email</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <tr v-for="client in clients" :key="client.id || client.membership_id" class="hover:bg-base-200">
              <td>
                <div class="flex items-center gap-3">
                  <div class="avatar placeholder">
                    <div class="w-8 h-8 rounded-full bg-base-300 text-base-content flex items-center justify-center text-xs">
                      <img v-if="client.user_photo || client.photo" :src="client.user_photo || client.photo" class="rounded-full object-cover" loading="lazy" alt="" />
                      <span v-else>{{ clientInitials(client) }}</span>
                    </div>
                  </div>
                  <NuxtLink :to="`/clients/${client.id || client.membership_id}`" class="font-medium hover:underline">
                    {{ client.user_name || client.name }}
                  </NuxtLink>
                </div>
              </td>
              <td>{{ client.user_phone || client.phone }}</td>
              <td class="truncate max-w-[200px]">{{ client.user_email || client.email || '—' }}</td>
              <td>
                <div class="flex gap-1">
                  <span v-if="client.enabled === false" class="badge badge-sm badge-error">Disabled</span>
                  <span v-else class="badge badge-sm badge-success">Active</span>
                  <span v-if="client.can_book === false" class="badge badge-sm badge-warning">No booking</span>
                </div>
              </td>
              <td>
                <NuxtLink :to="`/clients/${client.id || client.membership_id}`" class="btn btn-ghost btn-xs">
                  View
                </NuxtLink>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Pagination -->
      <div v-if="clientsTotal > pageSize" class="flex justify-center gap-2 pt-4">
        <button
          class="btn btn-sm btn-outline"
          :disabled="currentPage <= 1"
          @click="goToPage(currentPage - 1)"
        >
          Previous
        </button>
        <span class="flex items-center px-3 text-sm text-base-content/60">
          Page {{ currentPage }} of {{ totalPages }}
        </span>
        <button
          class="btn btn-sm btn-outline"
          :disabled="currentPage >= totalPages"
          @click="goToPage(currentPage + 1)"
        >
          Next
        </button>
      </div>
    </template>
  </div>
</template>

<script setup>
definePageMeta({
  layout: 'default',
  middleware: 'auth',
})

const { clients, clientsTotal, loading, fetchClients, groups, fetchGroups } = useClients()
const { canAccess, PERMISSIONS } = usePermissions()

const canView = computed(() => canAccess(PERMISSIONS.CLIENTS.VIEW))
const canCreate = computed(() => canAccess(PERMISSIONS.CLIENTS.CREATE))

const searchQuery = ref('')
const selectedGroupId = ref('')
const pageSize = 50
const currentPage = ref(1)

const totalPages = computed(() => Math.max(1, Math.ceil(clientsTotal.value / pageSize)))

let searchTimer = null

onMounted(async () => {
  if (canView.value) {
    await Promise.all([loadClients(), fetchGroups()])
  }
})

async function loadClients() {
  currentPage.value = 1
  await fetchClients({
    limit: pageSize,
    offset: 0,
    groupId: selectedGroupId.value || undefined,
    search: searchQuery.value || undefined,
  })
}

function onSearchInput() {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => loadClients(), 300)
}

async function goToPage(page) {
  currentPage.value = page
  await fetchClients({
    limit: pageSize,
    offset: (page - 1) * pageSize,
    groupId: selectedGroupId.value || undefined,
    search: searchQuery.value || undefined,
  })
}

function clientInitials(client) {
  const name = client.user_name || client.name || ''
  if (!name) return '?'
  return name.split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2)
}
</script>
