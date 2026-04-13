<template>
  <div class="p-4 lg:p-6 max-w-4xl mx-auto space-y-5">
    <div class="flex items-center justify-between">
      <h1 class="text-xl font-bold tracking-tight">Services</h1>
      <NuxtLink v-if="canCreate" to="/services/new" class="btn btn-primary btn-sm gap-1">
        <Icon name="heroicons:plus" class="w-4 h-4" />
        New Service
      </NuxtLink>
    </div>

    <!-- Forbidden -->
    <div v-if="!canView" class="alert alert-error">
      <Icon name="heroicons:shield-exclamation" class="w-5 h-5" />
      <span>You do not have permission to view services.</span>
    </div>

    <div v-else-if="loading" class="flex justify-center py-16">
      <span class="loading loading-spinner loading-md text-primary" />
    </div>

    <div v-else-if="!services.length" class="card bg-base-100 shadow-sm">
      <div class="card-body items-center text-center py-16">
        <div class="w-12 h-12 rounded-full bg-base-200 flex items-center justify-center mb-2">
          <Icon name="heroicons:wrench-screwdriver" class="w-6 h-6 text-base-content/30" />
        </div>
        <p class="text-base-content/50 text-sm">No services configured yet.</p>
        <NuxtLink v-if="canCreate" to="/services/new" class="btn btn-primary btn-sm mt-3">Create your first service</NuxtLink>
      </div>
    </div>

    <!-- Service cards (drag-to-reorder) -->
    <div v-else class="space-y-2">
      <div
        v-for="(svc, idx) in services"
        :key="svc.id"
        class="card bg-base-100 shadow-sm cursor-grab active:cursor-grabbing hover:shadow-md transition-shadow"
        draggable="true"
        @dragstart="onDragStart(idx, $event)"
        @dragover.prevent="onDragOver(idx)"
        @drop="onDrop(idx)"
        @dragend="dragIdx = null"
      >
        <div class="card-body p-4 flex-row items-center gap-4">
          <!-- Drag handle + color -->
          <div class="flex items-center gap-2.5">
            <Icon name="heroicons:bars-2" class="w-4 h-4 text-base-content/20" />
            <div
              class="w-2.5 h-8 rounded-full"
              :style="{ backgroundColor: svc.color || '#94a3b8' }"
            />
          </div>

          <!-- Info -->
          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <NuxtLink :to="`/services/${svc.id}`" class="font-medium text-sm hover:text-primary transition-colors truncate">
                {{ svc.name }}
              </NuxtLink>
              <span class="badge badge-xs badge-ghost">{{ svc.type }}</span>
              <span class="badge badge-xs" :class="flowBadgeClass(svc.booking_flow_type)">
                {{ flowLabel(svc.booking_flow_type) }}
              </span>
            </div>
            <div class="text-xs text-base-content/50 mt-1">
              {{ formatPrice(svc.pricing) }}
              <span v-if="svc.hour && svc.end_hour" class="ml-2">{{ svc.hour }} – {{ svc.end_hour }}</span>
            </div>
          </div>

          <!-- Toggle enabled -->
          <input
            v-if="canEdit"
            type="checkbox"
            class="toggle toggle-sm toggle-primary"
            :checked="svc.enabled"
            @change="toggleEnabled(svc)"
          />
          <span v-else class="badge badge-xs" :class="svc.enabled ? 'badge-soft badge-success' : 'badge-ghost'">
            {{ svc.enabled ? 'Active' : 'Off' }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
definePageMeta({
  layout: 'default',
  middleware: 'auth',
})

const { services, loading, fetchServices, updateService, reorderServices } = useServices()
const { canAccess, PERMISSIONS } = usePermissions()
const toast = useToast()

const canView = computed(() => canAccess(PERMISSIONS.SERVICES.VIEW))
const canCreate = computed(() => canAccess(PERMISSIONS.SERVICES.CREATE))
const canEdit = computed(() => canAccess(PERMISSIONS.SERVICES.EDIT))

// Refetch data when company changes
useCompanyReactive(() => {
  if (canView.value) {
    fetchServices()
  }
})

onMounted(async () => {
  if (canView.value) {
    await fetchServices()
  }
})

function formatPrice(pricing) {
  if (!pricing && pricing !== 0) return 'No price set'
  return `£${(pricing / 100).toFixed(2)}`
}

const flowLabels = {
  drop_off_first: 'Drop-off',
  pickup_first: 'Pick-up',
  check_in_out: 'Check In/Out',
  bidirectional: 'Bidirectional',
}

function flowLabel(type) {
  return flowLabels[type] || type || 'Not set'
}

function flowBadgeClass(type) {
  const map = {
    drop_off_first: 'badge-info',
    pickup_first: 'badge-warning',
    check_in_out: 'badge-success',
    bidirectional: 'badge-secondary',
  }
  return map[type] || 'badge-ghost'
}

async function toggleEnabled(svc) {
  try {
    await updateService(svc.id, { name: svc.name, enabled: !svc.enabled })
    svc.enabled = !svc.enabled
    toast.success(`${svc.name} ${svc.enabled ? 'enabled' : 'disabled'}`)
  } catch (err) {
    toast.error(err?.data?.message || 'Failed to update service')
  }
}

// Drag-to-reorder
const dragIdx = ref(null)

function onDragStart(idx, event) {
  dragIdx.value = idx
  event.dataTransfer.effectAllowed = 'move'
}

function onDragOver(idx) {
  if (dragIdx.value === null || dragIdx.value === idx) return
  const list = [...services.value]
  const [moved] = list.splice(dragIdx.value, 1)
  list.splice(idx, 0, moved)
  services.value = list
  dragIdx.value = idx
}

async function onDrop() {
  if (dragIdx.value === null) return
  dragIdx.value = null
  const items = services.value.map((s, i) => ({ id: s.id, displayOrder: i }))
  try {
    await reorderServices(items)
  } catch (err) {
    toast.error('Failed to save order')
  }
}
</script>
