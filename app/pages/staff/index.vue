<template>
  <div class="p-4 max-w-5xl mx-auto space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="text-2xl font-bold">Team</h1>
      <NuxtLink v-if="canCreate" to="/staff/new" class="btn btn-primary btn-sm">+ New Staff</NuxtLink>
    </div>

    <!-- Forbidden -->
    <div v-if="!canView" class="alert alert-error">
      <span>You do not have permission to view team members.</span>
    </div>

    <template v-else>
      <!-- Search -->
      <div class="form-control">
        <input
          v-model="searchQuery"
          type="text"
          class="input input-bordered w-full"
          placeholder="Search by name, phone, email..."
          @input="onSearchInput"
        />
      </div>

      <!-- Loading -->
      <div v-if="loading" class="flex justify-center py-12">
        <span class="loading loading-spinner loading-lg" />
      </div>

      <!-- Empty state -->
      <div v-else-if="!staff.length" class="text-center py-12 text-base-content/50">
        <p>No staff members found.</p>
        <NuxtLink v-if="canCreate && !searchQuery" to="/staff/new" class="btn btn-primary btn-sm mt-4">
          Add your first staff member
        </NuxtLink>
      </div>

      <!-- Staff table -->
      <div v-else class="overflow-x-auto">
        <table class="table table-zebra w-full">
          <thead>
            <tr>
              <th>Name</th>
              <th>Phone</th>
              <th>Email</th>
              <th>Permissions</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <tr v-for="member in staff" :key="member.id" class="hover">
              <td>
                <div class="flex items-center gap-3">
                  <div class="avatar placeholder">
                    <div class="w-8 h-8 rounded-full bg-base-300 text-base-content flex items-center justify-center text-xs">
                      <img v-if="member.user_photo" :src="member.user_photo" class="rounded-full object-cover" />
                      <span v-else>{{ staffInitials(member) }}</span>
                    </div>
                  </div>
                  <NuxtLink :to="`/staff/${member.id}`" class="font-medium hover:underline">
                    {{ member.user_name || member.name }}
                  </NuxtLink>
                </div>
              </td>
              <td>{{ member.user_phone || member.phone }}</td>
              <td class="truncate max-w-[200px]">{{ member.user_email || member.email || '—' }}</td>
              <td>
                <span class="badge badge-sm badge-outline">{{ (member.permissions || []).length }}</span>
              </td>
              <td>
                <span v-if="member.enabled === false" class="badge badge-sm badge-error">Disabled</span>
                <span v-else class="badge badge-sm badge-success">Active</span>
              </td>
              <td>
                <NuxtLink :to="`/staff/${member.id}`" class="btn btn-ghost btn-xs">View</NuxtLink>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Pagination -->
      <div v-if="staffTotal > pageSize" class="flex justify-center gap-2 pt-4">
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

const { staff, staffTotal, loading, fetchStaff } = useStaff()
const { canAccess, PERMISSIONS } = usePermissions()

const canView = computed(() => canAccess(PERMISSIONS.TEAM.VIEW))
const canCreate = computed(() => canAccess(PERMISSIONS.TEAM.CREATE))

const searchQuery = ref('')
const pageSize = 50
const currentPage = ref(1)

const totalPages = computed(() => Math.max(1, Math.ceil(staffTotal.value / pageSize)))

let searchTimer = null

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
