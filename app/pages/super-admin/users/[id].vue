<template>
  <div class="p-6 space-y-6">
    <div class="flex items-center gap-2">
      <button class="btn btn-ghost btn-sm" @click="navigateTo('/super-admin/users')">← Back</button>
      <h1 class="text-2xl font-bold">User Details</h1>
    </div>

    <div v-if="loading" class="flex justify-center py-12">
      <span class="loading loading-spinner loading-lg" />
    </div>

    <template v-else-if="user">
      <!-- User info card -->
      <div class="card bg-base-200">
        <div class="card-body">
          <div class="flex items-center gap-4">
            <div v-if="user.photo" class="avatar">
              <div class="w-16 rounded-full">
                <img :src="user.photo" :alt="user.name" />
              </div>
            </div>
            <div v-else class="avatar placeholder">
              <div class="bg-neutral text-neutral-content w-16 rounded-full">
                <span class="text-xl">{{ initials }}</span>
              </div>
            </div>
            <div>
              <h2 class="card-title">{{ user.name || 'Unnamed' }}</h2>
              <p v-if="user.is_super_admin" class="badge badge-primary badge-sm">Super Admin</p>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
            <div>
              <span class="text-sm text-base-content/60">Phone</span>
              <p>{{ user.phone || '—' }}</p>
            </div>
            <div>
              <span class="text-sm text-base-content/60">Email</span>
              <p>{{ user.email || '—' }}</p>
            </div>
            <div>
              <span class="text-sm text-base-content/60">Created</span>
              <p>{{ user.created_at ? new Date(user.created_at).toLocaleDateString() : '—' }}</p>
            </div>
          </div>
        </div>
      </div>

      <!-- Memberships table -->
      <div v-if="user.memberships?.length" class="card bg-base-200">
        <div class="card-body">
          <h2 class="card-title">Memberships</h2>
          <div class="overflow-x-auto">
            <table class="table table-zebra w-full">
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Role</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="m in user.memberships" :key="m.id">
                  <td>{{ m.company_name || m.company_id }}</td>
                  <td><span class="badge badge-sm badge-outline">{{ m.role }}</span></td>
                  <td>
                    <span class="badge badge-sm" :class="m.enabled ? 'badge-success' : 'badge-error'">
                      {{ m.enabled ? 'Active' : 'Disabled' }}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- Edit form -->
      <div class="card bg-base-200">
        <div class="card-body">
          <h2 class="card-title">Edit User</h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-2">
            <div class="form-control">
              <label class="label"><span class="label-text">Name</span></label>
              <input v-model="form.name" type="text" class="input input-bordered" />
            </div>
            <div class="form-control">
              <label class="label"><span class="label-text">Phone</span></label>
              <input v-model="form.phone" type="text" class="input input-bordered" />
            </div>
            <div class="form-control">
              <label class="label"><span class="label-text">Email</span></label>
              <input v-model="form.email" type="email" class="input input-bordered" />
            </div>
            <div class="form-control">
              <label class="label cursor-pointer justify-start gap-2">
                <input v-model="form.is_super_admin" type="checkbox" class="toggle toggle-primary" />
                <span class="label-text">Super Admin</span>
              </label>
            </div>
          </div>
          <div class="card-actions mt-4">
            <button class="btn btn-primary btn-sm" :disabled="actionLoading" @click="saveUser">
              Save Changes
            </button>
          </div>
        </div>
      </div>
    </template>

    <div v-else class="text-center py-12 text-base-content/60">User not found</div>
  </div>
</template>

<script setup>
/**
 * Super admin user detail page.
 * View/edit user info, view memberships.
 *
 * Validates: Requirement 30.4
 */
definePageMeta({
  layout: 'super-admin',
  middleware: ['auth', 'super-admin'],
})

const route = useRoute()
const { fetchUser, updateUser } = useSuperAdmin()

const user = ref(null)
const loading = ref(false)
const actionLoading = ref(false)

const form = ref({
  name: '',
  phone: '',
  email: '',
  is_super_admin: false,
})

const initials = computed(() => {
  if (!user.value?.name) return '?'
  return user.value.name
    .split(' ')
    .map(w => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
})

async function loadUser() {
  loading.value = true
  try {
    const data = await fetchUser(route.params.id)
    user.value = data.user
    form.value = {
      name: data.user.name || '',
      phone: data.user.phone || '',
      email: data.user.email || '',
      is_super_admin: !!data.user.is_super_admin,
    }
  } finally {
    loading.value = false
  }
}

async function saveUser() {
  actionLoading.value = true
  try {
    await updateUser(route.params.id, form.value)
    await loadUser()
  } finally {
    actionLoading.value = false
  }
}

onMounted(() => {
  loadUser()
})
</script>
