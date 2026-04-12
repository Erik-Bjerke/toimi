<template>
  <div class="p-4 max-w-5xl mx-auto">
    <h1 class="text-2xl font-bold mb-6">Settings</h1>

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

const { isAdmin } = usePermissions()

const settingsNav = computed(() => {
  if (!isAdmin.value) {
    return [
      { label: 'Notifications', icon: 'heroicons:bell', to: '/settings/notifications' },
    ]
  }

  return [
    { label: 'Business Details', icon: 'heroicons:building-storefront', to: '/settings/company' },
    { label: 'Application', icon: 'heroicons:cog-6-tooth', to: '/settings/app' },
    { label: 'Chat', icon: 'heroicons:chat-bubble-left-right', to: '/settings/chat' },
    { label: 'Notifications', icon: 'heroicons:bell', to: '/settings/notifications' },
    { label: 'Subscription', icon: 'heroicons:sparkles', to: '/settings/subscription' },
  ]
})

const route = useRoute()

function isActive(to) {
  return route.path === to
}
</script>
