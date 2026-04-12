<template>
  <div class="min-h-screen bg-base-200/50" :data-theme="theme">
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
      class="min-h-screen pt-[calc(3.5rem+env(safe-area-inset-top,0px))] pb-[calc(4.5rem+env(safe-area-inset-bottom,0px))] lg:pb-0 transition-[margin-left] duration-200"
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
