<template>
  <div class="p-4 max-w-xl mx-auto space-y-6">
    <h1 class="text-2xl font-bold">Delete Account</h1>

    <div v-if="!confirmed" class="card bg-base-100 shadow">
      <div class="card-body">
        <div class="alert alert-warning mb-4">
          <Icon name="heroicons:exclamation-triangle-solid" class="w-6 h-6" />
          <div>
            <h3 class="font-bold">Warning</h3>
            <p class="text-sm">
              Deleting your account is permanent. All your data, bookings, and history will be
              removed according to our data retention policy. This action cannot be easily undone.
            </p>
          </div>
        </div>

        <p class="text-sm text-base-content/70 mb-4">
          If you're sure you want to proceed, click the button below to request account deletion.
          Your account will be scheduled for deletion.
        </p>

        <div v-if="error" class="alert alert-error mb-3">
          <span>{{ error }}</span>
        </div>

        <div class="flex gap-3">
          <NuxtLink to="/profile" class="btn btn-ghost">
            Cancel
          </NuxtLink>
          <button
            type="button"
            class="btn btn-error"
            :disabled="loading"
            @click="handleDelete"
          >
            <span v-if="loading" class="loading loading-spinner loading-sm" />
            Delete My Account
          </button>
        </div>
      </div>
    </div>

    <div v-else class="card bg-base-100 shadow">
      <div class="card-body">
        <div class="alert alert-info">
          <Icon name="heroicons:information-circle-solid" class="w-6 h-6" />
          <div>
            <h3 class="font-bold">Deletion Requested</h3>
            <p class="text-sm">
              Your account has been scheduled for deletion. You will be logged out shortly.
            </p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
definePageMeta({
  layout: 'default',
  middleware: 'auth',
})

const { requestDeletion } = useProfile()
const { logout } = useAuth()

const loading = ref(false)
const error = ref('')
const confirmed = ref(false)

async function handleDelete() {
  error.value = ''
  loading.value = true
  try {
    await requestDeletion()
    confirmed.value = true
    // Log out after a short delay
    setTimeout(() => {
      logout()
    }, 3000)
  } catch (err) {
    error.value = err?.data?.message || err?.message || 'Failed to request account deletion'
  } finally {
    loading.value = false
  }
}
</script>
