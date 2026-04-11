<template>
  <div class="p-4 max-w-3xl mx-auto space-y-6">
    <h1 class="text-2xl font-bold">New Client</h1>

    <!-- Forbidden -->
    <div v-if="!canCreate" class="alert alert-error">
      <span>You do not have permission to create clients.</span>
    </div>

    <template v-else>
      <ClientForm mode="create" @saved="onSaved" />
    </template>
  </div>
</template>

<script setup>
definePageMeta({
  layout: 'default',
  middleware: 'auth',
})

const router = useRouter()
const { canAccess, PERMISSIONS } = usePermissions()

const canCreate = computed(() => canAccess(PERMISSIONS.CLIENTS.CREATE))

function onSaved(client) {
  const id = client?.id || client?.membership_id
  if (id) {
    router.push(`/clients/${id}`)
  } else {
    router.push('/clients')
  }
}
</script>
