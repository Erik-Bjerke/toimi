<template>
  <div class="p-4 max-w-5xl mx-auto space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="text-2xl font-bold">{{ $t('invoice.invoices') }}</h1>
      <NuxtLink
        v-if="canCreate"
        to="/invoices/new"
        class="btn btn-primary btn-sm"
      >
        + {{ $t('invoice.createInvoice') }}
      </NuxtLink>
    </div>

    <!-- Forbidden -->
    <div v-if="!canView" class="alert alert-error">
      <span>{{ $t('error.forbidden') }}</span>
    </div>

    <template v-else>
      <!-- Filters -->
      <div class="flex flex-col sm:flex-row gap-3">
        <select
          v-model="statusFilter"
          class="select select-bordered w-full sm:w-48"
          @change="loadInvoices"
        >
          <option value="">{{ $t('invoice.allStatuses') }}</option>
          <option value="draft">{{ $t('invoice.draft') }}</option>
          <option value="sent">{{ $t('invoice.sent') }}</option>
          <option value="paid">{{ $t('invoice.paid') }}</option>
          <option value="overdue">{{ $t('invoice.overdue') }}</option>
        </select>
        <input
          v-model="startDate"
          type="date"
          class="input input-bordered w-full sm:w-44"
          :placeholder="$t('invoice.dateFrom')"
          @change="loadInvoices"
        />
        <input
          v-model="endDate"
          type="date"
          class="input input-bordered w-full sm:w-44"
          :placeholder="$t('invoice.dateTo')"
          @change="loadInvoices"
        />
      </div>

      <!-- Loading -->
      <div v-if="loading" class="flex justify-center py-12">
        <span class="loading loading-spinner loading-lg" />
      </div>

      <!-- Empty state -->
      <div v-else-if="!invoices.length" class="text-center py-12 text-base-content/50">
        <p>{{ $t('common.noResults') }}</p>
      </div>

      <!-- Invoices table -->
      <div v-else class="overflow-x-auto">
        <table class="table table-zebra w-full">
          <thead>
            <tr>
              <th>{{ $t('invoice.client') }}</th>
              <th>{{ $t('common.status') }}</th>
              <th>{{ $t('common.total') }}</th>
              <th>{{ $t('invoice.dueDate') }}</th>
              <th>{{ $t('invoice.createdDate') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="inv in invoices"
              :key="inv.id"
              class="hover cursor-pointer"
              @click="navigateTo(`/invoices/${inv.id}`)"
            >
              <td class="font-medium">{{ inv.user_name || inv.user_id }}</td>
              <td>
                <span class="badge badge-sm" :class="statusBadgeClass(inv.status)">
                  {{ $t(`invoice.${inv.status}`) }}
                </span>
              </td>
              <td>{{ formatCurrency(inv.total) }}</td>
              <td>{{ inv.due_date ? formatDate(inv.due_date) : '—' }}</td>
              <td>{{ formatDate(inv.created_at) }}</td>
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
const { invoices, loading, fetchInvoices } = useInvoices()
const { canAccess, isAdmin, isStaff, PERMISSIONS } = usePermissions()

const canView = computed(() => canAccess(PERMISSIONS.INVOICES.VIEW))
const canCreate = computed(() => canAccess(PERMISSIONS.INVOICES.CREATE))

const statusFilter = ref('')
const startDate = ref('')
const endDate = ref('')

onMounted(() => {
  if (canView.value) {
    loadInvoices()
  }
})

async function loadInvoices() {
  await fetchInvoices({
    status: statusFilter.value || undefined,
    startDate: startDate.value || undefined,
    endDate: endDate.value || undefined,
  })
}

function statusBadgeClass(status) {
  const map = {
    draft: 'badge-ghost',
    sent: 'badge-info',
    paid: 'badge-success',
    overdue: 'badge-error',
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
