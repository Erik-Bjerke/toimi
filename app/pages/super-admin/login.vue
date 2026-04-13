<template>
  <div class="min-h-screen flex items-center justify-center bg-base-200 p-4" :data-theme="theme">
    <main class="w-full max-w-sm">
      <div class="text-center mb-8">
        <div class="w-12 h-12 rounded-xl bg-error/10 text-error flex items-center justify-center mx-auto mb-3">
          <Icon name="heroicons:shield-check" class="w-6 h-6" />
        </div>
        <h1 class="text-xl font-bold tracking-tight">Super Admin</h1>
      </div>
      <div class="card bg-base-100 shadow-lg">
        <div class="card-body">
          <form @submit.prevent="handleLogin" class="space-y-4">
            <fieldset class="fieldset">
              <legend class="fieldset-legend">Password</legend>
              <UiAppPasswordInput
                id="sa-password-input"
                ref="passwordRef"
                v-model="password"
                :error="!!error"
                placeholder="Enter super admin password"
                autocomplete="current-password"
                :aria-invalid="!!error"
                :aria-describedby="error ? 'sa-password-error' : undefined"
              />
              <p v-if="error" id="sa-password-error" class="fieldset-label text-error" role="alert">{{ error }}</p>
            </fieldset>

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
    </main>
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

const { theme } = useTheme()
const { login: saLogin, loading: saLoading, authenticated } = useSuperAdminAuth()
const { isAuthenticated, init: authInit, initialized: authInitialized } = useAuth()

const passwordRef = ref(null)
const password = ref('')
const error = ref('')
const loading = computed(() => saLoading.value)

onMounted(async () => {
  if (authInitialized.value && isAuthenticated.value) {
    return navigateTo('/')
  }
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
