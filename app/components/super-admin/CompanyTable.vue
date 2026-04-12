<template>
  <div class="overflow-x-auto">
    <table class="table table-zebra w-full">
      <thead>
        <tr>
          <th>Name</th>
          <th>City</th>
          <th>Members</th>
          <th>Subscription</th>
          <th>Status</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        <!-- Loading skeleton rows -->
        <template v-if="loading">
          <tr v-for="i in 5" :key="`skeleton-${i}`">
            <td v-for="j in 6" :key="j">
              <div class="h-4 bg-base-300 rounded animate-pulse w-20" />
            </td>
          </tr>
        </template>

        <template v-else-if="companies.length">
          <tr
            v-for="company in companies"
            :key="company.id"
            class="hover cursor-pointer"
            @click="navigateTo(`/super-admin/companies/${company.id}`)"
          >
            <td class="font-medium">{{ company.name }}</td>
            <td>{{ company.city || '—' }}</td>
            <td>{{ company.member_count ?? 0 }}</td>
            <td>
              <span class="badge badge-sm" :class="subscriptionBadgeClass(company.subscription_status)">
                {{ company.subscription_status || 'none' }}
              </span>
            </td>
            <td>
              <span class="badge badge-sm" :class="company.enabled ? 'badge-success' : 'badge-error'">
                {{ company.enabled ? 'Active' : 'Disabled' }}
              </span>
            </td>
            <td>
              <button class="btn btn-ghost btn-xs" @click.stop="navigateTo(`/super-admin/companies/${company.id}`)">
                View
              </button>
            </td>
          </tr>
        </template>

        <tr v-else>
          <td colspan="6" class="text-center text-base-content/60 py-8">No companies found</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup>
/**
 * Company table component for the super admin dashboard.
 * Displays a paginated, searchable list of companies.
 *
 * Validates: Requirement 30.3
 */
defineProps({
  /** @type {Array<Object>} */
  companies: {
    type: Array,
    default: () => [],
  },
  /** @type {number} */
  total: {
    type: Number,
    default: 0,
  },
  /** @type {boolean} */
  loading: {
    type: Boolean,
    default: false,
  },
})

defineEmits(['search', 'page-change'])

/**
 * Return DaisyUI badge class for subscription status.
 * @param {string|null} status
 * @returns {string}
 */
function subscriptionBadgeClass(status) {
  switch (status) {
    case 'active': return 'badge-success'
    case 'trialing': return 'badge-info'
    case 'past_due': return 'badge-warning'
    case 'canceled': return 'badge-error'
    case 'unpaid': return 'badge-error'
    default: return 'badge-ghost'
  }
}
</script>
