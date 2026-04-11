<template>
  <div class="flex flex-col items-center justify-center min-h-[60vh] p-6">
    <div class="text-center mb-8">
      <h1 class="text-3xl font-bold mb-2">
        Welcome{{ user?.name ? ', ' + user.name : '' }}!
      </h1>
      <p class="text-base-content/60">
        {{ hasMultipleMemberships ? 'Select a company to get started.' : 'Setting things up...' }}
      </p>
    </div>

    <!-- Multiple memberships: show company selector inline -->
    <div v-if="hasMultipleMemberships" class="w-full max-w-sm">
      <ul class="menu bg-base-200 rounded-box gap-1 w-full">
        <li v-for="membership in memberships" :key="membership.id">
          <button
            class="flex items-center gap-3 w-full"
            @click="selectAndNavigate(membership)"
          >
            <div class="avatar placeholder">
              <div class="bg-neutral text-neutral-content w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold">
                {{ companyInitial(membership.company_name) }}
              </div>
            </div>
            <div class="flex-1 min-w-0 text-left">
              <div class="font-medium truncate">{{ membership.company_name }}</div>
              <div class="text-xs opacity-60 capitalize">{{ formatRole(membership.role) }}</div>
            </div>
            <Icon name="heroicons:chevron-right" class="w-5 h-5 opacity-40" />
          </button>
        </li>
      </ul>
    </div>

    <!-- Loading state while auto-selecting -->
    <div v-else-if="loading" class="flex flex-col items-center gap-3">
      <span class="loading loading-spinner loading-lg text-primary" />
      <p class="text-sm text-base-content/50">Loading your workspace...</p>
    </div>
  </div>
</template>

<script setup>
definePageMeta({
  layout: 'default',
  middleware: ['auth'],
})

const { user, memberships, loading } = useAuth()
const { hasMultipleMemberships, selectCompany, autoSelectIfSingle } = useCompanySwitcher()

/**
 * Get the first letter of a company name for the avatar.
 * @param {string} name
 * @returns {string}
 */
function companyInitial(name) {
  return name ? name.charAt(0).toUpperCase() : '?'
}

/**
 * Format a role string for display.
 * @param {string} role
 * @returns {string}
 */
function formatRole(role) {
  const labels = {
    super_admin: 'Super Admin',
    admin: 'Admin',
    staff: 'Staff',
    client: 'Client',
    guest: 'Guest',
  }
  return labels[role] || role
}

/**
 * Select a company and navigate to the dashboard.
 * @param {Object} membership
 */
function selectAndNavigate(membership) {
  selectCompany(membership)
  navigateTo('/')
}

// Auto-select if single membership and redirect
onMounted(() => {
  if (autoSelectIfSingle()) {
    navigateTo('/')
  }
})
</script>
