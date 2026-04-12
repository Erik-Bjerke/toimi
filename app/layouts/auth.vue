<template>
  <div class="min-h-screen flex items-center justify-center bg-base-200/50 p-4" :data-theme="theme">
    <main class="w-full max-w-sm" role="main">
      <div class="text-center mb-8">
        <h1 class="text-2xl font-bold tracking-tight">Toimi</h1>
        <p class="text-sm text-base-content/50 mt-1">Manage your bookings</p>
      </div>
      <div class="card bg-base-100 shadow-lg">
        <div class="card-body">
          <slot />
        </div>
      </div>
    </main>
  </div>
</template>

<script setup>
const { theme } = useTheme()
</script>
