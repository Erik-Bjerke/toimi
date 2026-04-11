<template>
  <div class="p-4 max-w-4xl mx-auto space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="text-2xl font-bold">Services</h1>
      <NuxtLink v-if="canCreate" to="/services/new" class="btn btn-primary btn-sm">+ New Service</NuxtLink>
    </div>

    <!-- Forbidden -->
    <div v-if="!canView" class="alert alert-error">
      <span>You do not have permission to view services.</span>
    </div>

    <div v-else-if="loading" class="flex justify-center py-12">
      <span class="loading loading-spinner loading-lg" />
    </div>

    <div v-else-if="!services.length" class="text-center py-12 text-base-content/50">
      <p>No services configured yet.</p>
      <NuxtLink v-if="canCreate" to="/services/new" class="btn btn-primary btn-sm mt-4">Create your first service</NuxtLink>
    </div>

    <!-- Service cards (drag-to-reorder) -->
    <div v-else class="space-y-3">
      <div
        v-for="(svc, idx) in services"
        :key="svc.id"
        class="card card-bordered bg-base-100 shadow-sm cursor-grab active:cursor-grabbing"
        draggable="true"
        @dragstart="onDragStart(idx, $event)"
        @dragover.prevent="onDragOver(idx)"
        @drop="onDrop(idx)"
        @dragend="dragIdx = null"
      >
        <div class="card-body p-4 flex-row items-center gap-4">
          <!-- Drag handle + color -->
          <div class="flex items-center gap-2">
            <span class="text-base-content/30 select-none">⠿</span>
            <div
              class="w-3 h-8 rounded-full"
              :style="{ backgroundColor: svc.color || '#94a3b8' }"
            />
          </div>

          <!-- Info -->
          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-2">
              <NuxtLink :to="`/services/${svc.id}`" class="font-medium hover:underline truncate">
                {{ svc.name }}
              </NuxtLink>
              <span class="badge badge-sm badge-outline">{{ svc.type }}</span>
              <span class="badge badge-sm" :class="flowBadgeClass(svc.booking_flow_type)">
                {{ flowLabel(svc.booking_flow_type) }}
              </span>
            </div>
            <div class="text-sm text-base-content/60 mt-1">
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
          <span v-else class="badge badge-sm" :class="svc.enabled ? 'badge-success' : 'badge-ghost'">
            {{ svc.enabled ? 'Active' : 'Disabled' }}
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

const canView = computed(() => canAccess(PERMISSIONS.SERVICES.VIEW))
const canCreate = computed(() => canAccess(PERMISSIONS.SERVICES.CREATE))
const canEdit = computed(() => canAccess(PERMISSIONS.SERVICES.EDIT))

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
  } catch (err) {
    console.error('Failed to toggle service:', err)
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
    console.error('Failed to reorder:', err)
  }
}
</script>
