<template>
  <div class="min-h-screen flex items-center justify-center bg-base-200" :data-theme="theme">
    <main class="w-full max-w-md p-6" role="main">
      <slot />
    </main>
  </div>
</template>

<script setup>
const { theme } = useTheme()
</script>
