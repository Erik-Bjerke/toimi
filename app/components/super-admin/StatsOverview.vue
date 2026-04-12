<template>
  <!-- Loading skeleton -->
  <div v-if="!stats" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
    <div v-for="i in 7" :key="i" class="card bg-base-200 animate-pulse">
      <div class="card-body">
        <div class="h-4 bg-base-300 rounded w-24 mb-2" />
        <div class="h-8 bg-base-300 rounded w-16" />
      </div>
    </div>
  </div>

  <!-- Stats cards -->
  <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
    <div class="card bg-base-200">
      <div class="card-body">
        <div class="stat p-0">
          <div class="stat-title">Total Companies</div>
          <div class="stat-value text-primary">{{ stats.totalCompanies }}</div>
        </div>
      </div>
    </div>

    <div class="card bg-base-200">
      <div class="card-body">
        <div class="stat p-0">
          <div class="stat-title">Total Users</div>
          <div class="stat-value text-secondary">{{ stats.totalUsers }}</div>
        </div>
      </div>
    </div>

    <div class="card bg-base-200">
      <div class="card-body">
        <div class="stat p-0">
          <div class="stat-title">Active Subscriptions</div>
          <div class="stat-value text-accent">{{ stats.activeSubscriptions }}</div>
        </div>
      </div>
    </div>

    <div class="card bg-base-200">
      <div class="card-body">
        <div class="stat p-0">
          <div class="stat-title">Bookings (30 days)</div>
          <div class="stat-value">{{ stats.bookingsLast30Days }}</div>
        </div>
      </div>
    </div>

    <div class="card bg-base-200">
      <div class="card-body">
        <div class="stat p-0">
          <div class="stat-title">Upcoming Sessions</div>
          <div class="stat-value">{{ stats.upcomingSessions }}</div>
        </div>
      </div>
    </div>

    <div class="card bg-base-200">
      <div class="card-body">
        <div class="stat p-0">
          <div class="stat-title">Monthly Revenue</div>
          <div class="stat-value text-success">{{ formatCurrency(stats.monthlyRevenue) }}</div>
        </div>
      </div>
    </div>

    <div class="card bg-base-200">
      <div class="card-body">
        <div class="stat p-0">
          <div class="stat-title">System Health</div>
          <div class="stat-value">
            <span class="badge" :class="healthBadgeClass">{{ stats.systemHealth }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * Stats overview component for the super admin dashboard.
 * Displays key instance metrics in a card grid with loading skeleton.
 *
 * Validates: Requirement 30.2
 */
const props = defineProps({
  /** @type {Object|null} */
  stats: {
    type: Object,
    default: null,
  },
})

const healthBadgeClass = computed(() => {
  if (!props.stats) return 'badge-ghost'
  switch (props.stats.systemHealth) {
    case 'ok': return 'badge-success'
    case 'degraded': return 'badge-warning'
    case 'down': return 'badge-error'
    default: return 'badge-ghost'
  }
})

/**
 * Format a numeric value as currency.
 * @param {number|string} value
 * @returns {string}
 */
function formatCurrency(value) {
  const num = Number(value) || 0
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num)
}
</script>
