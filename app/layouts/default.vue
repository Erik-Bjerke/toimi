<template>
  <div class="min-h-screen bg-base-100" :data-theme="theme">
    <!-- Skip to content link for keyboard users -->
    <a
      href="#main-content"
      class="sr-only focus:not-sr-only focus:absolute focus:z-[100] focus:top-2 focus:left-2 focus:px-4 focus:py-2 focus:bg-primary focus:text-primary-content focus:rounded-lg focus:shadow-lg"
    >
      Skip to main content
    </a>

    <!-- Top bar -->
    <UiAppTopBar />

    <!-- Sidebar (inline on desktop, overlay on mobile) -->
    <UiMainSidebar />

    <!-- Main content — shifts right on desktop when sidebar is open -->
    <main
      id="main-content"
      class="min-h-screen main-content transition-[margin-left] duration-200"
      :class="open ? 'lg:ml-72' : ''"
      role="main"
    >
      <slot />
    </main>

    <!-- Bottom bar — mobile only -->
    <UiAppBottomBar />
  </div>
</template>

<script setup>
const { theme } = useTheme()
const { open } = useSidebar()
</script>

<style scoped>
.main-content {
  padding-top: calc(3.5rem + env(safe-area-inset-top, 0px));
  padding-bottom: calc(4rem + env(safe-area-inset-bottom, 0px));
}
@media (min-width: 1024px) {
  .main-content {
    padding-bottom: 0;
  }
}
</style>
