<template>
  <div class="flex min-h-screen" :data-theme="theme">
    <AppSidebar />
    <!-- Main content -->
    <main class="flex-1 min-w-0 pl-0 lg:pl-0">
      <slot />
    </main>
  </div>
</template>

<script setup>
const { theme } = useTheme()
</script>
