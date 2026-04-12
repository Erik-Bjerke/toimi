<template>
  <!-- User info (regular users only, not super admin) -->
  <div v-if="user && !isSuperAdminRoute" class="px-4 py-4 border-b border-base-300/50 shrink-0">
    <div class="flex items-center gap-3">
      <div class="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center text-sm font-bold overflow-hidden shrink-0 ring-2 ring-primary/20">
        <img v-if="user.photo" :src="user.photo" :alt="user.name" class="w-full h-full object-cover" loading="lazy" />
        <span v-else>{{ initials }}</span>
      </div>
      <div class="min-w-0 flex-1">
        <div class="text-sm font-semibold truncate">{{ user.name }}</div>
        <div class="badge badge-xs badge-soft badge-primary mt-0.5">{{ roleBadge }}</div>
      </div>
    </div>
    <button
      v-if="activeMembership?.company_name && hasMultipleMemberships"
      class="btn btn-ghost btn-xs w-full justify-start gap-1.5 mt-3 text-base-content/50 hover:text-base-content"
      @click="openSwitcher"
    >
      <Icon name="heroicons:building-office-2" class="w-3.5 h-3.5 shrink-0" />
      <span class="truncate text-xs">{{ activeMembership.company_name }}</span>
      <Icon name="heroicons:chevron-up-down" class="w-3 h-3 shrink-0 ml-auto" />
    </button>
    <div
      v-else-if="activeMembership?.company_name"
      class="flex items-center gap-1.5 mt-3 text-xs text-base-content/40 px-1"
    >
      <Icon name="heroicons:building-office-2" class="w-3.5 h-3.5 shrink-0" />
      <span class="truncate">{{ activeMembership.company_name }}</span>
    </div>
  </div>

  <!-- Super admin label -->
  <div v-if="isSuperAdminRoute" class="px-4 py-4 border-b border-base-300/50 shrink-0">
    <div class="flex items-center gap-2">
      <div class="w-8 h-8 rounded-lg bg-error/10 text-error flex items-center justify-center">
        <Icon name="heroicons:shield-check" class="w-4 h-4" />
      </div>
      <span class="text-sm font-semibold text-base-content/70">Super Admin</span>
    </div>
  </div>

  <AuthCompanySwitcher />

  <!-- Navigation -->
  <div class="flex-1 overflow-y-auto py-3 px-3">
    <UiSidebarNav :items="navItems" :collapsed="false" @navigate="$emit('navigate')" />

    <div v-if="contextualControls.length" class="divider my-3 text-xs text-base-content/30">Page Controls</div>
    <UiSidebarContext :controls="contextualControls" :collapsed="false" />
  </div>

  <!-- Logout -->
  <div class="border-t border-base-300/50 p-3 shrink-0">
    <button
      class="btn btn-ghost btn-sm w-full justify-start gap-2 text-base-content/50 hover:text-error hover:bg-error/5"
      aria-label="Logout"
      @click="handleLogout"
    >
      <Icon name="heroicons:arrow-right-on-rectangle" class="w-5 h-5 shrink-0" />
      <span>Logout</span>
    </button>
  </div>
</template>

<script setup>
defineEmits(['navigate'])

const route = useRoute()
const { user } = useAuth()
const { logout: userLogout } = useAuth()
const { logout: superAdminLogout } = useSuperAdminAuth()
const { navItems } = useNavigation()
const { contextualControls, closeSidebar } = useSidebar()
const { activeMembership } = usePermissions()
const { hasMultipleMemberships, openSwitcher } = useCompanySwitcher()

const isSuperAdminRoute = computed(() => route.path.startsWith('/super-admin'))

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
  closeSidebar()
  if (isSuperAdminRoute.value) {
    await superAdminLogout()
  } else {
    await userLogout()
  }
}
</script>
