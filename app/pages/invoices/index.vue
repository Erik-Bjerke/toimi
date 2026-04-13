<template>
  <div class="p-4 max-w-5xl mx-auto space-y-6">
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-xl font-bold tracking-tight">{{ $t('invoice.invoices') }}</h1>
        <p v-if="invoices.length" class="text-xs text-base-content/40 mt-0.5">{{ invoices.length }} invoices</p>
      </div>
      <NuxtLink
        v-if="canCreate"
        to="/invoices/new"
        class="btn btn-primary btn-sm gap-1"
      >
        <Icon name="heroicons:plus" class="w-4 h-4" />
        {{ $t('invoice.createInvoice') }}
      </NuxtLink>
    </div>

    <!-- Forbidden -->
    <div v-if="!canView" class="alert alert-error">
      <span>{{ $t('error.forbidden') }}</span>
    </div>

    <template v-else>
      <!-- Filters -->
      <div class="flex flex-col sm:flex-row gap-2">
        <select
          v-model="statusFilter"
          class="select select-sm w-full sm:w-48"
          @change="loadInvoices"
        >
          <option value="">{{ $t('invoice.allStatuses') }}</option>
          <option value="draft">{{ $t('invoice.draft') }}</option>
          <option value="sent">{{ $t('invoice.sent') }}</option>
          <option value="paid">{{ $t('invoice.paid') }}</option>
          <option value="overdue">{{ $t('invoice.overdue') }}</option>
        </select>
        <UiAppDatePicker
          v-model="startDate"
          size="sm"
          class="w-full sm:w-44"
          :placeholder="$t('invoice.dateFrom')"
          @update:model-value="loadInvoices"
        />
        <UiAppDatePicker
          v-model="endDate"
          size="sm"
          class="w-full sm:w-44"
          :placeholder="$t('invoice.dateTo')"
          @update:model-value="loadInvoices"
        />
      </div>

      <!-- Loading -->
      <div v-if="loading" class="flex justify-center py-12">
        <span class="loading loading-spinner loading-lg" />
      </div>

      <!-- Empty state -->
      <div v-else-if="!invoices.length" class="card bg-base-100 shadow-sm">
        <div class="card-body items-center text-center py-16">
          <div class="w-12 h-12 rounded-full bg-base-200 flex items-center justify-center mb-2">
            <Icon name="heroicons:document-text" class="w-6 h-6 text-base-content/30" />
          </div>
          <p class="text-base-content/50 text-sm">{{ $t('common.noResults') }}</p>
        </div>
      </div>

      <!-- Invoices table -->
      <div v-else class="card bg-base-100 shadow-sm overflow-hidden">
        <div class="overflow-x-auto">
          <table class="table table-sm">
            <thead>
              <tr class="text-xs text-base-content/50 uppercase tracking-wider">
                <th>{{ $t('invoice.client') }}</th>
                <th>{{ $t('common.status') }}</th>
                <th>{{ $t('common.total') }}</th>
                <th class="hidden sm:table-cell">{{ $t('invoice.dueDate') }}</th>
                <th class="hidden md:table-cell">{{ $t('invoice.createdDate') }}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="inv in invoices"
                :key="inv.id"
                class="hover:bg-base-200/50 transition-colors cursor-pointer"
                @click="navigateTo(`/invoices/${inv.id}`)"
              >
                <td class="font-medium text-sm">{{ inv.user_name || inv.user_id }}</td>
                <td>
                  <span class="badge badge-xs badge-soft" :class="statusBadgeClass(inv.status)">
                    {{ $t(`invoice.${inv.status}`) }}
                  </span>
                </td>
                <td class="tabular-nums text-sm">{{ formatCurrency(inv.total) }}</td>
                <td class="hidden sm:table-cell text-sm text-base-content/60">{{ inv.due_date ? formatDate(inv.due_date) : '—' }}</td>
                <td class="hidden md:table-cell text-sm text-base-content/60">{{ formatDate(inv.created_at) }}</td>
                <td>
                  <NuxtLink :to="`/invoices/${inv.id}`" class="btn btn-ghost btn-xs">
                    <Icon name="heroicons:chevron-right" class="w-4 h-4" />
                  </NuxtLink>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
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

// Refetch data when company changes
useCompanyReactive(() => {
  if (canView.value) {
    loadInvoices()
  }
})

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
