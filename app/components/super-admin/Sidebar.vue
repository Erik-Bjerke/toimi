<template>
  <aside
    role="navigation"
    aria-label="Super admin navigation"
    class="flex flex-col bg-base-200 border-r border-base-300 h-screen shrink-0 w-64"
  >
    <div class="flex items-center p-3 border-b border-base-300">
      <span class="font-bold text-lg">Super Admin</span>
    </div>

    <nav class="flex-1 overflow-y-auto p-2 space-y-1">
      <NuxtLink
        v-for="item in navItems"
        :key="item.to"
        :to="item.to"
        class="btn btn-ghost btn-sm w-full justify-start gap-2"
        :class="{ 'btn-active': route.path === item.to }"
      >
        <Icon :name="item.icon" class="w-5 h-5 shrink-0" />
        {{ item.label }}
      </NuxtLink>
    </nav>

    <div class="border-t border-base-300 p-2">
      <button
        class="btn btn-ghost btn-sm w-full gap-2 text-error justify-start"
        aria-label="Logout"
        @click="handleLogout"
      >
        <Icon name="heroicons:arrow-right-on-rectangle" class="w-5 h-5 shrink-0" />
        Logout
      </button>
    </div>
  </aside>
</template>

<script setup>
const route = useRoute()
const { logout } = useSuperAdminAuth()

const navItems = [
  { to: '/super-admin', label: 'Dashboard', icon: 'heroicons:chart-bar-square' },
  { to: '/super-admin/companies', label: 'Companies', icon: 'heroicons:building-office-2' },
  { to: '/super-admin/users', label: 'Users', icon: 'heroicons:users' },
  { to: '/super-admin/subscriptions', label: 'Subscriptions', icon: 'heroicons:credit-card' },
  { to: '/super-admin/config', label: 'Config', icon: 'heroicons:cog-6-tooth' },
  { to: '/super-admin/gateways', label: 'Payment Gateways', icon: 'heroicons:banknotes' },
  { to: '/super-admin/settings', label: 'Email & Services', icon: 'heroicons:envelope' },
  { to: '/super-admin/system', label: 'System', icon: 'heroicons:server-stack' },
  { to: '/super-admin/maintenance', label: 'Maintenance', icon: 'heroicons:wrench-screwdriver' },
  { to: '/super-admin/audit', label: 'Audit Log', icon: 'heroicons:clipboard-document-list' },
]

async function handleLogout() {
  await logout()
}
</script>
