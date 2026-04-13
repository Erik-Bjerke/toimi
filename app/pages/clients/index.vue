<template>
  <div class="p-4 lg:p-6 max-w-5xl mx-auto space-y-5">
    <!-- Header -->
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-xl font-bold tracking-tight">Clients</h1>
        <p v-if="clientsTotal > 0" class="text-xs text-base-content/40 mt-0.5">{{ clientsTotal }} total</p>
      </div>
      <div class="flex gap-2">
        <button v-if="canExport && clients.length" class="btn btn-ghost btn-sm gap-1" @click="handleExport">
          <Icon name="heroicons:arrow-down-tray" class="w-4 h-4" />
          Export
        </button>
        <NuxtLink v-if="canCreate" to="/clients/bulk-add" class="btn btn-ghost btn-sm">Bulk Add</NuxtLink>
        <NuxtLink v-if="canCreate" to="/clients/new" class="btn btn-primary btn-sm gap-1">
          <Icon name="heroicons:plus" class="w-4 h-4" />
          New Client
        </NuxtLink>
      </div>
    </div>

    <!-- Forbidden -->
    <div v-if="!canView" class="alert alert-error">
      <Icon name="heroicons:shield-exclamation" class="w-5 h-5" />
      <span>You do not have permission to view clients.</span>
    </div>

    <template v-else>
      <!-- Search and filters -->
      <div class="flex flex-col sm:flex-row gap-2">
        <label class="input input-sm flex-1 flex items-center gap-2">
          <Icon name="heroicons:magnifying-glass" class="w-4 h-4 text-base-content/40" />
          <input
            v-model="searchQuery"
            type="text"
            class="grow"
            placeholder="Search by name, phone, email..."
            @input="onSearchInput"
          />
        </label>
        <UiAppSelect
          v-model="selectedGroupId"
          :options="groupOptions"
          placeholder="All groups"
          :searchable="groups.length > 5"
          size="sm"
          class="w-full sm:w-44"
          @update:model-value="loadClients"
        />
      </div>

      <!-- Loading -->
      <div v-if="loading" class="flex justify-center py-16">
        <span class="loading loading-spinner loading-md text-primary" />
      </div>

      <!-- Empty state -->
      <div v-else-if="!clients.length" class="card bg-base-100 shadow-sm">
        <div class="card-body items-center text-center py-16">
          <div class="w-12 h-12 rounded-full bg-base-200 flex items-center justify-center mb-2">
            <Icon name="heroicons:user-group" class="w-6 h-6 text-base-content/30" />
          </div>
          <p class="text-base-content/50 text-sm">No clients found.</p>
          <NuxtLink v-if="canCreate && !searchQuery" to="/clients/new" class="btn btn-primary btn-sm mt-3">
            Add your first client
          </NuxtLink>
        </div>
      </div>

      <!-- Clients table -->
      <div v-else class="card bg-base-100 shadow-sm overflow-hidden">
        <div class="overflow-x-auto">
          <table class="table table-sm">
            <thead>
              <tr class="text-xs text-base-content/50 uppercase tracking-wider">
                <th>Name</th>
                <th class="hidden sm:table-cell">Phone</th>
                <th class="hidden md:table-cell">Email</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              <tr v-for="client in clients" :key="client.membership_id || client.id" class="hover:bg-base-200/50 transition-colors">
                <td>
                  <div class="flex items-center gap-3">
                    <div class="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold shrink-0 overflow-hidden">
                      <img v-if="client.user_photo || client.photo" :src="client.user_photo || client.photo" class="w-full h-full object-cover" loading="lazy" alt="" />
                      <span v-else>{{ clientInitials(client) }}</span>
                    </div>
                    <NuxtLink :to="`/clients/${client.user_id || client.id}`" class="font-medium text-sm hover:text-primary transition-colors">
                      {{ client.user_name || client.name || 'Unnamed' }}
                    </NuxtLink>
                  </div>
                </td>
                <td class="hidden sm:table-cell text-sm text-base-content/60">{{ client.user_phone || client.phone }}</td>
                <td class="hidden md:table-cell text-sm text-base-content/60 truncate max-w-[200px]">{{ client.user_email || client.email || '—' }}</td>
                <td>
                  <div class="flex gap-1">
                    <span v-if="client.enabled === false" class="badge badge-xs badge-soft badge-error">Disabled</span>
                    <span v-else class="badge badge-xs badge-soft badge-success">Active</span>
                    <span v-if="client.can_book === false" class="badge badge-xs badge-soft badge-warning">No booking</span>
                    <span v-if="client.group_name" class="badge badge-xs badge-ghost">{{ client.group_name }}</span>
                  </div>
                </td>
                <td>
                  <NuxtLink v-if="canEdit" :to="`/clients/${client.user_id || client.id}`" class="btn btn-ghost btn-xs">
                    <Icon name="heroicons:chevron-right" class="w-4 h-4" />
                  </NuxtLink>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Pagination -->
      <div v-if="clientsTotal > pageSize" class="flex justify-center items-center gap-2 pt-2">
        <button class="btn btn-sm btn-ghost" :disabled="currentPage <= 1" @click="goToPage(currentPage - 1)">
          <Icon name="heroicons:chevron-left" class="w-4 h-4" />
        </button>
        <span class="text-sm text-base-content/50 tabular-nums">
          {{ currentPage }} / {{ totalPages }}
        </span>
        <button class="btn btn-sm btn-ghost" :disabled="currentPage >= totalPages" @click="goToPage(currentPage + 1)">
          <Icon name="heroicons:chevron-right" class="w-4 h-4" />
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
const canEdit = computed(() => canAccess(PERMISSIONS.CLIENTS.EDIT))
const canExport = computed(() => canAccess(PERMISSIONS.CLIENTS.EXPORT))

const searchQuery = ref('')
const selectedGroupId = ref('')
const pageSize = 50
const currentPage = ref(1)

const groupOptions = computed(() => groups.value.map((g) => ({ value: g.id, label: g.name })))

const totalPages = computed(() => Math.max(1, Math.ceil(clientsTotal.value / pageSize)))

let searchTimer = null

// Refetch data when company changes
useCompanyReactive(() => {
  if (canView.value) {
    loadClients()
    fetchGroups()
  }
})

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

async function handleExport() {
  const toast = useToast()
  try {
    const data = await $fetch('/api/user/export', { responseType: 'blob' })
    const url = URL.createObjectURL(data)
    const a = document.createElement('a')
    a.href = url
    a.download = 'clients-export.csv'
    a.click()
    URL.revokeObjectURL(url)
    toast.success('Clients exported successfully')
  } catch (err) {
    toast.error(err?.data?.message || 'Failed to export clients')
  }
}
</script>
