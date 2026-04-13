<template>
  <div class="p-4 lg:p-6 max-w-5xl mx-auto space-y-5">
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-xl font-bold tracking-tight">Team</h1>
        <p v-if="staffTotal > 0" class="text-xs text-base-content/40 mt-0.5">{{ staffTotal }} members</p>
      </div>
      <NuxtLink v-if="canCreate" to="/staff/new" class="btn btn-primary btn-sm gap-1">
        <Icon name="heroicons:plus" class="w-4 h-4" />
        New Staff
      </NuxtLink>
    </div>

    <!-- Forbidden -->
    <div v-if="!canView" class="alert alert-error">
      <Icon name="heroicons:shield-exclamation" class="w-5 h-5" />
      <span>You do not have permission to view team members.</span>
    </div>

    <template v-else>
      <!-- Search -->
      <label class="input input-sm flex items-center gap-2 w-full">
        <Icon name="heroicons:magnifying-glass" class="w-4 h-4 text-base-content/40" />
        <input
          v-model="searchQuery"
          type="text"
          class="grow"
          placeholder="Search by name, phone, email..."
          @input="onSearchInput"
        />
      </label>

      <!-- Loading -->
      <div v-if="loading" class="flex justify-center py-16">
        <span class="loading loading-spinner loading-md text-primary" />
      </div>

      <!-- Empty state -->
      <div v-else-if="!staff.length" class="card bg-base-100 shadow-sm">
        <div class="card-body items-center text-center py-16">
          <div class="w-12 h-12 rounded-full bg-base-200 flex items-center justify-center mb-2">
            <Icon name="heroicons:users" class="w-6 h-6 text-base-content/30" />
          </div>
          <p class="text-base-content/50 text-sm">No staff members found.</p>
          <NuxtLink v-if="canCreate && !searchQuery" to="/staff/new" class="btn btn-primary btn-sm mt-3">
            Add your first staff member
          </NuxtLink>
        </div>
      </div>

      <!-- Staff table -->
      <div v-else class="card bg-base-100 shadow-sm overflow-hidden">
        <div class="overflow-x-auto">
          <table class="table table-sm">
            <thead>
              <tr class="text-xs text-base-content/50 uppercase tracking-wider">
                <th>Name</th>
                <th class="hidden sm:table-cell">Phone</th>
                <th class="hidden md:table-cell">Email</th>
                <th>Permissions</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              <tr v-for="member in staff" :key="member.id" class="hover:bg-base-200/50 transition-colors">
                <td>
                  <div class="flex items-center gap-3">
                    <div class="w-8 h-8 rounded-full bg-secondary/10 text-secondary flex items-center justify-center text-xs font-bold shrink-0 overflow-hidden">
                      <img v-if="member.user_photo" :src="member.user_photo" class="w-full h-full object-cover" />
                      <span v-else>{{ staffInitials(member) }}</span>
                    </div>
                    <NuxtLink :to="`/staff/${member.id}`" class="font-medium text-sm hover:text-primary transition-colors">
                      {{ member.user_name || member.name }}
                    </NuxtLink>
                  </div>
                </td>
                <td class="hidden sm:table-cell text-sm text-base-content/60">{{ member.user_phone || member.phone }}</td>
                <td class="hidden md:table-cell text-sm text-base-content/60 truncate max-w-[200px]">{{ member.user_email || member.email || '—' }}</td>
                <td>
                  <span class="badge badge-xs badge-ghost tabular-nums">{{ (member.permissions || []).length }}</span>
                </td>
                <td>
                  <span v-if="member.enabled === false" class="badge badge-xs badge-soft badge-error">Disabled</span>
                  <span v-else class="badge badge-xs badge-soft badge-success">Active</span>
                </td>
                <td>
                  <NuxtLink v-if="canEdit" :to="`/staff/${member.id}`" class="btn btn-ghost btn-xs">
                    <Icon name="heroicons:chevron-right" class="w-4 h-4" />
                  </NuxtLink>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Pagination -->
      <div v-if="staffTotal > pageSize" class="flex justify-center items-center gap-2 pt-2">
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

const { staff, staffTotal, loading, fetchStaff } = useStaff()
const { canAccess, PERMISSIONS } = usePermissions()

const canView = computed(() => canAccess(PERMISSIONS.TEAM.VIEW))
const canCreate = computed(() => canAccess(PERMISSIONS.TEAM.CREATE))
const canEdit = computed(() => canAccess(PERMISSIONS.TEAM.EDIT))

const searchQuery = ref('')
const pageSize = 50
const currentPage = ref(1)

const totalPages = computed(() => Math.max(1, Math.ceil(staffTotal.value / pageSize)))

let searchTimer = null

// Refetch data when company changes
useCompanyReactive(() => {
  if (canView.value) {
    loadStaff()
  }
})

onMounted(async () => {
  if (canView.value) {
    await loadStaff()
  }
})

async function loadStaff() {
  currentPage.value = 1
  await fetchStaff({
    limit: pageSize,
    offset: 0,
    search: searchQuery.value || undefined,
  })
}

function onSearchInput() {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => loadStaff(), 300)
}

async function goToPage(page) {
  currentPage.value = page
  await fetchStaff({
    limit: pageSize,
    offset: (page - 1) * pageSize,
    search: searchQuery.value || undefined,
  })
}

function staffInitials(member) {
  const name = member.user_name || member.name || ''
  if (!name) return '?'
  return name.split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2)
}
</script>
