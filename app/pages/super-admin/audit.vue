<template>
  <div class="p-6 space-y-6">
    <h1 class="text-2xl font-bold">Audit Log</h1>

    <SuperAdminAuditLog
      :entries="entries"
      :total="total"
      :loading="loading"
      @search="onSearch"
    />
  </div>
</template>

<script setup>
/**
 * Super admin audit log page.
 * Displays a searchable, paginated audit log of all super admin actions.
 *
 * Validates: Requirements 30.5, 30.8
 */
definePageMeta({
  layout: 'super-admin',
  middleware: ['auth', 'super-admin'],
})

const { fetchAuditLog } = useSuperAdmin()

const entries = ref([])
const total = ref(0)
const loading = ref(false)

/**
 * Load audit log entries with optional filters.
 * @param {Object} [filters]
 */
async function onSearch(filters = {}) {
  loading.value = true
  try {
    const data = await fetchAuditLog(filters)
    entries.value = data.entries
    total.value = data.total
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  onSearch()
})
</script>
