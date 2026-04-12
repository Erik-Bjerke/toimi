<template>
  <button
    class="btn btn-ghost btn-sm btn-circle"
    :aria-label="theme === 'toimi-light' ? 'Switch to dark theme' : 'Switch to light theme'"
    @click="toggleTheme"
  >
    <Icon :name="theme === 'toimi-light' ? 'heroicons:moon-solid' : 'heroicons:sun-solid'" class="w-4.5 h-4.5" />
  </button>
</template>

<script setup>
const { theme, toggleTheme } = useTheme()
</script>
