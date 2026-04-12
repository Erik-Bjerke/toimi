<template>
  <div class="p-4 lg:p-6 max-w-2xl mx-auto space-y-5">
    <!-- Forbidden for non-admins -->
    <div v-if="!isAdmin" class="alert alert-error">
      <Icon name="heroicons:shield-exclamation" class="w-5 h-5" />
      <span>{{ $t('error.forbidden') }}</span>
    </div>

    <!-- Loading -->
    <div v-else-if="loading" class="flex justify-center py-16">
      <span class="loading loading-spinner loading-md text-primary" />
    </div>

    <template v-else>
      <!-- Status alert for cancelled/expired -->
      <div v-if="subscription && (subscription.status === 'cancelled' || subscription.status === 'expired')" class="alert alert-error alert-sm">
        <Icon name="heroicons:exclamation-triangle" class="w-4 h-4" />
        <span class="text-sm">{{ $t(`subscription.alert.${subscription.status}`) }}</span>
      </div>

      <!-- Past due warning -->
      <div v-if="subscription && subscription.status === 'past_due'" class="alert alert-warning alert-sm">
        <Icon name="heroicons:exclamation-triangle" class="w-4 h-4" />
        <span class="text-sm">{{ $t('subscription.alert.past_due') }}</span>
      </div>

      <!-- No subscription -->
      <div v-if="!subscription" class="card bg-base-100 shadow-sm">
        <div class="card-body items-center text-center py-12">
          <div class="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mb-3">
            <Icon name="heroicons:credit-card" class="w-6 h-6" />
          </div>
          <h2 class="font-semibold">{{ $t('subscription.noSubscription') }}</h2>
          <p class="text-sm text-base-content/50 mt-1">{{ $t('subscription.noSubscriptionDesc') }}</p>
          <button class="btn btn-primary btn-sm mt-4" :disabled="checkoutLoading" @click="handleCheckout">
            <span v-if="checkoutLoading" class="loading loading-spinner loading-xs" />
            {{ $t('subscription.subscribe') }}
          </button>
        </div>
      </div>

      <!-- Subscription details -->
      <div v-else class="card bg-base-100 shadow-sm">
        <div class="card-body p-5 space-y-4">
          <div class="flex items-center justify-between">
            <h2 class="text-sm font-semibold text-base-content/70 uppercase tracking-wider">{{ $t('subscription.currentPlan') }}</h2>
            <span class="badge badge-sm" :class="statusBadgeClass">
              {{ $t(`subscription.status.${statusLabel}`) }}
            </span>
          </div>

          <div class="divide-y divide-base-200">
            <div class="flex justify-between py-2.5">
              <span class="text-sm text-base-content/60">{{ $t('subscription.planName') }}</span>
              <span class="text-sm font-medium">{{ subscription.plan_name || '—' }}</span>
            </div>
            <div class="flex justify-between py-2.5">
              <span class="text-sm text-base-content/60">{{ $t('subscription.billingPeriod') }}</span>
              <span class="text-sm font-medium">{{ formatInterval(subscription.plan_interval) }}</span>
            </div>
            <div v-if="subscription.plan_amount" class="flex justify-between py-2.5">
              <span class="text-sm text-base-content/60">{{ $t('subscription.planAmount') }}</span>
              <span class="text-sm font-medium tabular-nums">{{ formatAmount(subscription.plan_amount, subscription.plan_currency) }}</span>
            </div>
            <div v-if="subscription.current_period_end" class="flex justify-between py-2.5">
              <span class="text-sm text-base-content/60">{{ $t('subscription.nextPayment') }}</span>
              <span class="text-sm font-medium">{{ formatDate(subscription.current_period_end) }}</span>
            </div>
            <div v-if="subscription.status === 'trialing' && subscription.trial_end" class="flex justify-between py-2.5">
              <span class="text-sm text-base-content/60">{{ $t('subscription.trialEnds') }}</span>
              <span class="text-sm font-medium">{{ formatDate(subscription.trial_end) }}</span>
            </div>
          </div>

          <div class="flex justify-end pt-2">
            <button class="btn btn-primary btn-sm" :disabled="checkoutLoading" @click="handleCheckout">
              <span v-if="checkoutLoading" class="loading loading-spinner loading-xs" />
              {{ $t('subscription.changePlan') }}
            </button>
          </div>
        </div>
      </div>

      <!-- Checkout error -->
      <div v-if="checkoutError" class="alert alert-error alert-sm">
        <span class="text-sm">{{ checkoutError }}</span>
      </div>
    </template>
  </div>
</template>

<script setup>
definePageMeta({
  middleware: 'auth',
})

const { t } = useI18n()
const { isAdmin } = usePermissions()
const { subscription, loading, fetchSubscription, checkout, statusLabel, statusBadgeClass } = useSubscription()

const checkoutLoading = ref(false)
const checkoutError = ref('')

onMounted(async () => {
  if (!isAdmin.value) return
  try {
    await fetchSubscription()
  } catch {
    // Error is handled by the composable
  }
})

async function handleCheckout() {
  checkoutError.value = ''
  checkoutLoading.value = true
  try {
    await checkout('default')
  } catch (err) {
    checkoutError.value = err?.data?.message || err?.message || t('subscription.checkoutFailed')
  } finally {
    checkoutLoading.value = false
  }
}

function formatInterval(interval) {
  if (!interval) return '—'
  switch (interval) {
    case 'month': return t('subscription.monthly')
    case 'year': return t('subscription.yearly')
    case 'week': return t('subscription.weekly')
    case 'day': return t('subscription.daily')
    default: return interval
  }
}

function formatAmount(amount, currency) {
  if (amount == null) return '—'
  const value = amount / 100
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: (currency || 'GBP').toUpperCase(),
    }).format(value)
  } catch {
    return `${value.toFixed(2)} ${(currency || '').toUpperCase()}`
  }
}

function formatDate(dateStr) {
  if (!dateStr) return '—'
  try {
    return new Date(dateStr).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
  } catch {
    return dateStr
  }
}
</script>
