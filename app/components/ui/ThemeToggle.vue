<template>
  <button
    class="btn btn-ghost btn-sm btn-circle"
    :aria-label="theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'"
    @click="toggleTheme"
  >
    <Icon :name="theme === 'light' ? 'heroicons:moon-solid' : 'heroicons:sun-solid'" class="w-4 h-4" />
  </button>
</template>

<script setup>
const { theme, toggleTheme } = useTheme()
</script>
