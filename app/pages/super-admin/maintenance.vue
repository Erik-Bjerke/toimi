<template>
  <div class="p-6 space-y-6">
    <h1 class="text-2xl font-bold">Data Maintenance</h1>

    <SuperAdminDataMaintenancePanel :run-maintenance="runMaintenance" />
  </div>
</template>

<script setup>
/**
 * Super admin data maintenance page.
 * Provides orphan cleanup and integrity check operations (replaces Telegram bot).
 *
 * Validates: Requirements 30.5, 30.8
 */
definePageMeta({
  layout: 'super-admin',
  middleware: ['auth', 'super-admin'],
})

const { runMaintenance } = useSuperAdmin()
</script>
