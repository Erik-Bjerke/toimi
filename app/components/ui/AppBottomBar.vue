<template>
  <nav
    class="fixed bottom-0 left-0 right-0 z-30 bg-base-100/80 backdrop-blur-lg border-t border-base-200 lg:hidden pb-[env(safe-area-inset-bottom,0px)]"
    role="navigation"
    aria-label="Bottom navigation"
  >
    <div class="flex items-stretch justify-around h-16">
      <NuxtLink
        v-for="item in bottomItems"
        :key="item.to"
        :to="item.to"
        class="flex flex-col items-center justify-center flex-1 gap-1 text-[10px] font-medium transition-colors relative"
        :class="isActive(item.to) ? 'text-primary' : 'text-base-content/40 active:text-base-content/60'"
        :aria-current="isActive(item.to) ? 'page' : undefined"
      >
        <span
          v-if="isActive(item.to)"
          class="absolute top-1 w-8 h-1 rounded-full bg-primary"
        />
        <Icon :name="item.icon" class="w-5 h-5" :class="isActive(item.to) ? '' : 'opacity-70'" />
        <span>{{ item.label }}</span>
      </NuxtLink>

      <!-- Sidebar toggle as last item -->
      <button
        class="flex flex-col items-center justify-center flex-1 gap-1 text-[10px] font-medium text-base-content/40 active:text-base-content/60 relative"
        aria-label="Open menu"
        @click="toggleSidebar"
      >
        <Icon name="heroicons:bars-3" class="w-5 h-5 opacity-70" />
        <span>More</span>
      </button>
    </div>
  </nav>
</template>

<script setup>
const { toggleSidebar } = useSidebar()
const { isAdmin, isStaff, isClient, isGuest } = usePermissions()

const route = useRoute()

/** Bottom bar shows only the top 4 most-used items per role */
const bottomItems = computed(() => {
  if (route.path.startsWith('/super-admin')) {
    return [
      { label: 'Dashboard', icon: 'heroicons:chart-bar-square', to: '/super-admin' },
      { label: 'Companies', icon: 'heroicons:building-office-2', to: '/super-admin/companies' },
      { label: 'Users', icon: 'heroicons:users', to: '/super-admin/users' },
      { label: 'System', icon: 'heroicons:server-stack', to: '/super-admin/system' },
    ]
  }
  if (isAdmin.value || isStaff.value) {
    return [
      { label: 'Bookings', icon: 'heroicons:calendar-days', to: '/bookings' },
      { label: 'Clients', icon: 'heroicons:user-group', to: '/clients' },
      { label: 'Services', icon: 'heroicons:wrench-screwdriver', to: '/services' },
      { label: 'Team', icon: 'heroicons:users', to: '/staff' },
    ]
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
