<template>
  <header
    class="fixed top-0 right-0 z-30 bg-base-100 border-b border-base-300 flex items-center px-3 gap-2 h-14 safe-top transition-[left] duration-200"
    :class="open ? 'lg:left-72' : 'left-0'"
  >
    <!-- Left: back button (if we can go back) or just branding -->
    <button
      v-if="canGoBack"
      class="btn btn-ghost btn-sm btn-square"
      aria-label="Go back"
      @click="router.back()"
    >
      <Icon name="heroicons:chevron-left" class="w-5 h-5" />
    </button>

    <!-- Branding -->
    <NuxtLink to="/" class="font-bold text-lg tracking-tight select-none">
      Toimi
    </NuxtLink>

    <div class="flex-1" />

    <UiThemeToggle />

    <!-- Right: sidebar toggle, desktop only -->
    <button
      class="btn btn-ghost btn-sm btn-square hidden lg:flex"
      aria-label="Toggle sidebar"
      @click="toggleSidebar"
    >
      <Icon :name="open ? 'heroicons:x-mark' : 'heroicons:bars-3'" class="w-5 h-5" />
    </button>
  </header>
</template>

<script setup>
const router = useRouter()
const route = useRoute()
const { open, toggleSidebar } = useSidebar()

const homePaths = ['/', '/index', '/bookings', '/super-admin']

const canGoBack = computed(() => {
  if (homePaths.includes(route.path)) return false
  return true
})
</script>

<style scoped>
.safe-top {
  padding-top: env(safe-area-inset-top, 0px);
  height: calc(3.5rem + env(safe-area-inset-top, 0px));
}
</style>
