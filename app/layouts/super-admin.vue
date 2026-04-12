<template>
  <div class="flex min-h-screen" :data-theme="theme">
    <SuperAdminSidebar />
    <main class="flex-1 min-w-0 bg-base-100">
      <slot />
    </main>
  </div>
</template>

<script setup>
const { theme } = useTheme()
</script>
