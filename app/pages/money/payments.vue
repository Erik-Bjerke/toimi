<template>
  <div class="p-4 max-w-5xl mx-auto space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="text-2xl font-bold">{{ $t('money.payments') }}</h1>
      <NuxtLink to="/money" class="btn btn-ghost btn-sm">
        {{ $t('common.back') }}
      </NuxtLink>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="flex justify-center py-12">
      <span class="loading loading-spinner loading-lg" />
    </div>

    <!-- Empty state -->
    <div v-else-if="!completedSessions.length" class="text-center py-12 text-base-content/50">
      <p>{{ $t('common.noResults') }}</p>
    </div>

    <!-- Payments table -->
    <div v-else class="overflow-x-auto">
      <table class="table table-zebra w-full">
        <thead>
          <tr>
            <th>{{ $t('common.date') }}</th>
            <th>{{ $t('service.title') }}</th>
            <th>{{ $t('common.amount') }}</th>
            <th>{{ $t('money.paymentMethod') }}</th>
            <th>{{ $t('common.status') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="session in completedSessions" :key="session.id">
            <td>{{ formatDate(session.start_time || session.created_at) }}</td>
            <td>{{ session.service_name || '—' }}</td>
            <td>{{ formatCurrency(session.price) }}</td>
            <td>
              <span class="badge badge-sm badge-ghost">
                {{ session.payment_method || $t('money.notSet') }}
              </span>
            </td>
            <td>
              <span class="badge badge-sm badge-success">
                {{ $t('booking.completed') }}
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
definePageMeta({
  layout: 'default',
  middleware: 'auth',
})

const { sessions, loading, fetchSessions } = useServiceSessions()

const completedSessions = computed(() => {
  return sessions.value.filter((s) => s.status === 'completed' && s.price)
})

onMounted(() => {
  fetchSessions({ status: 'completed' })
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
