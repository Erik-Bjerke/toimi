<template>
  <div class="p-4 max-w-5xl mx-auto space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="text-2xl font-bold">{{ $t('payout.payoutDetail') }}</h1>
      <NuxtLink to="/money/payouts" class="btn btn-ghost btn-sm">
        {{ $t('common.back') }}
      </NuxtLink>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="flex justify-center py-12">
      <span class="loading loading-spinner loading-lg" />
    </div>

    <template v-else-if="currentPayout">
      <!-- Payout header -->
      <div class="card card-bordered bg-base-100 shadow-sm">
        <div class="card-body space-y-3">
          <div class="flex items-center gap-3">
            <span class="badge badge-lg" :class="statusBadgeClass(currentPayout.status)">
              {{ $t(`payout.${currentPayout.status}`) }}
            </span>
          </div>

          <div class="stats stats-vertical sm:stats-horizontal w-full">
            <div class="stat">
              <div class="stat-title">{{ $t('common.amount') }}</div>
              <div class="stat-value text-lg">{{ formatCurrency(currentPayout.amount) }}</div>
            </div>
            <div class="stat">
              <div class="stat-title">{{ $t('payout.fees') }}</div>
              <div class="stat-value text-lg text-error">{{ formatCurrency(currentPayout.fees) }}</div>
            </div>
            <div class="stat">
              <div class="stat-title">{{ $t('payout.net') }}</div>
              <div class="stat-value text-lg text-success">
                {{ formatCurrency((currentPayout.amount || 0) + (currentPayout.fees || 0)) }}
              </div>
            </div>
          </div>

          <div v-if="currentPayout.arrival_date" class="text-sm text-base-content/60">
            {{ $t('payout.arrivalDate') }}: {{ formatDate(currentPayout.arrival_date) }}
          </div>
          <div class="text-sm text-base-content/60">
            {{ $t('invoice.createdDate') }}: {{ formatDate(currentPayout.created_at) }}
          </div>
        </div>
      </div>

      <!-- Line items table -->
      <div v-if="currentPayout.items?.length" class="space-y-3">
        <h2 class="text-lg font-semibold">{{ $t('payout.lineItems') }}</h2>
        <div class="overflow-x-auto">
          <table class="table table-zebra w-full">
            <thead>
              <tr>
                <th>{{ $t('payout.session') }}</th>
                <th>{{ $t('common.price') }}</th>
                <th>{{ $t('payout.fees') }}</th>
                <th>{{ $t('payout.net') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in currentPayout.items" :key="item.id">
                <td>{{ item.description || item.session_id || '—' }}</td>
                <td>{{ formatCurrency(item.price) }}</td>
                <td>{{ formatCurrency((item.fee || 0) + (item.app_fee || 0) + (item.stripe_fee || 0)) }}</td>
                <td>{{ formatCurrency(item.net) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div v-else class="text-center py-8 text-base-content/50">
        <p>{{ $t('payout.noItems') }}</p>
      </div>
    </template>

    <div v-else class="text-center py-12 text-base-content/50">
      <p>{{ $t('common.noResults') }}</p>
    </div>
  </div>
</template>

<script setup>
definePageMeta({
  layout: 'default',
  middleware: 'auth',
})

const route = useRoute()
const { currentPayout, loading, fetchPayout } = usePayouts()

onMounted(() => {
  fetchPayout(route.params.id)
})

function statusBadgeClass(status) {
  const map = {
    pending: 'badge-warning',
    paid: 'badge-success',
    failed: 'badge-error',
  }
  return map[status] || 'badge-ghost'
}

function formatCurrency(amount) {
  if (amount == null) return '—'
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
  }).format(amount / 100)
}

function formatDate(dateStr) {
  if (!dateStr) return ''
  return new Date(dateStr).toLocaleDateString()
}
</script>
