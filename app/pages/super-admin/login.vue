<template>
  <div class="min-h-screen flex items-center justify-center bg-base-200">
    <div class="card bg-base-100 shadow-xl w-full max-w-sm">
      <div class="card-body">
        <h1 class="card-title text-2xl justify-center mb-4">Super Admin</h1>

        <form @submit.prevent="handleLogin">
          <div class="flex flex-col mb-4">
            <label class="label" for="sa-password-input">
              <span class="text-sm">Password</span>
            </label>
            <input
              id="sa-password-input"
              ref="passwordRef"
              v-model="password"
              type="password"
              class="input w-full"
              :class="{ 'input-error': error }"
              placeholder="Enter super admin password"
              autocomplete="current-password"
              :aria-invalid="!!error"
              :aria-describedby="error ? 'sa-password-error' : undefined"
            />
            <label v-if="error" class="label">
              <span id="sa-password-error" class="text-xs text-error" role="alert">{{ error }}</span>
            </label>
          </div>

          <button
            type="submit"
            class="btn btn-primary w-full"
            :disabled="loading"
          >
            <span v-if="loading" class="loading loading-spinner loading-sm" />
            Sign In
          </button>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * Super admin login page — password only (username is always "root").
 * Normal logged-in users are redirected back to /.
 * No layout — standalone full-screen page.
 */
definePageMeta({
  layout: false,
})

const { login: saLogin, loading: saLoading, authenticated } = useSuperAdminAuth()
const { isAuthenticated, init: authInit, initialized: authInitialized } = useAuth()

const passwordRef = ref(null)
const password = ref('')
const error = ref('')
const loading = computed(() => saLoading.value)

onMounted(async () => {
  // If normal auth was already initialized and user is logged in, redirect away.
  // We do NOT call authInit() here — the super admin login page should not
  // trigger /api/auth/me which would produce a 401 error.
  if (authInitialized.value && isAuthenticated.value) {
    return navigateTo('/')
  }

  // If already authenticated as super admin, go to dashboard
  if (authenticated.value) {
    return navigateTo('/super-admin')
  }

  passwordRef.value?.focus()
})

async function handleLogin() {
  error.value = ''

  if (!password.value) {
    error.value = 'Password is required'
    return
  }

  try {
    await saLogin(password.value)
    navigateTo('/super-admin')
  } catch (err) {
    error.value = err?.data?.message || err?.message || 'Invalid credentials'
  }
}
</script>
