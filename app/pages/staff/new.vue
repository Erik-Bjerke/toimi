<template>
  <div class="p-4 max-w-3xl mx-auto space-y-6">
    <h1 class="text-2xl font-bold">New Staff Member</h1>

    <!-- Forbidden -->
    <div v-if="!canCreate" class="alert alert-error">
      <span>You do not have permission to create staff members.</span>
    </div>

    <template v-else>
      <StaffForm mode="create" @saved="onSaved" />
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

const canCreate = computed(() => canAccess(PERMISSIONS.TEAM.CREATE))

function onSaved(member) {
  const id = member?.id
  if (id) {
    router.push(`/staff/${id}`)
  } else {
    router.push('/staff')
  }
}
</script>
