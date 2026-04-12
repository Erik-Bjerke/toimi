<template>
  <div class="p-6 space-y-6">
    <h1 class="text-2xl font-bold">Companies</h1>

    <div class="flex items-center gap-4">
      <input
        v-model="search"
        type="text"
        placeholder="Search companies…"
        class="input input-bordered w-full max-w-xs"
        @input="onSearch"
      />
    </div>

    <SuperAdminCompanyTable
      :companies="companies"
      :total="total"
      :loading="loading"
      @search="onSearch"
      @page-change="onPageChange"
    />

    <!-- Pagination -->
    <div v-if="totalPages > 1" class="flex justify-center">
      <div class="join">
        <button
          class="join-item btn btn-sm"
          :disabled="page <= 1"
          @click="onPageChange(page - 1)"
        >
          «
        </button>
        <button class="join-item btn btn-sm btn-active">Page {{ page }} / {{ totalPages }}</button>
        <button
          class="join-item btn btn-sm"
          :disabled="page >= totalPages"
          @click="onPageChange(page + 1)"
        >
          »
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * Super admin company list page.
 * Lists all companies with search and pagination.
 *
 * Validates: Requirement 30.3
 */
definePageMeta({
  layout: 'super-admin',
  middleware: ['auth', 'super-admin'],
})

const { fetchCompanies } = useSuperAdmin()

const companies = ref([])
const total = ref(0)
const loading = ref(false)
const search = ref('')
const page = ref(1)
const limit = 20

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / limit)))

async function loadCompanies() {
  loading.value = true
  try {
    const result = await fetchCompanies({
      limit,
      offset: (page.value - 1) * limit,
      search: search.value || undefined,
    })
    companies.value = result.companies
    total.value = result.total
  } finally {
    loading.value = false
  }
}

function onSearch() {
  page.value = 1
  loadCompanies()
}

function onPageChange(newPage) {
  page.value = newPage
  loadCompanies()
}

onMounted(() => {
  loadCompanies()
})
</script>
