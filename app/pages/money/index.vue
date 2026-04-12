<template>
  <div class="p-4 max-w-5xl mx-auto space-y-6">
    <h1 class="text-2xl font-bold">{{ $t('money.title') }}</h1>

    <div v-if="!isAdmin" class="alert alert-error">
      <span>{{ $t('error.forbidden') }}</span>
    </div>

    <template v-else>
      <!-- Balance stats -->
      <div class="stats stats-vertical sm:stats-horizontal shadow w-full">
        <div class="stat">
          <div class="stat-title">{{ $t('money.availableBalance') }}</div>
          <div class="stat-value text-success">{{ formatCurrency(incomingPayout?.netAmount) }}</div>
          <div class="stat-desc">{{ $t('money.readyForPayout') }}</div>
        </div>
        <div class="stat">
          <div class="stat-title">{{ $t('money.pendingBalance') }}</div>
          <div class="stat-value text-warning">{{ formatCurrency(pendingTotal) }}</div>
          <div class="stat-desc">{{ $t('money.processingPayouts') }}</div>
        </div>
        <div class="stat">
          <div class="stat-title">{{ $t('money.totalPayouts') }}</div>
          <div class="stat-value">{{ formatCurrency(paidTotal) }}</div>
          <div class="stat-desc">{{ $t('money.allTimePaid') }}</div>
        </div>
      </div>

      <!-- Incoming payout preview -->
      <PayoutIncomingPayoutDetails
        v-if="incomingPayout"
        :data="incomingPayout"
        @request-payout="handleRequestPayout"
      />

      <!-- Quick links -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <NuxtLink to="/money/payouts" class="card card-bordered bg-base-100 shadow-sm hover:shadow-md transition-shadow">
          <div class="card-body p-4 text-center">
            <h3 class="font-semibold">{{ $t('payout.payouts') }}</h3>
            <p class="text-sm text-base-content/60">{{ $t('money.viewPayouts') }}</p>
          </div>
        </NuxtLink>
        <NuxtLink to="/money/payments" class="card card-bordered bg-base-100 shadow-sm hover:shadow-md transition-shadow">
          <div class="card-body p-4 text-center">
            <h3 class="font-semibold">{{ $t('nav.payments') }}</h3>
            <p class="text-sm text-base-content/60">{{ $t('money.viewPayments') }}</p>
          </div>
        </NuxtLink>
        <NuxtLink to="/money/bank-account" class="card card-bordered bg-base-100 shadow-sm hover:shadow-md transition-shadow">
          <div class="card-body p-4 text-center">
            <h3 class="font-semibold">{{ $t('money.bankAccount') }}</h3>
            <p class="text-sm text-base-content/60">{{ $t('money.manageBankAccount') }}</p>
          </div>
        </NuxtLink>
      </div>

      <!-- Loading -->
      <div v-if="loading" class="flex justify-center py-8">
        <span class="loading loading-spinner loading-lg" />
      </div>
    </template>
  </div>
</template>

<script setup>
definePageMeta({
  layout: 'default',
  middleware: 'auth',
})

const { isAdmin } = usePermissions()
const { payouts, incomingPayout, loading, fetchPayouts, fetchIncomingPayout, createPayout } = usePayouts()

const pendingTotal = computed(() => {
  return payouts.value
    .filter((p) => p.status === 'pending')
    .reduce((sum, p) => sum + (p.amount || 0), 0)
})

const paidTotal = computed(() => {
  return payouts.value
    .filter((p) => p.status === 'paid')
    .reduce((sum, p) => sum + (p.amount || 0), 0)
})

onMounted(async () => {
  if (isAdmin.value) {
    await Promise.all([fetchPayouts(), fetchIncomingPayout()])
  }
})

async function handleRequestPayout() {
  await createPayout()
  await Promise.all([fetchPayouts(), fetchIncomingPayout()])
}

function formatCurrency(amount) {
  if (amount == null) return '—'
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
  }).format(amount / 100)
}
</script>
