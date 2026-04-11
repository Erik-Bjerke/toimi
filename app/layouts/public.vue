<template>
  <div class="min-h-screen bg-base-100" :data-theme="theme">
    <header class="navbar bg-base-200 border-b border-base-300">
      <div class="flex-1">
        <NuxtLink to="/" class="btn btn-ghost text-xl">Toimi</NuxtLink>
      </div>
    </header>
    <main class="container mx-auto px-4 py-8">
      <slot />
    </main>
  </div>
</template>

<script setup>
const { theme } = useTheme()
</script>
