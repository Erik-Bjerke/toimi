<template>
  <header
    class="fixed top-0 left-0 right-0 z-30 bg-base-100 border-b border-base-300 flex items-center px-3 gap-2 h-14 safe-top transition-[left] duration-200"
    :class="open ? 'lg:left-72' : ''"
  >
    <!-- Left: back button when navigable -->
    <button
      v-if="canGoBack"
      class="btn btn-ghost btn-sm btn-square"
      aria-label="Go back"
      @click="router.back()"
    >
      <Icon name="heroicons:chevron-left" class="w-5 h-5" />
    </button>

    <!-- Section title -->
    <span class="font-semibold text-base truncate select-none">{{ sectionTitle }}</span>

    <div class="flex-1" />

    <UiThemeToggle />

    <!-- Right: sidebar toggle, desktop only -->
    <button
      class="btn btn-ghost btn-sm btn-square hidden lg:flex"
      aria-label="Toggle sidebar"
      @click="toggleSidebar"
    >
      <Icon :name="open ? 'heroicons:x-mark' : 'heroicons:bars-3'" class="w-5 h-5" />
    </button>
  </header>
</template>

<script setup>
const router = useRouter()
const route = useRoute()
const { open, toggleSidebar } = useSidebar()
const { isAdmin, isStaff, isClient, isGuest } = usePermissions()
const { navItems } = useNavigation()
const isDesktop = useMediaQuery('(min-width: 1024px)')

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
  const isSuperAdminRoute = path.startsWith('/super-admin')
  const items = isSuperAdminRoute ? superAdminNavItems : navItems.value
  const sorted = [...items].sort((a, b) => b.to.length - a.to.length)
  const match = sorted.find((item) => path === item.to || path.startsWith(item.to + '/'))
  return match?.label || ''
})

/** Paths that are always considered "home" (no back button on any device) */
const globalHomePaths = ['/', '/index']

/** Bottom-bar section roots per role — no back button on mobile for these */
const mobileMainPaths = computed(() => {
  if (route.path.startsWith('/super-admin')) return ['/super-admin', '/super-admin/companies', '/super-admin/users', '/super-admin/system']
  if (isAdmin.value || isStaff.value) return ['/bookings', '/clients', '/services', '/staff']
  if (isClient.value || isGuest.value) return ['/bookings', '/bookings/new', '/resources', '/chat']
  return []
})

/** Desktop home paths — just the landing page per role */
const desktopHomePaths = computed(() => {
  if (route.path.startsWith('/super-admin')) return ['/super-admin']
  return ['/bookings']
})

const canGoBack = computed(() => {
  if (globalHomePaths.includes(route.path)) return false

  if (isDesktop.value) {
    return !desktopHomePaths.value.includes(route.path)
  }

  // Mobile: hide back button on any bottom-bar section root
  return !mobileMainPaths.value.includes(route.path)
})
</script>

<style scoped>
.safe-top {
  padding-top: env(safe-area-inset-top, 0px);
  height: calc(3.5rem + env(safe-area-inset-top, 0px));
}
</style>
