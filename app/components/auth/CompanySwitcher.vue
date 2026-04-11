<template>
  <!-- Modal overlay -->
  <Teleport to="body">
    <div v-if="showSwitcher" class="modal modal-open z-50">
      <div class="modal-box max-w-sm">
        <h3 class="font-bold text-lg mb-4">Select Company</h3>

        <ul class="menu bg-base-200 rounded-box gap-1">
          <li v-for="membership in memberships" :key="membership.id">
            <button
              class="flex items-center gap-3 w-full"
              :class="{ active: activeMembership?.id === membership.id }"
              @click="selectCompany(membership)"
            >
              <div class="avatar placeholder">
                <div class="bg-neutral text-neutral-content w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold">
                  {{ companyInitial(membership.company_name) }}
                </div>
              </div>
              <div class="flex-1 min-w-0 text-left">
                <div class="font-medium truncate">{{ membership.company_name }}</div>
                <div class="text-xs opacity-60 capitalize">{{ formatRole(membership.role) }}</div>
              </div>
              <Icon
                v-if="activeMembership?.id === membership.id"
                name="heroicons:check-circle-solid"
                class="w-5 h-5 text-success shrink-0"
              />
            </button>
          </li>
        </ul>

        <div class="modal-action">
          <button class="btn btn-sm btn-ghost" @click="closeSwitcher">Cancel</button>
        </div>
      </div>
      <div class="modal-backdrop" @click="closeSwitcher" />
    </div>
  </Teleport>
</template>

<script setup>
const { memberships } = useAuth()
const { activeMembership } = usePermissions()
const { showSwitcher, selectCompany, closeSwitcher } = useCompanySwitcher()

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
</script>
