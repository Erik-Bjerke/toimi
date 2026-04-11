<template>
  <button class="btn btn-ghost btn-sm gap-2" @click="toggleTheme" :aria-label="theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'">
    <Icon :name="theme === 'light' ? 'heroicons:moon-solid' : 'heroicons:sun-solid'" class="w-5 h-5" />
  </button>
</template>

<script setup>
const { theme, toggleTheme } = useTheme()
</script>
