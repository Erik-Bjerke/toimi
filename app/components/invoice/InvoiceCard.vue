<template>
  <div
    class="card card-bordered bg-base-100 shadow-sm hover:shadow-md transition-shadow cursor-pointer"
    @click="emit('select', invoice)"
  >
    <div class="card-body p-4 space-y-2">
      <div class="flex items-center justify-between">
        <span class="badge badge-sm" :class="statusBadgeClass">
          {{ $t(`invoice.${invoice.status}`) }}
        </span>
        <span class="text-xs text-base-content/50">
          {{ invoice.due_date ? formatDate(invoice.due_date) : '' }}
        </span>
      </div>

      <div class="font-medium truncate">
        {{ invoice.user_name || invoice.user_id }}
      </div>

      <div class="text-lg font-bold">
        {{ formatCurrency(invoice.total) }}
      </div>

      <div v-if="invoice.due_date" class="text-xs text-base-content/60">
        {{ $t('invoice.dueDate') }}: {{ formatDate(invoice.due_date) }}
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * InvoiceCard — displays invoice summary in a DaisyUI card.
 * Props: invoice object. Emits: select.
 */
const props = defineProps({
  invoice: { type: Object, required: true },
})

const emit = defineEmits(['select'])

const statusBadgeClass = computed(() => {
  const map = {
    draft: 'badge-ghost',
    sent: 'badge-info',
    paid: 'badge-success',
    overdue: 'badge-error',
  }
  return map[props.invoice.status] || 'badge-ghost'
})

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
