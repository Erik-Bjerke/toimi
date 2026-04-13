<template>
  <div>
    <h1 class="text-xl font-bold text-center mb-6">Sign In</h1>

    <form @submit.prevent="handleLogin" class="space-y-4">
      <fieldset class="fieldset">
        <legend class="fieldset-legend">Email or phone number</legend>
        <input
          id="identifier-input"
          ref="identifierInputRef"
          v-model="identifier"
          type="text"
          class="input w-full"
          :class="{ 'input-error': errors.identifier }"
          placeholder="you@example.com or +44 7700 900000"
          autocomplete="username"
          :aria-invalid="!!errors.identifier"
          :aria-describedby="errors.identifier ? 'identifier-error' : undefined"
        />
        <p v-if="errors.identifier" id="identifier-error" class="fieldset-label text-error" role="alert">{{ errors.identifier }}</p>
      </fieldset>

      <fieldset class="fieldset">
        <legend class="fieldset-legend">Password</legend>
        <UiAppPasswordInput
          id="password-input"
          v-model="password"
          :error="!!errors.password"
          placeholder="Your password"
          autocomplete="current-password"
          :aria-invalid="!!errors.password"
          :aria-describedby="errors.password ? 'password-error' : undefined"
        />
        <p v-if="errors.password" id="password-error" class="fieldset-label text-error" role="alert">{{ errors.password }}</p>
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

    <!-- API error -->
    <div v-if="apiError" class="alert alert-error alert-sm mt-4" role="alert">
      <span class="text-sm">{{ apiError }}</span>
    </div>

    <!-- Link to sign-up -->
    <div class="text-center mt-6 text-sm text-base-content/50">
      Don't have an account?
      <NuxtLink to="/sign-up" class="link link-primary">Sign Up</NuxtLink>
    </div>
  </div>
</template>

<script setup>
import { validateLoginPayload } from '~~/shared/auth.js'

definePageMeta({
  layout: 'auth',
})

const { login: authLogin, loading: authLoading } = useAuth()

const identifierInputRef = ref(null)
const identifier = ref('')
const password = ref('')
const errors = ref({})
const apiError = ref('')
const loading = computed(() => authLoading.value)

onMounted(() => {
  identifierInputRef.value?.focus()
})

async function handleLogin() {
  errors.value = {}
  apiError.value = ''

  const payload = {
    identifier: identifier.value,
    password: password.value,
  }

  const validationErrors = validateLoginPayload(payload)
  if (validationErrors.length) {
    for (const msg of validationErrors) {
      if (msg.includes('identifier')) errors.value.identifier = msg
      else if (msg.includes('password')) errors.value.password = msg
    }
    return
  }

  try {
    await authLogin(payload)
    navigateTo('/')
  } catch (err) {
    apiError.value = err?.data?.message || err?.message || 'Login failed'
  }
}
</script>
