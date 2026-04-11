<template>
  <div class="flex min-h-screen" :data-theme="theme">
    <!-- Sidebar placeholder (will be implemented in Phase 1) -->
    <aside class="hidden lg:flex lg:flex-col lg:w-64 bg-base-200 border-r border-base-300">
      <div class="p-4 font-bold text-lg">Toimi</div>
      <nav class="flex-1 p-4">
        <slot name="sidebar" />
      </nav>
    </aside>
    <!-- Main content -->
    <main class="flex-1 min-w-0">
      <slot />
    </main>
  </div>
</template>

<script setup>
const { theme } = useTheme()
</script>
