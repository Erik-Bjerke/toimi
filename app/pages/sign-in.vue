<template>
  <div class="card bg-base-100 shadow-xl">
    <div class="card-body">
      <h1 class="card-title text-2xl justify-center mb-4">Sign In</h1>

      <form @submit.prevent="handleLogin">
        <div class="flex flex-col mb-4">
          <label class="label" for="identifier-input">
            <span class="text-sm">Email or phone number</span>
          </label>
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
          <label v-if="errors.identifier" class="label">
            <span id="identifier-error" class="text-xs text-error" role="alert">{{ errors.identifier }}</span>
          </label>
        </div>

        <div class="flex flex-col mb-4">
          <label class="label" for="password-input">
            <span class="text-sm">Password</span>
          </label>
          <input
            id="password-input"
            v-model="password"
            type="password"
            class="input w-full"
            :class="{ 'input-error': errors.password }"
            placeholder="Your password"
            autocomplete="current-password"
            :aria-invalid="!!errors.password"
            :aria-describedby="errors.password ? 'password-error' : undefined"
          />
          <label v-if="errors.password" class="label">
            <span id="password-error" class="text-xs text-error" role="alert">{{ errors.password }}</span>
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

      <!-- API error -->
      <div v-if="apiError" class="alert alert-error mt-4" role="alert">
        <span>{{ apiError }}</span>
      </div>

      <!-- Link to sign-up -->
      <div class="text-center mt-4 text-sm">
        Don't have an account?
        <NuxtLink to="/sign-up" class="link link-primary">Sign Up</NuxtLink>
      </div>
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
