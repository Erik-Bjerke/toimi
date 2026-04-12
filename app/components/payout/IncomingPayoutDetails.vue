<template>
  <div class="card card-bordered bg-base-100 shadow-sm">
    <div class="card-body p-4 space-y-3">
      <h3 class="card-title text-base">{{ $t('payout.incomingPayout') }}</h3>

      <div class="grid grid-cols-2 gap-2 text-sm">
        <div>
          <span class="text-base-content/60">{{ $t('payout.eligibleSessions') }}</span>
          <p class="font-semibold">{{ data.sessions?.length || 0 }}</p>
        </div>
        <div>
          <span class="text-base-content/60">{{ $t('payout.totalPrice') }}</span>
          <p class="font-semibold">{{ formatCurrency(data.totalPrice) }}</p>
        </div>
        <div>
          <span class="text-base-content/60">{{ $t('payout.fees') }}</span>
          <p class="font-semibold text-error">-{{ formatCurrency(data.totalFees) }}</p>
        </div>
        <div>
          <span class="text-base-content/60">{{ $t('payout.netAmount') }}</span>
          <p class="font-semibold text-success">{{ formatCurrency(data.netAmount) }}</p>
        </div>
      </div>

      <div v-if="data.sessions?.length" class="card-actions justify-end pt-2">
        <button class="btn btn-primary btn-sm" @click="emit('request-payout')">
          {{ $t('payout.requestPayout') }}
        </button>
      </div>

      <p v-else class="text-sm text-base-content/50">
        {{ $t('payout.noEligibleSessions') }}
      </p>
    </div>
  </div>
</template>

<script setup>
/**
 * IncomingPayoutDetails — incoming payout preview.
 * Props: data object with { sessions, totalPrice, totalFees, netAmount }
 * Emits: request-payout
 */
defineProps({
  data: { type: Object, required: true },
})

const emit = defineEmits(['request-payout'])

function formatCurrency(amount) {
  if (amount == null) return '—'
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
  }).format(amount / 100)
}
</script>
