<template>
  <div class="p-4 lg:p-6 max-w-4xl mx-auto space-y-5">
    <div class="flex items-center justify-between">
      <h1 class="text-xl font-bold tracking-tight">{{ term('resource_plural', 'Resources') }}</h1>
      <NuxtLink v-if="canCreate" to="/resources/new" class="btn btn-primary btn-sm gap-1">
        <Icon name="heroicons:plus" class="w-4 h-4" />
        New {{ term('resource', 'Resource') }}
      </NuxtLink>
    </div>

    <!-- Forbidden -->
    <div v-if="!canView" class="alert alert-error">
      <Icon name="heroicons:shield-exclamation" class="w-5 h-5" />
      <span>You do not have permission to view {{ term('resource_plural', 'resources') }}.</span>
    </div>

    <div v-else-if="loading" class="flex justify-center py-16">
      <span class="loading loading-spinner loading-md text-primary" />
    </div>

    <div v-else-if="!resources.length" class="card bg-base-100 shadow-sm">
      <div class="card-body items-center text-center py-16">
        <div class="w-12 h-12 rounded-full bg-base-200 flex items-center justify-center mb-2">
          <Icon name="heroicons:heart" class="w-6 h-6 text-base-content/30" />
        </div>
        <p class="text-base-content/50 text-sm">No {{ term('resource_plural', 'resources') }} yet.</p>
        <NuxtLink v-if="canCreate" to="/resources/new" class="btn btn-primary btn-sm mt-3">
          Add your first {{ term('resource', 'resource') }}
        </NuxtLink>
      </div>
    </div>

    <!-- Resource cards -->
    <div v-else class="grid gap-3 sm:grid-cols-2">
      <NuxtLink
        v-for="res in resources"
        :key="res.id"
        :to="`/resources/${res.id}`"
        class="card card-border bg-base-100 shadow-sm hover:shadow-md transition-shadow"
      >
        <div class="card-body p-4 flex-row items-center gap-4">
          <!-- Avatar -->
          <div class="avatar" :class="{ placeholder: !res.photo }">
            <div class="w-12 h-12 rounded-full bg-base-300 text-base-content flex items-center justify-center">
              <img v-if="res.photo" :src="res.photo" :alt="res.name" class="rounded-full object-cover" />
              <span v-else class="text-lg font-bold">{{ initials(res.name) }}</span>
            </div>
          </div>

          <!-- Info -->
          <div class="flex-1 min-w-0">
            <div class="font-medium truncate">{{ res.name }}</div>
            <div v-if="res.owner_name" class="text-sm text-base-content/60">{{ res.owner_name }}</div>
          </div>

          <!-- Expiry warnings -->
          <div v-if="hasExpiryWarning(res)" class="flex gap-1">
            <span v-if="hasExpired(res)" class="badge badge-sm badge-error">Expired</span>
            <span v-else-if="hasExpiringSoon(res)" class="badge badge-sm badge-warning">Expiring</span>
          </div>
        </div>
      </NuxtLink>
    </div>
  </div>
</template>

<script setup>
definePageMeta({
  layout: 'default',
  middleware: 'auth',
})

const { resources, loading, fetchResources } = useResources()
const { canAccess, PERMISSIONS } = usePermissions()
const { term } = useTerminology()

const canView = computed(() => canAccess(PERMISSIONS.RESOURCES.VIEW))
const canCreate = computed(() => canAccess(PERMISSIONS.RESOURCES.CREATE))

// Refetch data when company changes
useCompanyReactive(() => {
  if (canView.value) {
    fetchResources()
  }
})

onMounted(async () => {
  if (canView.value) {
    await fetchResources()
  }
})

function initials(name) {
  if (!name) return '?'
  return name.split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2)
}

function hasExpiryWarning(res) {
  return hasExpired(res) || hasExpiringSoon(res)
}

function hasExpired(res) {
  return (res.records || []).some((r) => r.expiry_status === 'expired')
}

function hasExpiringSoon(res) {
  return (res.records || []).some((r) => r.expiry_status === 'expiring_soon')
}
</script>
