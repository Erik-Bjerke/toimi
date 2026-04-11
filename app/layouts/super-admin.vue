<template>
  <div class="flex min-h-screen" :data-theme="theme">
    <aside class="hidden lg:flex lg:flex-col lg:w-64 bg-neutral text-neutral-content">
      <div class="p-4 font-bold text-lg">Super Admin</div>
      <nav class="flex-1 p-4">
        <slot name="sidebar" />
      </nav>
    </aside>
    <main class="flex-1 min-w-0 bg-base-100">
      <slot />
    </main>
  </div>
</template>

<script setup>
const { theme } = useTheme()
</script>
