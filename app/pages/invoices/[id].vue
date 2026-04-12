<template>
  <div class="p-4 max-w-3xl mx-auto space-y-6">
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-3">
        <NuxtLink to="/invoices" class="btn btn-ghost btn-sm">← {{ $t('common.back') }}</NuxtLink>
        <h1 class="text-2xl font-bold">{{ $t('invoice.title') }}</h1>
      </div>
      <button
        v-if="canDelete && currentInvoice"
        type="button"
        class="btn btn-error btn-outline btn-sm"
        @click="handleDelete"
      >
        {{ $t('common.delete') }}
      </button>
    </div>

    <!-- Loading -->
    <div v-if="loading && !isNew" class="flex justify-center py-12">
      <span class="loading loading-spinner loading-lg" />
    </div>

    <!-- Create new invoice -->
    <template v-else-if="isNew">
      <InvoiceForm
        mode="create"
        @submit="handleCreate"
        @cancel="navigateTo('/invoices')"
      />
    </template>

    <template v-else-if="currentInvoice">
      <!-- Invoice header card -->
      <div class="card bg-base-100 shadow-sm border border-base-300">
        <div class="card-body space-y-3">
          <div class="flex flex-wrap items-center gap-3">
            <span class="badge" :class="statusBadgeClass(currentInvoice.status)">
              {{ $t(`invoice.${currentInvoice.status}`) }}
            </span>
            <span class="text-sm text-base-content/60">
              {{ $t('invoice.createdDate') }}: {{ formatDate(currentInvoice.created_at) }}
            </span>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div class="text-sm text-base-content/60">{{ $t('invoice.client') }}</div>
              <div class="font-medium">{{ currentInvoice.user_name || currentInvoice.user_id }}</div>
            </div>
            <div>
              <div class="text-sm text-base-content/60">{{ $t('common.total') }}</div>
              <div class="font-bold text-lg">{{ formatCurrency(currentInvoice.total) }}</div>
            </div>
            <div>
              <div class="text-sm text-base-content/60">{{ $t('invoice.dueDate') }}</div>
              <div>{{ currentInvoice.due_date ? formatDate(currentInvoice.due_date) : '—' }}</div>
            </div>
            <div>
              <div class="text-sm text-base-content/60">{{ $t('invoice.vat') }}</div>
              <div>
                {{ currentInvoice.include_vat ? `${$t('common.yes')} (${currentInvoice.tax_rate || 0}%)` : $t('common.no') }}
              </div>
            </div>
          </div>

          <div v-if="currentInvoice.notes">
            <div class="text-sm text-base-content/60">{{ $t('common.notes') }}</div>
            <div class="text-sm">{{ currentInvoice.notes }}</div>
          </div>
        </div>
      </div>

      <!-- Invoice items -->
      <InvoiceItemsList
        :items="currentInvoice.items || []"
        :editable="canEdit"
        @delete-item="handleDeleteItem"
      />

      <!-- Edit form (admin/staff only) -->
      <InvoiceForm
        v-if="canEdit"
        mode="edit"
        :invoice="currentInvoice"
        @submit="handleUpdate"
        @cancel="navigateTo('/invoices')"
      />
    </template>
  </div>
</template>

<script setup>
definePageMeta({
  layout: 'default',
  middleware: 'auth',
})

const route = useRoute()
const { t } = useI18n()
const { currentInvoice, loading, fetchInvoice, createInvoice, updateInvoice, deleteInvoice, deleteInvoiceItem } = useInvoices()
const { canAccess, PERMISSIONS } = usePermissions()

const canEdit = computed(() => canAccess(PERMISSIONS.INVOICES.EDIT))
const canDelete = computed(() => canAccess(PERMISSIONS.INVOICES.DELETE))

const isNew = computed(() => route.params.id === 'new')

onMounted(() => {
  if (!isNew.value) {
    fetchInvoice(route.params.id)
  }
})

async function handleUpdate(data) {
  await updateInvoice(route.params.id, data)
}

async function handleCreate(data) {
  const invoice = await createInvoice(data)
  if (invoice?.id) {
    navigateTo(`/invoices/${invoice.id}`)
  }
}

async function handleDeleteItem(itemId) {
  await deleteInvoiceItem(route.params.id, itemId)
}

async function handleDelete() {
  if (!confirm(t('invoice.deleteConfirm'))) return
  try {
    await deleteInvoice(route.params.id)
    navigateTo('/invoices')
  } catch (err) {
    console.error('Failed to delete invoice:', err)
  }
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
