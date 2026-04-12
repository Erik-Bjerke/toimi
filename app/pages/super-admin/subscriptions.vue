<template>
  <div class="p-6 space-y-6">
    <h1 class="text-2xl font-bold">Subscriptions</h1>

    <!-- Status filter -->
    <div class="flex items-center gap-4">
      <select v-model="statusFilter" class="select select-bordered select-sm" @change="onFilterChange">
        <option value="">All statuses</option>
        <option value="active">Active</option>
        <option value="trialing">Trialing</option>
        <option value="past_due">Past Due</option>
        <option value="canceled">Canceled</option>
      </select>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="flex justify-center py-12">
      <span class="loading loading-spinner loading-lg" />
    </div>

    <!-- Table -->
    <div v-else class="overflow-x-auto">
      <table class="table table-sm">
        <thead>
          <tr>
            <th>Company</th>
            <th>Plan</th>
            <th>Amount</th>
            <th>Status</th>
            <th>Period End</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <template v-for="sub in subscriptions" :key="sub.id">
            <tr class="hover cursor-pointer" @click="toggleEdit(sub.id)">
              <td>{{ sub.company_name || sub.company_id }}</td>
              <td>{{ sub.plan_name || '—' }}</td>
              <td>{{ formatAmount(sub.plan_amount) }}</td>
              <td>
                <span class="badge badge-sm" :class="statusBadge(sub.status)">{{ sub.status }}</span>
              </td>
              <td>{{ formatDate(sub.current_period_end) }}</td>
              <td>
                <button class="btn btn-ghost btn-xs" @click.stop="toggleEdit(sub.id)">
                  {{ editingId === sub.id ? 'Close' : 'Edit' }}
                </button>
              </td>
            </tr>

            <!-- Inline edit row -->
            <tr v-if="editingId === sub.id">
              <td colspan="6">
                <div class="p-4 bg-base-300 rounded-lg space-y-3">
                  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div class="form-control">
                      <label class="label"><span class="label-text">Status</span></label>
                      <select v-model="editForm.status" class="select select-bordered select-sm">
                        <option value="active">Active</option>
                        <option value="trialing">Trialing</option>
                        <option value="past_due">Past Due</option>
                        <option value="canceled">Canceled</option>
                      </select>
                    </div>
                    <div class="form-control">
                      <label class="label"><span class="label-text">Plan Amount</span></label>
                      <input v-model.number="editForm.plan_amount" type="number" class="input input-bordered input-sm" />
                    </div>
                    <div class="form-control">
                      <label class="label"><span class="label-text">Max Staff</span></label>
                      <input v-model.number="editForm.max_staff" type="number" class="input input-bordered input-sm" />
                    </div>
                    <div class="form-control">
                      <label class="label"><span class="label-text">Trial End</span></label>
                      <input v-model="editForm.trial_end" type="date" class="input input-bordered input-sm" />
                    </div>
                  </div>
                  <div class="flex justify-end gap-2">
                    <button class="btn btn-ghost btn-sm" @click="editingId = null">Cancel</button>
                    <button class="btn btn-primary btn-sm" :disabled="saving" @click="saveSubscription(sub.id)">
                      <span v-if="saving" class="loading loading-spinner loading-xs" />
                      Save
                    </button>
                  </div>
                </div>
              </td>
            </tr>
          </template>
        </tbody>
      </table>

      <div v-if="!subscriptions.length" class="text-center py-8 text-base-content/60">
        No subscriptions found.
      </div>
    </div>

    <!-- Pagination -->
    <div v-if="totalPages > 1" class="flex justify-center">
      <div class="join">
        <button class="join-item btn btn-sm" :disabled="page <= 1" @click="onPageChange(page - 1)">«</button>
        <button class="join-item btn btn-sm btn-active">Page {{ page }} / {{ totalPages }}</button>
        <button class="join-item btn btn-sm" :disabled="page >= totalPages" @click="onPageChange(page + 1)">»</button>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * Super admin subscription management page.
 * Lists all subscriptions with status filter, pagination, and inline editing.
 *
 * Validates: Requirements 30.7
 */
definePageMeta({
  layout: 'super-admin',
  middleware: ['auth', 'super-admin'],
})

const { fetchSubscriptions, updateSubscription } = useSuperAdmin()

const subscriptions = ref([])
const total = ref(0)
const loading = ref(false)
const saving = ref(false)
const statusFilter = ref('')
const page = ref(1)
const limit = 20
const editingId = ref(null)
const editForm = reactive({ status: '', plan_amount: 0, max_staff: 0, trial_end: '' })

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / limit)))

async function loadSubscriptions() {
  loading.value = true
  try {
    const data = await fetchSubscriptions({
      limit,
      offset: (page.value - 1) * limit,
      status: statusFilter.value || undefined,
    })
    subscriptions.value = data.subscriptions
    total.value = data.total
  } finally {
    loading.value = false
  }
}

function onFilterChange() {
  page.value = 1
  loadSubscriptions()
}

function onPageChange(newPage) {
  page.value = newPage
  loadSubscriptions()
}

function toggleEdit(id) {
  if (editingId.value === id) {
    editingId.value = null
    return
  }
  const sub = subscriptions.value.find((s) => s.id === id)
  if (sub) {
    editForm.status = sub.status || ''
    editForm.plan_amount = sub.plan_amount || 0
    editForm.max_staff = sub.max_staff || 0
    editForm.trial_end = sub.trial_end ? sub.trial_end.slice(0, 10) : ''
  }
  editingId.value = id
}

async function saveSubscription(id) {
  saving.value = true
  try {
    await updateSubscription(id, {
      status: editForm.status,
      plan_amount: editForm.plan_amount,
      max_staff: editForm.max_staff,
      trial_end: editForm.trial_end || null,
    })
    editingId.value = null
    await loadSubscriptions()
  } finally {
    saving.value = false
  }
}

/**
 * @param {string} status
 * @returns {string}
 */
function statusBadge(status) {
  switch (status) {
    case 'active': return 'badge-success'
    case 'trialing': return 'badge-info'
    case 'past_due': return 'badge-warning'
    case 'canceled': return 'badge-error'
    default: return 'badge-ghost'
  }
}

/**
 * @param {number|string} amount
 * @returns {string}
 */
function formatAmount(amount) {
  const num = Number(amount) || 0
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
  }).format(num / 100)
}

/**
 * @param {string} date
 * @returns {string}
 */
function formatDate(date) {
  if (!date) return '—'
  return new Date(date).toLocaleDateString()
}

onMounted(() => {
  loadSubscriptions()
})
</script>
