<template>
  <nav
    class="fixed bottom-0 left-0 right-0 z-30 bg-base-100/90 backdrop-blur-xl border-t border-base-300/50 lg:hidden pb-[env(safe-area-inset-bottom,0px)]"
    role="navigation"
    aria-label="Bottom navigation"
  >
    <div class="flex items-stretch justify-around h-16 px-2">
      <NuxtLink
        v-for="item in bottomItems"
        :key="item.to"
        :to="item.to"
        class="flex flex-col items-center justify-center flex-1 gap-0.5 transition-colors relative"
        :class="isActive(item.to) ? 'text-primary' : 'text-base-content/40 active:text-base-content/60'"
        :aria-current="isActive(item.to) ? 'page' : undefined"
      >
        <span
          v-if="isActive(item.to)"
          class="absolute top-0.5 w-10 h-1 rounded-full bg-primary"
        />
        <Icon :name="item.icon" class="w-6 h-6" />
        <span class="text-[11px] font-medium leading-tight">{{ item.label }}</span>
      </NuxtLink>

      <!-- Sidebar toggle as last item -->
      <button
        class="flex flex-col items-center justify-center flex-1 gap-0.5 text-base-content/40 active:text-base-content/60 relative"
        aria-label="Open menu"
        @click="toggleSidebar"
      >
        <Icon name="heroicons:bars-3" class="w-6 h-6" />
        <span class="text-[11px] font-medium leading-tight">More</span>
      </button>
    </div>
  </nav>
</template>

<script setup>
const { toggleSidebar } = useSidebar()
const { isAdmin, isStaff, isClient, isGuest, canAccess, PERMISSIONS } = usePermissions()

const route = useRoute()

/**
 * Bottom bar shows only the top 4 most-used items per role.
 * Staff members are filtered by their actual permissions.
 */
const bottomItems = computed(() => {
  if (route.path.startsWith('/super-admin')) {
    return [
      { label: 'Dashboard', icon: 'heroicons:chart-bar-square', to: '/super-admin' },
      { label: 'Companies', icon: 'heroicons:building-office-2', to: '/super-admin/companies' },
      { label: 'Users', icon: 'heroicons:users', to: '/super-admin/users' },
      { label: 'System', icon: 'heroicons:server-stack', to: '/super-admin/system' },
    ]
  }
  if (isAdmin.value) {
    return [
      { label: 'Bookings', icon: 'heroicons:calendar-days', to: '/bookings' },
      { label: 'Clients', icon: 'heroicons:user-group', to: '/clients' },
      { label: 'Services', icon: 'heroicons:wrench-screwdriver', to: '/services' },
      { label: 'Team', icon: 'heroicons:users', to: '/staff' },
    ]
  }
  if (isStaff.value) {
    // Staff: only show items they have permission for
    const candidates = [
      { label: 'Bookings', icon: 'heroicons:calendar-days', to: '/bookings', perm: PERMISSIONS.BOOKINGS.VIEW },
      { label: 'Clients', icon: 'heroicons:user-group', to: '/clients', perm: PERMISSIONS.CLIENTS.VIEW },
      { label: 'Services', icon: 'heroicons:wrench-screwdriver', to: '/services', perm: PERMISSIONS.SERVICES.VIEW },
      { label: 'Team', icon: 'heroicons:users', to: '/staff', perm: PERMISSIONS.TEAM.VIEW },
      { label: 'Invoices', icon: 'heroicons:document-text', to: '/invoices', perm: PERMISSIONS.INVOICES.VIEW },
      { label: 'Chat', icon: 'heroicons:chat-bubble-left-right', to: '/chat', perm: PERMISSIONS.CHAT.VIEW },
    ]
    return candidates.filter((item) => canAccess(item.perm)).slice(0, 4)
  }
  if (isClient.value || isGuest.value) {
    return [
      { label: 'Calendar', icon: 'heroicons:calendar', to: '/bookings' },
      { label: 'New', icon: 'heroicons:plus-circle', to: '/bookings/new' },
      { label: 'Resources', icon: 'heroicons:heart', to: '/resources' },
      { label: 'Chat', icon: 'heroicons:chat-bubble-left-right', to: '/chat' },
    ]
  }
  return []
})

function isActive(to) {
  return route.path === to || route.path.startsWith(to + '/')
}
</script>
