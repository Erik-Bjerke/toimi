<template>
  <div class="card bg-base-100 shadow-sm border border-base-300">
    <div class="card-body p-4 space-y-3">
      <h3 class="font-medium">{{ $t('invoice.items') }}</h3>

      <div v-if="!items.length" class="text-center py-4 text-base-content/50 text-sm">
        {{ $t('invoice.noItems') }}
      </div>

      <div v-else class="overflow-x-auto">
        <table class="table table-sm w-full">
          <thead>
            <tr>
              <th>{{ $t('common.description') }}</th>
              <th class="text-right">{{ $t('common.amount') }}</th>
              <th v-if="hasSessionLinks">{{ $t('invoice.session') }}</th>
              <th v-if="editable" />
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in items" :key="item.id">
              <td>{{ item.description }}</td>
              <td class="text-right">{{ formatCurrency(item.amount) }}</td>
              <td v-if="hasSessionLinks">
                <NuxtLink
                  v-if="item.session_id"
                  :to="`/bookings/${item.session_id}`"
                  class="link link-primary text-xs"
                >
                  {{ $t('invoice.viewSession') }}
                </NuxtLink>
                <span v-else class="text-base-content/40">—</span>
              </td>
              <td v-if="editable">
                <button
                  type="button"
                  class="btn btn-ghost btn-xs text-error"
                  @click="emit('delete-item', item.id)"
                >
                  {{ $t('common.delete') }}
                </button>
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr class="font-bold">
              <td>{{ $t('common.total') }}</td>
              <td class="text-right">{{ formatCurrency(totalAmount) }}</td>
              <td v-if="hasSessionLinks" />
              <td v-if="editable" />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * InvoiceItemsList — displays invoice items in a DaisyUI table.
 * Props: items array, editable boolean.
 * Emits: delete-item.
 */
const props = defineProps({
  items: { type: Array, default: () => [] },
  editable: { type: Boolean, default: false },
})

const emit = defineEmits(['delete-item'])

const hasSessionLinks = computed(() => props.items.some((i) => i.session_id))

const totalAmount = computed(() =>
  props.items.reduce((sum, item) => sum + (item.amount || 0), 0),
)

function formatCurrency(amount) {
  if (amount == null) return '—'
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
  }).format(amount / 100)
}
</script>
