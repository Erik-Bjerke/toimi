<template>
  <div class="p-6 space-y-6">
    <div class="flex items-center gap-2">
      <button class="btn btn-ghost btn-sm" @click="navigateTo('/super-admin/companies')">← Back</button>
      <h1 class="text-2xl font-bold">Company Details</h1>
    </div>

    <div v-if="loading" class="flex justify-center py-12">
      <span class="loading loading-spinner loading-lg" />
    </div>

    <template v-else-if="company">
      <!-- Company info card -->
      <div class="card bg-base-200">
        <div class="card-body">
          <h2 class="card-title">{{ company.name }}</h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-2">
            <div>
              <span class="text-sm text-base-content/60">Address</span>
              <p>{{ company.address || '—' }}</p>
            </div>
            <div>
              <span class="text-sm text-base-content/60">City</span>
              <p>{{ company.city || '—' }}</p>
            </div>
            <div>
              <span class="text-sm text-base-content/60">Business Type</span>
              <p>{{ company.business_type || '—' }}</p>
            </div>
            <div>
              <span class="text-sm text-base-content/60">Status</span>
              <p>
                <span class="badge" :class="company.enabled ? 'badge-success' : 'badge-error'">
                  {{ company.enabled ? 'Active' : 'Suspended' }}
                </span>
              </p>
            </div>
            <div>
              <span class="text-sm text-base-content/60">Members</span>
              <p>{{ company.memberCounts?.total ?? 0 }}</p>
            </div>
            <div>
              <span class="text-sm text-base-content/60">Subscription</span>
              <p>
                <span class="badge" :class="subscriptionBadgeClass(company.subscription?.status)">
                  {{ company.subscription?.status || 'none' }}
                </span>
              </p>
            </div>
          </div>

          <!-- Action buttons -->
          <div class="card-actions mt-4">
            <button
              v-if="company.enabled"
              class="btn btn-warning btn-sm"
              :disabled="actionLoading"
              @click="suspendCompany"
            >
              Suspend
            </button>
            <button
              v-else
              class="btn btn-success btn-sm"
              :disabled="actionLoading"
              @click="reactivateCompany"
            >
              Reactivate
            </button>
            <button
              class="btn btn-accent btn-sm"
              @click="navigateTo(`/sign-in?shadow=${company.id}`)"
            >
              Shadow Login
            </button>
          </div>
        </div>
      </div>

      <!-- Edit form -->
      <div class="card bg-base-200">
        <div class="card-body">
          <h2 class="card-title">Edit Company</h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-2">
            <div class="form-control">
              <label class="label"><span class="label-text">Name</span></label>
              <input v-model="form.name" type="text" class="input input-bordered" />
            </div>
            <div class="form-control">
              <label class="label"><span class="label-text">Address</span></label>
              <input v-model="form.address" type="text" class="input input-bordered" />
            </div>
            <div class="form-control">
              <label class="label"><span class="label-text">City</span></label>
              <input v-model="form.city" type="text" class="input input-bordered" />
            </div>
            <div class="form-control">
              <label class="label"><span class="label-text">Business Type</span></label>
              <input v-model="form.business_type" type="text" class="input input-bordered" />
            </div>
          </div>
          <div class="card-actions mt-4">
            <button class="btn btn-primary btn-sm" :disabled="actionLoading" @click="saveCompany">
              Save Changes
            </button>
          </div>
        </div>
      </div>
    </template>

    <div v-else class="text-center py-12 text-base-content/60">Company not found</div>
  </div>
</template>

<script setup>
/**
 * Super admin company detail page.
 * View/edit company info, suspend/reactivate, shadow login.
 *
 * Validates: Requirement 30.3
 */
definePageMeta({
  layout: 'super-admin',
  middleware: ['auth', 'super-admin'],
})

const route = useRoute()
const { fetchCompany, updateCompany } = useSuperAdmin()

const company = ref(null)
const loading = ref(false)
const actionLoading = ref(false)

const form = ref({
  name: '',
  address: '',
  city: '',
  business_type: '',
})

async function loadCompany() {
  loading.value = true
  try {
    const data = await fetchCompany(route.params.id)
    company.value = data.company
    form.value = {
      name: data.company.name || '',
      address: data.company.address || '',
      city: data.company.city || '',
      business_type: data.company.business_type || '',
    }
  } finally {
    loading.value = false
  }
}

async function suspendCompany() {
  actionLoading.value = true
  try {
    await updateCompany(route.params.id, { action: 'suspend' })
    await loadCompany()
  } finally {
    actionLoading.value = false
  }
}

async function reactivateCompany() {
  actionLoading.value = true
  try {
    await updateCompany(route.params.id, { action: 'reactivate' })
    await loadCompany()
  } finally {
    actionLoading.value = false
  }
}

async function saveCompany() {
  actionLoading.value = true
  try {
    await updateCompany(route.params.id, form.value)
    await loadCompany()
  } finally {
    actionLoading.value = false
  }
}

/**
 * Return DaisyUI badge class for subscription status.
 * @param {string|null} status
 * @returns {string}
 */
function subscriptionBadgeClass(status) {
  switch (status) {
    case 'active': return 'badge-success'
    case 'trialing': return 'badge-info'
    case 'past_due': return 'badge-warning'
    case 'canceled': return 'badge-error'
    case 'unpaid': return 'badge-error'
    default: return 'badge-ghost'
  }
}

onMounted(() => {
  loadCompany()
})
</script>
