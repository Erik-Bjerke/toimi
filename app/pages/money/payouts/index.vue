<template>
  <div class="p-4 max-w-5xl mx-auto space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="text-2xl font-bold">{{ $t('payout.payouts') }}</h1>
      <div class="flex gap-2">
        <NuxtLink to="/money" class="btn btn-ghost btn-sm">
          {{ $t('common.back') }}
        </NuxtLink>
        <button class="btn btn-primary btn-sm" @click="handleRequestPayout">
          {{ $t('payout.requestPayout') }}
        </button>
      </div>
    </div>

    <div v-if="!isAdmin" class="alert alert-error">
      <span>{{ $t('error.forbidden') }}</span>
    </div>

    <template v-else>
      <!-- Incoming payout preview -->
      <PayoutIncomingPayoutDetails
        v-if="incomingPayout"
        :data="incomingPayout"
        @request-payout="handleRequestPayout"
      />

      <!-- Filters -->
      <UiFilterPanel
        v-model="filterValues"
        :filters="filterConfig"
        @apply="loadPayouts"
        @reset="loadPayouts"
      />

      <!-- Loading -->
      <div v-if="loading" class="flex justify-center py-12">
        <span class="loading loading-spinner loading-lg" />
      </div>

      <!-- Empty state -->
      <div v-else-if="!payouts.length" class="text-center py-12 text-base-content/50">
        <p>{{ $t('common.noResults') }}</p>
      </div>

      <!-- Payouts table -->
      <div v-else class="overflow-x-auto">
        <table class="table table-zebra w-full">
          <thead>
            <tr>
              <th>{{ $t('common.date') }}</th>
              <th>{{ $t('common.amount') }}</th>
              <th>{{ $t('payout.fees') }}</th>
              <th>{{ $t('payout.net') }}</th>
              <th>{{ $t('common.status') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="payout in payouts"
              :key="payout.id"
              class="hover:bg-base-200 cursor-pointer"
              @click="navigateTo(`/money/payouts/${payout.id}`)"
            >
              <td>{{ formatDate(payout.created_at) }}</td>
              <td>{{ formatCurrency(payout.amount) }}</td>
              <td>{{ formatCurrency(payout.fees) }}</td>
              <td>{{ formatCurrency((payout.amount || 0) + (payout.fees || 0)) }}</td>
              <td>
                <span class="badge badge-sm" :class="statusBadgeClass(payout.status)">
                  {{ $t(`payout.${payout.status}`) }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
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
const { payouts, incomingPayout, loading, fetchPayouts, fetchIncomingPayout, createPayout } = usePayouts()

const filterValues = ref({
  status: '',
  dateStart: '',
  dateEnd: '',
})

const filterConfig = computed(() => [
  {
    key: 'status',
    type: 'select',
    label: t('payout.allStatuses'),
    options: [
      { value: 'pending', label: t('payout.pending') },
      { value: 'paid', label: t('payout.paid') },
      { value: 'failed', label: t('payout.failed') },
    ],
  },
  {
    key: 'date',
    type: 'dateRange',
    label: t('common.date'),
  },
])

onMounted(async () => {
  if (isAdmin.value) {
    await Promise.all([loadPayouts(), fetchIncomingPayout()])
  }
})

async function loadPayouts() {
  await fetchPayouts({
    status: filterValues.value.status || undefined,
    startDate: filterValues.value.dateStart || undefined,
    endDate: filterValues.value.dateEnd || undefined,
  })
}

async function handleRequestPayout() {
  await createPayout()
  await Promise.all([loadPayouts(), fetchIncomingPayout()])
}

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
