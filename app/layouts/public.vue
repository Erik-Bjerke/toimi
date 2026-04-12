<template>
  <div class="min-h-screen bg-base-200" :data-theme="theme">
    <header class="navbar bg-base-100/90 backdrop-blur-xl border-b border-base-300/50 sticky top-0 z-30">
      <div class="flex-1">
        <NuxtLink to="/" class="btn btn-ghost text-lg font-bold tracking-tight">Toimi</NuxtLink>
      </div>
      <div class="flex-none gap-1">
        <UiThemeToggle />
      </div>
    </header>
    <main class="container mx-auto px-4 py-8 max-w-5xl">
      <slot />
    </main>
  </div>
</template>

<script setup>
const { theme } = useTheme()
</script>
