<template>
  <nav
    class="fixed bottom-0 left-0 right-0 z-30 bg-base-100 border-t border-base-300 lg:hidden safe-bottom"
    role="navigation"
    aria-label="Bottom navigation"
  >
    <div class="flex items-stretch justify-around h-14">
      <NuxtLink
        v-for="item in bottomItems"
        :key="item.to"
        :to="item.to"
        class="flex flex-col items-center justify-center flex-1 gap-0.5 text-[10px] font-medium transition-colors"
        :class="isActive(item.to) ? 'text-primary' : 'text-base-content/50'"
        :aria-current="isActive(item.to) ? 'page' : undefined"
      >
        <Icon :name="item.icon" class="w-5 h-5" />
        <span>{{ item.label }}</span>
      </NuxtLink>

      <!-- Sidebar toggle as last item -->
      <button
        class="flex flex-col items-center justify-center flex-1 gap-0.5 text-[10px] font-medium text-base-content/50"
        aria-label="Open menu"
        @click="toggleSidebar"
      >
        <Icon name="heroicons:bars-3" class="w-5 h-5" />
        <span>More</span>
      </button>
    </div>
  </nav>
</template>

<script setup>
const { toggleSidebar } = useSidebar()
const { isSuperAdmin, isAdmin, isStaff, isClient, isGuest, activeMembership } = usePermissions()

const route = useRoute()

/** Bottom bar shows only the top 4 most-used items per role */
const bottomItems = computed(() => {
  if (isSuperAdmin.value) {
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

<style scoped>
.safe-bottom {
  padding-bottom: env(safe-area-inset-bottom, 0px);
}
</style>
