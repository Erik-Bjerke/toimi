<template>
  <div class="p-6 space-y-6">
    <h1 class="text-2xl font-bold">Instance Dashboard</h1>

    <div v-if="loading" class="flex justify-center py-12">
      <span class="loading loading-spinner loading-lg" />
    </div>

    <SuperAdminStatsOverview v-else :stats="stats" />
  </div>
</template>

<script setup>
/**
 * Super admin dashboard page — instance-wide statistics overview.
 *
 * Validates: Requirements 30.1, 30.2
 */
definePageMeta({
  layout: 'super-admin',
  middleware: ['auth', 'super-admin'],
})

const { stats, loading, fetchStats } = useSuperAdmin()

onMounted(() => {
  fetchStats()
})
</script>
