<template>
  <!-- ═══ MOBILE: overlay backdrop ═══ -->
  <Teleport to="body">
    <Transition name="fade">
      <div
        v-if="open"
        class="fixed inset-0 bg-black/30 backdrop-blur-sm z-40 lg:hidden"
        @click="closeSidebar"
      />
    </Transition>
  </Teleport>

  <!-- ═══ MOBILE: overlay drawer ═══ -->
  <Teleport to="body">
    <Transition name="slide">
      <aside
        v-if="open"
        :data-theme="theme"
        role="navigation"
        aria-label="Main navigation"
        class="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] bg-base-100 shadow-2xl flex flex-col lg:hidden"
      >
        <SidebarInner @navigate="closeSidebar" />
      </aside>
    </Transition>
  </Teleport>

  <!-- ═══ DESKTOP: full-height inline sidebar ═══ -->
  <aside
    v-if="open"
    role="navigation"
    aria-label="Main navigation"
    class="hidden lg:flex w-72 bg-base-100 border-r border-base-300/50 flex-col shrink-0 fixed inset-y-0 left-0 z-40"
  >
    <SidebarInner />
  </aside>
</template>

<script setup>
import SidebarInner from './SidebarInner.vue'

const { open, closeSidebar } = useSidebar()
const { theme } = useTheme()
</script>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
.slide-enter-active,
.slide-leave-active {
  transition: transform 0.25s ease;
}
.slide-enter-from,
.slide-leave-to {
  transform: translateX(-100%);
}
</style>
