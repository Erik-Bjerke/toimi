<template>
  <!-- Header -->
  <div v-if="showHeader" class="flex items-center justify-between h-14 px-4 border-b border-base-300 shrink-0">
    <span class="font-bold text-lg">Toimi</span>
    <button
      class="btn btn-ghost btn-sm btn-square"
      :aria-label="closeIcon === 'collapse' ? 'Collapse sidebar' : 'Close menu'"
      @click="$emit('close')"
    >
      <Icon :name="closeIcon === 'collapse' ? 'heroicons:chevron-left' : 'heroicons:x-mark'" class="w-5 h-5" />
    </button>
  </div>

  <!-- User info -->
  <div v-if="user" class="px-4 py-3 border-b border-base-300 shrink-0">
    <div class="flex items-center gap-3">
      <div class="w-10 h-10 rounded-full bg-primary text-primary-content flex items-center justify-center text-sm font-bold overflow-hidden shrink-0">
        <img v-if="user.photo" :src="user.photo" :alt="user.name" class="w-full h-full object-cover" loading="lazy" />
        <span v-else>{{ initials }}</span>
      </div>
      <div class="min-w-0 flex-1">
        <div class="text-sm font-medium truncate">{{ user.name }}</div>
        <div class="badge badge-xs badge-outline mt-0.5">{{ roleBadge }}</div>
      </div>
    </div>
    <!-- Company switcher -->
    <button
      v-if="activeMembership?.company_name && hasMultipleMemberships"
      class="btn btn-ghost btn-xs w-full justify-start gap-1 mt-2 text-base-content/60 hover:text-base-content"
      @click="openSwitcher"
    >
      <Icon name="heroicons:building-office-2" class="w-3.5 h-3.5 shrink-0" />
      <span class="truncate text-xs">{{ activeMembership.company_name }}</span>
      <Icon name="heroicons:chevron-up-down" class="w-3 h-3 shrink-0 ml-auto" />
    </button>
    <div
      v-else-if="activeMembership?.company_name"
      class="flex items-center gap-1 mt-2 text-xs text-base-content/50 px-1"
    >
      <Icon name="heroicons:building-office-2" class="w-3.5 h-3.5 shrink-0" />
      <span class="truncate">{{ activeMembership.company_name }}</span>
    </div>
  </div>

  <!-- Company Switcher modal -->
  <AuthCompanySwitcher />

  <!-- Navigation items -->
  <div class="flex-1 overflow-y-auto p-2">
    <UiSidebarNav :items="navItems" :collapsed="false" @navigate="$emit('close')" />

    <div v-if="contextualControls.length" class="divider my-2 px-2" />
    <UiSidebarContext :controls="contextualControls" :collapsed="false" />
  </div>

  <!-- Bottom: logout -->
  <div class="border-t border-base-300 p-2 shrink-0">
    <button
      class="btn btn-ghost btn-sm w-full justify-start gap-2 text-error"
      aria-label="Logout"
      @click="$emit('logout')"
    >
      <Icon name="heroicons:arrow-right-on-rectangle" class="w-5 h-5 shrink-0" />
      <span>Logout</span>
    </button>
  </div>
</template>

<script setup>
defineProps({
  showHeader: { type: Boolean, default: true },
  closeIcon: { type: String, default: 'close' },
})

defineEmits(['close', 'logout'])

const { user } = useAuth()
const { navItems } = useNavigation()
const { contextualControls } = useSidebar()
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
</script>
