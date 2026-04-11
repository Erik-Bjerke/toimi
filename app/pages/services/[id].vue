<template>
  <div class="p-4 max-w-3xl mx-auto space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="text-2xl font-bold">{{ isNew ? 'New Service' : 'Edit Service' }}</h1>
      <button
        v-if="!isNew && canDelete"
        type="button"
        class="btn btn-error btn-outline btn-sm"
        @click="handleDelete"
      >
        Delete
      </button>
    </div>

    <!-- Forbidden -->
    <div v-if="!canEdit" class="alert alert-error">
      <span>You do not have permission to edit services.</span>
    </div>

    <div v-else-if="loading && !isNew" class="flex justify-center py-12">
      <span class="loading loading-spinner loading-lg" />
    </div>

    <template v-else>
      <ServiceForm :service="currentService" @saved="onSaved" />
    </template>
  </div>
</template>

<script setup>
definePageMeta({
  layout: 'default',
  middleware: 'auth',
})

const route = useRoute()
const router = useRouter()
const { currentService, loading, fetchService, deleteService } = useServices()
const { canAccess, PERMISSIONS } = usePermissions()

const canEdit = computed(() => canAccess(PERMISSIONS.SERVICES.EDIT) || canAccess(PERMISSIONS.SERVICES.CREATE))
const canDelete = computed(() => canAccess(PERMISSIONS.SERVICES.DELETE))

const isNew = computed(() => route.params.id === 'new')

onMounted(async () => {
  if (!isNew.value && canEdit.value) {
    await fetchService(route.params.id)
  } else {
    currentService.value = null
  }
})

function onSaved(svc) {
  if (isNew.value && svc?.id) {
    router.push(`/services/${svc.id}`)
  }
}

async function handleDelete() {
  if (!confirm('Are you sure you want to delete this service?')) return
  try {
    await deleteService(route.params.id)
    router.push('/services')
  } catch (err) {
    console.error('Failed to delete service:', err)
  }
}
</script>
