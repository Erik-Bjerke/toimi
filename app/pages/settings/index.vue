<template>
  <div />
</template>

<script setup>
definePageMeta({
  middleware: 'auth',
})

const { canAccess, PERMISSIONS } = usePermissions()

onMounted(() => {
  // Redirect to the first settings page the user has access to
  if (canAccess(PERMISSIONS.SETTINGS.EDIT_COMPANY)) {
    navigateTo('/settings/company', { replace: true })
  } else if (canAccess(PERMISSIONS.SETTINGS.EDIT_APP)) {
    navigateTo('/settings/app', { replace: true })
  } else {
    navigateTo('/settings/notifications', { replace: true })
  }
})
</script>
