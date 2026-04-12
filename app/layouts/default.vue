<template>
  <div class="flex min-h-screen" :data-theme="theme">
    <!-- Skip to content link for keyboard users -->
    <a
      href="#main-content"
      class="sr-only focus:not-sr-only focus:absolute focus:z-[100] focus:top-2 focus:left-2 focus:px-4 focus:py-2 focus:bg-primary focus:text-primary-content focus:rounded-lg focus:shadow-lg"
    >
      Skip to main content
    </a>

    <UiAppSidebar />
    <!-- Main content -->
    <main id="main-content" class="flex-1 min-w-0 pl-0 lg:pl-0" role="main">
      <slot />
    </main>
  </div>
</template>

<script setup>
const { theme } = useTheme()
</script>
