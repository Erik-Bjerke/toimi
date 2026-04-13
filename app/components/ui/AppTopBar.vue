<template>
  <header
    class="fixed top-0 left-0 right-0 z-30 bg-base-100/90 backdrop-blur-xl border-b border-base-300/50 flex items-center px-4 gap-3 h-[calc(3.5rem+env(safe-area-inset-top,0px))] pt-[env(safe-area-inset-top,0px)] transition-[left] duration-200"
    :class="open ? 'lg:left-72' : ''"
  >
    <!-- Left: back button when navigable -->
    <button
      v-if="canGoBack"
      class="btn btn-ghost btn-sm btn-circle"
      aria-label="Go back"
      @click="router.back()"
    >
      <Icon name="heroicons:chevron-left" class="w-5 h-5" />
    </button>

    <!-- Section title + company context -->
    <div class="min-w-0 flex-1">
      <h1 class="text-base font-semibold truncate select-none tracking-tight leading-tight">{{ sectionTitle }}</h1>
      <p
        v-if="companyName && !isSuperAdminRoute"
        class="text-[11px] text-base-content/40 truncate leading-tight"
      >
        {{ companyName }}
      </p>
    </div>

    <!-- Right actions -->
    <div class="flex items-center gap-1">
      <!-- Notifications bell (non-super-admin) -->
      <NuxtLink
        v-if="!isSuperAdminRoute"
        to="/settings/notifications"
        class="btn btn-ghost btn-sm btn-circle"
        aria-label="Notifications"
      >
        <Icon name="heroicons:bell" class="w-5 h-5" />
      </NuxtLink>

      <UiThemeToggle />

      <button
        class="btn btn-ghost btn-sm btn-circle hidden lg:inline-flex"
        aria-label="Toggle sidebar"
        @click="toggleSidebar"
      >
        <Icon :name="open ? 'heroicons:x-mark' : 'heroicons:bars-3'" class="w-5 h-5" />
      </button>
    </div>
  </header>
</template>

<script setup>
const router = useRouter()
const route = useRoute()
const { open, toggleSidebar } = useSidebar()
const { isAdmin, isStaff, isClient, isGuest, activeMembership } = usePermissions()
const { navItems } = useNavigation()
const isDesktop = useMediaQuery('(min-width: 1024px)')

const isSuperAdminRoute = computed(() => route.path.startsWith('/super-admin'))

const companyName = computed(() => activeMembership.value?.company_name || '')

/** Super admin nav items (separate auth, not in useNavigation) */
const superAdminNavItems = [
  { to: '/super-admin', label: 'Dashboard' },
  { to: '/super-admin/companies', label: 'Companies' },
  { to: '/super-admin/users', label: 'Users' },
  { to: '/super-admin/subscriptions', label: 'Subscriptions' },
  { to: '/super-admin/config', label: 'Config' },
  { to: '/super-admin/gateways', label: 'Payment Gateways' },
  { to: '/super-admin/settings', label: 'Email & Services' },
  { to: '/super-admin/system', label: 'System' },
  { to: '/super-admin/maintenance', label: 'Maintenance' },
  { to: '/super-admin/audit', label: 'Audit Log' },
]

/** Derive the current section title from nav items by matching the route */
const sectionTitle = computed(() => {
  const path = route.path
  const items = isSuperAdminRoute.value ? superAdminNavItems : navItems.value
  const sorted = [...items].sort((a, b) => b.to.length - a.to.length)
  const match = sorted.find((item) => path === item.to || path.startsWith(item.to + '/'))
  return match?.label || ''
})

const globalHomePaths = ['/', '/index']

const mobileMainPaths = computed(() => {
  if (isSuperAdminRoute.value) return ['/super-admin', '/super-admin/companies', '/super-admin/users', '/super-admin/system']
  if (isAdmin.value || isStaff.value) return ['/bookings', '/clients', '/services', '/staff']
  if (isClient.value || isGuest.value) return ['/bookings', '/bookings/new', '/resources', '/chat']
  return []
})

const desktopHomePaths = computed(() => {
  if (isSuperAdminRoute.value) return ['/super-admin']
  return ['/bookings']
})

const canGoBack = computed(() => {
  if (globalHomePaths.includes(route.path)) return false
  if (isDesktop.value) return !desktopHomePaths.value.includes(route.path)
  return !mobileMainPaths.value.includes(route.path)
})
</script>
