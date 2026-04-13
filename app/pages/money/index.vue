<template>
  <div class="p-4 lg:p-6 max-w-5xl mx-auto space-y-5">
    <h1 class="text-xl font-bold tracking-tight">{{ $t('money.title') }}</h1>

    <div v-if="!isAdmin" class="alert alert-error">
      <Icon name="heroicons:shield-exclamation" class="w-5 h-5" />
      <span>{{ $t('error.forbidden') }}</span>
    </div>

    <template v-else>
      <!-- Balance stats -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div class="card bg-base-100 shadow-sm">
          <div class="card-body p-4">
            <p class="text-xs text-base-content/50 uppercase tracking-wider">{{ $t('money.availableBalance') }}</p>
            <p class="text-2xl font-bold text-success tabular-nums mt-1">{{ formatCurrency(incomingPayout?.netAmount) }}</p>
            <p class="text-xs text-base-content/40 mt-0.5">{{ $t('money.readyForPayout') }}</p>
          </div>
        </div>
        <div class="card bg-base-100 shadow-sm">
          <div class="card-body p-4">
            <p class="text-xs text-base-content/50 uppercase tracking-wider">{{ $t('money.pendingBalance') }}</p>
            <p class="text-2xl font-bold text-warning tabular-nums mt-1">{{ formatCurrency(pendingTotal) }}</p>
            <p class="text-xs text-base-content/40 mt-0.5">{{ $t('money.processingPayouts') }}</p>
          </div>
        </div>
        <div class="card bg-base-100 shadow-sm">
          <div class="card-body p-4">
            <p class="text-xs text-base-content/50 uppercase tracking-wider">{{ $t('money.totalPayouts') }}</p>
            <p class="text-2xl font-bold tabular-nums mt-1">{{ formatCurrency(paidTotal) }}</p>
            <p class="text-xs text-base-content/40 mt-0.5">{{ $t('money.allTimePaid') }}</p>
          </div>
        </div>
      </div>

      <!-- Incoming payout preview -->
      <PayoutIncomingPayoutDetails
        v-if="incomingPayout"
        :data="incomingPayout"
        @request-payout="handleRequestPayout"
      />

      <!-- Quick links -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <NuxtLink to="/money/payouts" class="card bg-base-100 shadow-sm hover:shadow-md transition-shadow group">
          <div class="card-body p-4 flex-row items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0 group-hover:bg-primary/15 transition-colors">
              <Icon name="heroicons:banknotes" class="w-5 h-5" />
            </div>
            <div>
              <h3 class="font-medium text-sm">{{ $t('payout.payouts') }}</h3>
              <p class="text-xs text-base-content/50">{{ $t('money.viewPayouts') }}</p>
            </div>
          </div>
        </NuxtLink>
        <NuxtLink to="/money/payments" class="card bg-base-100 shadow-sm hover:shadow-md transition-shadow group">
          <div class="card-body p-4 flex-row items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-secondary/10 text-secondary flex items-center justify-center shrink-0 group-hover:bg-secondary/15 transition-colors">
              <Icon name="heroicons:credit-card" class="w-5 h-5" />
            </div>
            <div>
              <h3 class="font-medium text-sm">{{ $t('nav.payments') }}</h3>
              <p class="text-xs text-base-content/50">{{ $t('money.viewPayments') }}</p>
            </div>
          </div>
        </NuxtLink>
        <NuxtLink to="/money/bank-account" class="card bg-base-100 shadow-sm hover:shadow-md transition-shadow group">
          <div class="card-body p-4 flex-row items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-accent/10 text-accent flex items-center justify-center shrink-0 group-hover:bg-accent/15 transition-colors">
              <Icon name="heroicons:building-library" class="w-5 h-5" />
            </div>
            <div>
              <h3 class="font-medium text-sm">{{ $t('money.bankAccount') }}</h3>
              <p class="text-xs text-base-content/50">{{ $t('money.manageBankAccount') }}</p>
            </div>
          </div>
        </NuxtLink>
      </div>

      <!-- Loading -->
      <div v-if="loading" class="flex justify-center py-8">
        <span class="loading loading-spinner loading-md text-primary" />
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
const toast = useToast()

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

// Refetch data when company changes
useCompanyReactive(() => {
  if (isAdmin.value) {
    fetchPayouts()
    fetchIncomingPayout()
  }
})

onMounted(async () => {
  if (isAdmin.value) {
    await Promise.all([fetchPayouts(), fetchIncomingPayout()])
  }
})

async function handleRequestPayout() {
  try {
    await createPayout()
    await Promise.all([fetchPayouts(), fetchIncomingPayout()])
    toast.success('Payout requested successfully')
  } catch (err) {
    toast.error(err?.data?.message || 'Failed to request payout')
  }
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
