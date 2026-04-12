<template>
  <div class="min-h-screen flex items-center justify-center bg-base-200">
    <div class="card bg-base-100 shadow-xl max-w-md w-full mx-4">
      <div class="card-body items-center text-center">
        <Icon name="heroicons:wrench-screwdriver" class="w-16 h-16 text-warning mb-2" />
        <h1 class="card-title text-2xl">{{ $t('maintenance.title') }}</h1>
        <p class="text-base-content/70">
          {{ maintenanceMessage || $t('maintenance.description') }}
        </p>
        <div class="mt-4">
          <span class="loading loading-dots loading-md text-primary"></span>
        </div>
        <p class="text-sm text-base-content/50 mt-2">
          {{ $t('maintenance.autoCheck') }}
        </p>
      </div>
    </div>
  </div>
</template>

<script setup>
definePageMeta({
  layout: 'public',
})

const { maintenanceMessage, check, startPolling, stopPolling } = useMaintenance({
  intervalMs: 30_000,
})

onMounted(async () => {
  await check()
  startPolling()
})

onUnmounted(() => {
  stopPolling()
})
</script>
