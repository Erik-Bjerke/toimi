<template>
  <div
    class="card card-bordered bg-base-100 shadow-sm hover:shadow-md transition-shadow cursor-pointer"
    @click="emit('select', payout)"
  >
    <div class="card-body p-4 space-y-2">
      <div class="flex items-center justify-between">
        <span class="badge badge-sm" :class="statusBadgeClass">
          {{ $t(`payout.${payout.status}`) }}
        </span>
        <span class="text-xs text-base-content/50">
          {{ payout.created_at ? formatDate(payout.created_at) : '' }}
        </span>
      </div>

      <div class="text-lg font-bold">
        {{ formatCurrency(payout.amount) }}
      </div>

      <div class="flex justify-between text-sm text-base-content/60">
        <span>{{ $t('payout.fees') }}: {{ formatCurrency(payout.fees) }}</span>
        <span>{{ $t('payout.net') }}: {{ formatCurrency((payout.amount || 0) + (payout.fees || 0)) }}</span>
      </div>

      <div v-if="payout.arrival_date" class="text-xs text-base-content/50">
        {{ $t('payout.arrivalDate') }}: {{ formatDate(payout.arrival_date) }}
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * PayoutCard — displays payout summary in a DaisyUI card.
 * Props: payout object. Emits: select.
 */
const props = defineProps({
  payout: { type: Object, required: true },
})

const emit = defineEmits(['select'])

const statusBadgeClass = computed(() => {
  const map = {
    pending: 'badge-warning',
    paid: 'badge-success',
    failed: 'badge-error',
  }
  return map[props.payout.status] || 'badge-ghost'
})

function formatCurrency(amount) {
  if (amount == null) return '—'
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: props.payout.currency || 'EUR',
    minimumFractionDigits: 2,
  }).format(amount / 100)
}

function formatDate(dateStr) {
  if (!dateStr) return ''
  return new Date(dateStr).toLocaleDateString()
}
</script>
