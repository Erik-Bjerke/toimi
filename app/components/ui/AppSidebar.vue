<template>
  <!-- ═══ MOBILE: overlay backdrop ═══ -->
  <Teleport to="body">
    <Transition name="fade">
      <div
        v-if="open"
        class="fixed inset-0 bg-black/40 z-40 lg:hidden"
        @click="closeSidebar"
      />
    </Transition>
  </Teleport>

  <!-- ═══ MOBILE: overlay drawer ═══ -->
  <Teleport to="body">
    <Transition name="slide">
      <aside
        v-if="open"
        role="navigation"
        aria-label="Main navigation"
        class="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] bg-base-100 shadow-xl flex flex-col lg:hidden"
      >
        <SidebarContent :show-header="false" @close="closeSidebar" @logout="handleLogout" />
      </aside>
    </Transition>
  </Teleport>

  <!-- ═══ DESKTOP: full-height sidebar, no header ═══ -->
  <aside
    v-if="open"
    role="navigation"
    aria-label="Main navigation"
    class="hidden lg:flex w-72 bg-base-100 border-r border-base-300 flex-col shrink-0 fixed inset-y-0 left-0 z-40"
  >
    <SidebarContent :show-header="false" @logout="handleLogout" />
  </aside>
</template>

<script setup>
import SidebarContent from './SidebarContent.vue'

const { open, closeSidebar } = useSidebar()
const { logout } = useAuth()

async function handleLogout() {
  closeSidebar()
  await logout()
}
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
