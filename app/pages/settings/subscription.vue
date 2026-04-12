<template>
  <div class="p-4 max-w-2xl mx-auto space-y-6">
    <h1 class="text-2xl font-bold">{{ $t('settings.subscription') }}</h1>

    <!-- Forbidden for non-admins -->
    <div v-if="!isAdmin" class="alert alert-error">
      <span>{{ $t('error.forbidden') }}</span>
    </div>

    <!-- Loading -->
    <div v-else-if="loading" class="flex justify-center py-12">
      <span class="loading loading-spinner loading-lg" />
    </div>

    <template v-else>
      <!-- Status alert for cancelled/expired -->
      <div v-if="subscription && (subscription.status === 'cancelled' || subscription.status === 'expired')" class="alert alert-error">
        <Icon name="heroicons:exclamation-triangle" class="w-5 h-5" />
        <span>{{ $t(`subscription.alert.${subscription.status}`) }}</span>
      </div>

      <!-- Past due warning -->
      <div v-if="subscription && subscription.status === 'past_due'" class="alert alert-warning">
        <Icon name="heroicons:exclamation-triangle" class="w-5 h-5" />
        <span>{{ $t('subscription.alert.past_due') }}</span>
      </div>

      <!-- No subscription -->
      <div v-if="!subscription" class="card bg-base-100 shadow">
        <div class="card-body items-center text-center">
          <h2 class="card-title">{{ $t('subscription.noSubscription') }}</h2>
          <p class="text-base-content/70">{{ $t('subscription.noSubscriptionDesc') }}</p>
          <div class="card-actions mt-4">
            <button class="btn btn-primary" :disabled="checkoutLoading" @click="handleCheckout">
              <span v-if="checkoutLoading" class="loading loading-spinner loading-sm" />
              {{ $t('subscription.subscribe') }}
            </button>
          </div>
        </div>
      </div>

      <!-- Subscription details -->
      <div v-else class="card bg-base-100 shadow">
        <div class="card-body space-y-4">
          <div class="flex items-center justify-between">
            <h2 class="card-title">{{ $t('subscription.currentPlan') }}</h2>
            <span class="badge" :class="statusBadgeClass">
              {{ $t(`subscription.status.${statusLabel}`) }}
            </span>
          </div>

          <!-- Plan name -->
          <div class="flex justify-between">
            <span class="text-base-content/70">{{ $t('subscription.planName') }}</span>
            <span class="font-medium">{{ subscription.plan_name || '—' }}</span>
          </div>

          <!-- Billing period -->
          <div class="flex justify-between">
            <span class="text-base-content/70">{{ $t('subscription.billingPeriod') }}</span>
            <span class="font-medium">{{ formatInterval(subscription.plan_interval) }}</span>
          </div>

          <!-- Plan amount -->
          <div v-if="subscription.plan_amount" class="flex justify-between">
            <span class="text-base-content/70">{{ $t('subscription.planAmount') }}</span>
            <span class="font-medium">
              {{ formatAmount(subscription.plan_amount, subscription.plan_currency) }}
            </span>
          </div>

          <!-- Next payment date -->
          <div v-if="subscription.current_period_end" class="flex justify-between">
            <span class="text-base-content/70">{{ $t('subscription.nextPayment') }}</span>
            <span class="font-medium">{{ formatDate(subscription.current_period_end) }}</span>
          </div>

          <!-- Trial end date -->
          <div v-if="subscription.status === 'trialing' && subscription.trial_end" class="flex justify-between">
            <span class="text-base-content/70">{{ $t('subscription.trialEnds') }}</span>
            <span class="font-medium">{{ formatDate(subscription.trial_end) }}</span>
          </div>

          <!-- Action button -->
          <div class="card-actions justify-end mt-2">
            <button class="btn btn-primary" :disabled="checkoutLoading" @click="handleCheckout">
              <span v-if="checkoutLoading" class="loading loading-spinner loading-sm" />
              {{ $t('subscription.changePlan') }}
            </button>
          </div>
        </div>
      </div>

      <!-- Checkout error -->
      <div v-if="checkoutError" class="alert alert-error">
        <span>{{ checkoutError }}</span>
      </div>
    </template>
  </div>
</template>

<script setup>
definePageMeta({
  layout: 'default',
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
    // Default plan ID — in a real app this would come from a plan selector
    await checkout('default')
  } catch (err) {
    checkoutError.value = err?.data?.message || err?.message || t('subscription.checkoutFailed')
  } finally {
    checkoutLoading.value = false
  }
}

/**
 * Format a billing interval for display.
 * @param {string} interval
 * @returns {string}
 */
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

/**
 * Format an amount in the smallest currency unit to a display string.
 * @param {number} amount — amount in cents/pence
 * @param {string} currency
 * @returns {string}
 */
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

/**
 * Format a date string for display.
 * @param {string} dateStr
 * @returns {string}
 */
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
