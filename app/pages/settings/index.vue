<template>
  <div />
</template>

<script setup>
definePageMeta({
  middleware: 'auth',
})

onMounted(() => {
  navigateTo('/settings/company', { replace: true })
})
</script>
