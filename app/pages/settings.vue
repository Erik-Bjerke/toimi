<template>
  <div class="p-4 lg:p-6 max-w-5xl mx-auto">
    <h1 class="text-xl font-bold tracking-tight mb-5">Settings</h1>

    <div class="flex flex-col lg:flex-row gap-6">
      <!-- Settings sub-navigation -->
      <nav class="lg:w-56 shrink-0" aria-label="Settings sections">
        <ul class="menu bg-base-200 rounded-box w-full">
          <li v-for="item in settingsNav" :key="item.to">
            <NuxtLink
              :to="item.to"
              class="flex items-center gap-2"
              :class="isActive(item.to) ? 'active' : ''"
              :aria-current="isActive(item.to) ? 'page' : undefined"
            >
              <Icon :name="item.icon" class="w-4 h-4 shrink-0" />
              <span>{{ item.label }}</span>
            </NuxtLink>
          </li>
        </ul>
      </nav>

      <!-- Settings content -->
      <div class="flex-1 min-w-0">
        <NuxtPage />
      </div>
    </div>
  </div>
</template>

<script setup>
definePageMeta({
  layout: 'default',
  middleware: 'auth',
})

const { isAdmin, canAccess, PERMISSIONS } = usePermissions()

const settingsNav = computed(() => {
  const items = []

  if (canAccess(PERMISSIONS.SETTINGS.EDIT_COMPANY)) {
    items.push({ label: 'Business Details', icon: 'heroicons:building-storefront', to: '/settings/company' })
  }
  if (canAccess(PERMISSIONS.SETTINGS.EDIT_APP)) {
    items.push({ label: 'Application', icon: 'heroicons:cog-6-tooth', to: '/settings/app' })
  }
  if (canAccess(PERMISSIONS.SETTINGS.VIEW)) {
    items.push({ label: 'Chat', icon: 'heroicons:chat-bubble-left-right', to: '/settings/chat' })
  }

  // Notifications is always visible for authenticated users
  items.push({ label: 'Notifications', icon: 'heroicons:bell', to: '/settings/notifications' })

  if (canAccess(PERMISSIONS.SETTINGS.EDIT_SUBSCRIPTION)) {
    items.push({ label: 'Subscription', icon: 'heroicons:sparkles', to: '/settings/subscription' })
  }

  return items
})

const route = useRoute()

function isActive(to) {
  return route.path === to
}
</script>
