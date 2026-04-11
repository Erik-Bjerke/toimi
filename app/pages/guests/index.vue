<template>
  <div class="p-4 max-w-4xl mx-auto space-y-6">
    <h1 class="text-2xl font-bold">Guest Access</h1>

    <!-- Grant guest form -->
    <div class="card bg-base-200 shadow-sm">
      <div class="card-body">
        <h2 class="card-title text-lg">Grant Guest Access</h2>
        <p class="text-sm text-base-content/60">
          Allow someone to view or manage your bookings and resources.
        </p>

        <div v-if="grantError" class="alert alert-error mt-2">
          <span>{{ grantError }}</span>
        </div>
        <div v-if="grantSuccess" class="alert alert-success mt-2">
          <span>Guest access granted successfully.</span>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
          <div class="form-control">
            <label class="label"><span class="label-text">Phone</span></label>
            <input
              v-model="form.phone"
              type="tel"
              class="input input-bordered"
              placeholder="+44..."
            />
          </div>
          <div class="form-control">
            <label class="label"><span class="label-text">Name</span></label>
            <input
              v-model="form.name"
              type="text"
              class="input input-bordered"
              placeholder="Guest name"
            />
          </div>
        </div>

        <div class="form-control mt-2">
          <label class="label"><span class="label-text">Permission Level</span></label>
          <select v-model="form.permissionLevel" class="select select-bordered w-full sm:w-64">
            <option value="read_only">Read Only</option>
            <option value="full">Full Access</option>
          </select>
        </div>

        <div class="card-actions justify-end mt-4">
          <button
            class="btn btn-primary btn-sm"
            :disabled="granting"
            @click="grantGuest"
          >
            <span v-if="granting" class="loading loading-spinner loading-xs" />
            Grant Access
          </button>
        </div>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="flex justify-center py-8">
      <span class="loading loading-spinner loading-lg" />
    </div>

    <!-- Empty state -->
    <div v-else-if="!guests.length" class="text-center py-8 text-base-content/50">
      <p>No guests granted yet.</p>
    </div>

    <!-- Guests list -->
    <div v-else class="overflow-x-auto">
      <table class="table table-zebra w-full">
        <thead>
          <tr>
            <th>Name</th>
            <th>Phone</th>
            <th>Permission</th>
            <th v-if="isAdmin">Granted By</th>
            <th />
          </tr>
        </thead>
        <tbody>
          <tr v-for="guest in guests" :key="guest.id" class="hover">
            <td>
              <div class="flex items-center gap-3">
                <div class="avatar placeholder">
                  <div class="w-8 h-8 rounded-full bg-base-300 text-base-content flex items-center justify-center text-xs">
                    <img v-if="guest.user_photo" :src="guest.user_photo" class="rounded-full object-cover" />
                    <span v-else>{{ guestInitials(guest) }}</span>
                  </div>
                </div>
                <span class="font-medium">{{ guest.user_name }}</span>
              </div>
            </td>
            <td>{{ guest.user_phone }}</td>
            <td>
              <span
                class="badge badge-sm"
                :class="guest.guest_permission_level === 'full' ? 'badge-primary' : 'badge-outline'"
              >
                {{ guest.guest_permission_level === 'full' ? 'Full' : 'Read Only' }}
              </span>
            </td>
            <td v-if="isAdmin">{{ guest.grantor_name || '—' }}</td>
            <td>
              <button
                class="btn btn-ghost btn-xs text-error"
                :disabled="revoking === guest.id"
                @click="revokeGuest(guest.id)"
              >
                <span v-if="revoking === guest.id" class="loading loading-spinner loading-xs" />
                Revoke
              </button>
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

const { isAdmin, isClient, activeMembership } = usePermissions()

const guests = ref([])
const loading = ref(false)
const granting = ref(false)
const revoking = ref(null)
const grantError = ref('')
const grantSuccess = ref(false)

const form = reactive({
  phone: '',
  name: '',
  permissionLevel: 'read_only',
})

onMounted(() => {
  fetchGuests()
})

async function fetchGuests() {
  loading.value = true
  try {
    const data = await $fetch('/api/user/guests', {
      params: isAdmin.value ? { all: 'true' } : undefined,
    })
    guests.value = data.guests || []
  } catch {
    guests.value = []
  } finally {
    loading.value = false
  }
}

async function grantGuest() {
  grantError.value = ''
  grantSuccess.value = false

  if (!form.phone.trim()) {
    grantError.value = 'Phone is required'
    return
  }
  if (!form.name.trim()) {
    grantError.value = 'Name is required'
    return
  }

  granting.value = true
  try {
    await $fetch(`/api/user/${activeMembership.value.id}/guest`, {
      method: 'POST',
      body: {
        phone: form.phone.trim(),
        name: form.name.trim(),
        permissionLevel: form.permissionLevel,
      },
    })
    grantSuccess.value = true
    form.phone = ''
    form.name = ''
    form.permissionLevel = 'read_only'
    await fetchGuests()
  } catch (err) {
    grantError.value = err.data?.message || err.message || 'Failed to grant guest access'
  } finally {
    granting.value = false
  }
}

async function revokeGuest(guestMembershipId) {
  revoking.value = guestMembershipId
  try {
    await $fetch(`/api/user/${guestMembershipId}/guest`, {
      method: 'DELETE',
    })
    guests.value = guests.value.filter((g) => g.id !== guestMembershipId)
  } catch {
    // silently fail — could show toast
  } finally {
    revoking.value = null
  }
}

function guestInitials(guest) {
  const name = guest.user_name || ''
  if (!name) return '?'
  return name.split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2)
}
</script>
