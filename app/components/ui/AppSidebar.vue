<template>
  <!-- Mobile hamburger button (rendered outside sidebar for layout positioning) -->
  <Teleport to="body">
    <button
      class="btn btn-ghost btn-sm fixed top-3 left-3 z-40 lg:hidden"
      aria-label="Open menu"
      @click="toggleMobile"
    >
      <Icon name="heroicons:bars-3" class="w-6 h-6" />
    </button>
  </Teleport>

  <!-- Mobile overlay -->
  <Teleport to="body">
    <Transition name="fade">
      <div
        v-if="mobileOpen"
        class="fixed inset-0 bg-black/50 z-40 lg:hidden"
        @click="closeMobile"
      />
    </Transition>
  </Teleport>

  <!-- Sidebar -->
  <aside
    role="navigation"
    aria-label="Main navigation"
    class="flex flex-col bg-base-200 border-r border-base-300 h-screen shrink-0 transition-all duration-200"
    :class="[
      collapsed ? 'w-16' : 'w-64',
      mobileOpen
        ? 'fixed inset-y-0 left-0 z-50 w-64 shadow-xl'
        : 'hidden lg:flex',
    ]"
  >
    <!-- Header: logo + collapse toggle -->
    <div class="flex items-center justify-between p-3 border-b border-base-300">
      <span v-if="!collapsed" class="font-bold text-lg truncate">Toimi</span>
      <button
        class="btn btn-ghost btn-sm btn-square hidden lg:flex"
        aria-label="Toggle sidebar"
        @click="toggleCollapsed"
      >
        <Icon
          :name="collapsed ? 'heroicons:chevron-right' : 'heroicons:chevron-left'"
          class="w-4 h-4"
        />
      </button>
      <!-- Mobile close -->
      <button
        class="btn btn-ghost btn-sm btn-square lg:hidden"
        aria-label="Close menu"
        @click="closeMobile"
      >
        <Icon name="heroicons:x-mark" class="w-5 h-5" />
      </button>
    </div>

    <!-- User info section -->
    <div v-if="user" class="p-3 border-b border-base-300">
      <div class="flex items-center gap-3" :class="collapsed ? 'justify-center' : ''">
        <!-- Avatar: photo or initials -->
        <div class="avatar" :class="collapsed ? '' : ''">
          <div class="w-9 h-9 rounded-full bg-primary text-primary-content flex items-center justify-center text-sm font-bold overflow-hidden">
            <img v-if="user.photo" :src="user.photo" :alt="user.name" class="w-full h-full object-cover" loading="lazy" />
            <span v-else>{{ initials }}</span>
          </div>
        </div>
        <div v-if="!collapsed" class="min-w-0 flex-1">
          <div class="text-sm font-medium truncate">{{ user.name }}</div>
          <div class="badge badge-xs badge-outline mt-0.5">{{ roleBadge }}</div>
        </div>
      </div>
      <!-- Company name (clickable to switch if multiple memberships) -->
      <button
        v-if="!collapsed && activeMembership?.company_name && hasMultipleMemberships"
        class="btn btn-ghost btn-xs w-full justify-start gap-1 mt-2 text-base-content/60 hover:text-base-content"
        @click="openSwitcher"
      >
        <Icon name="heroicons:building-office-2" class="w-3.5 h-3.5 shrink-0" />
        <span class="truncate text-xs">{{ activeMembership.company_name }}</span>
        <Icon name="heroicons:chevron-up-down" class="w-3 h-3 shrink-0 ml-auto" />
      </button>
      <div
        v-else-if="!collapsed && activeMembership?.company_name"
        class="flex items-center gap-1 mt-2 text-xs text-base-content/50 px-1"
      >
        <Icon name="heroicons:building-office-2" class="w-3.5 h-3.5 shrink-0" />
        <span class="truncate">{{ activeMembership.company_name }}</span>
      </div>
    </div>

    <!-- Company Switcher modal -->
    <AuthCompanySwitcher />

    <!-- Persistent navigation section -->
    <div class="flex-1 overflow-y-auto p-2">
      <UiSidebarNav :items="navItems" :collapsed="collapsed" @navigate="closeMobile" />

      <!-- Contextual section divider -->
      <div v-if="contextualControls.length" class="divider my-2 px-2" />

      <!-- Contextual controls -->
      <UiSidebarContext :controls="contextualControls" :collapsed="collapsed" />
    </div>

    <!-- Bottom section: theme toggle + logout -->
    <div class="border-t border-base-300 p-2 flex flex-col gap-1">
      <div class="flex items-center" :class="collapsed ? 'justify-center' : 'px-1'">
        <UiThemeToggle />
        <span v-if="!collapsed" class="text-xs text-base-content/50 ml-2">Theme</span>
      </div>
      <button
        class="btn btn-ghost btn-sm w-full gap-2 text-error"
        :class="collapsed ? 'px-2 justify-center' : 'justify-start'"
        :title="collapsed ? 'Logout' : undefined"
        aria-label="Logout"
        @click="handleLogout"
      >
        <Icon name="heroicons:arrow-right-on-rectangle" class="w-5 h-5 shrink-0" />
        <span v-if="!collapsed">Logout</span>
      </button>
    </div>
  </aside>
</template>

<script setup>
const { user } = useAuth()
const { logout } = useAuth()
const { navItems } = useNavigation()
const { collapsed, mobileOpen, contextualControls, toggleCollapsed, closeMobile, toggleMobile } = useSidebar()
const { activeMembership } = usePermissions()
const { hasMultipleMemberships, openSwitcher } = useCompanySwitcher()

const initials = computed(() => {
  if (!user.value?.name) return '?'
  return user.value.name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
})

const roleBadge = computed(() => {
  if (!activeMembership.value) return ''
  const role = activeMembership.value.role
  const labels = {
    super_admin: 'Super Admin',
    admin: 'Admin',
    staff: 'Staff',
    client: 'Client',
    guest: 'Guest',
  }
  return labels[role] || role
})

async function handleLogout() {
  closeMobile()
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
</style>
