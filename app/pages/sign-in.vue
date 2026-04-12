<template>
  <div class="card bg-base-100 shadow-xl">
    <div class="card-body">
      <h1 class="card-title text-2xl justify-center mb-4">Sign In</h1>

      <!-- Step 1: Phone number -->
      <form v-if="step === 'phone'" @submit.prevent="handleRequestOtp">
        <div class="flex flex-col mb-4">
          <label class="label" for="phone-input">
            <span class="text-sm">Phone number</span>
          </label>
          <input
            id="phone-input"
            ref="phoneInputRef"
            v-model="phone"
            type="tel"
            inputmode="tel"
            class="input w-full"
            :class="{ 'input-error': errors.phone }"
            placeholder="+44 7700 900000"
            autocomplete="tel"
            :aria-invalid="!!errors.phone"
            :aria-describedby="errors.phone ? 'phone-error' : undefined"
          />
          <label v-if="errors.phone" class="label">
            <span id="phone-error" class="text-xs text-error" role="alert">{{ errors.phone }}</span>
          </label>
        </div>
        <button
          type="submit"
          class="btn btn-primary w-full"
          :disabled="loading"
        >
          <span v-if="loading" class="loading loading-spinner loading-sm" />
          Request OTP
        </button>
      </form>

      <!-- Step 2: OTP or Password -->
      <form v-else-if="step === 'verify'" @submit.prevent="handleLogin">
        <p class="text-sm text-base-content/70 mb-4 text-center">
          Code sent to <strong>{{ phone }}</strong>
        </p>

        <!-- OTP mode -->
        <div v-if="mode === 'otp'" class="mb-4">
          <AuthOtpForm
            v-model="code"
            :error="errors.code"
            :disabled="loading"
            @complete="handleLogin"
          />
        </div>

        <!-- Password mode -->
        <div v-else class="mb-4">
          <AuthPasswordForm
            v-model="password"
            :error="errors.password"
            :disabled="loading"
            @submit="handleLogin"
          />
        </div>

        <button
          type="submit"
          class="btn btn-primary w-full mb-3"
          :disabled="loading"
        >
          <span v-if="loading" class="loading loading-spinner loading-sm" />
          Sign In
        </button>

        <div class="flex justify-between items-center text-sm">
          <button
            type="button"
            class="btn btn-ghost btn-sm"
            @click="toggleMode"
          >
            {{ mode === 'otp' ? 'Use password instead' : 'Use OTP instead' }}
          </button>
          <button
            type="button"
            class="btn btn-ghost btn-sm"
            @click="step = 'phone'"
          >
            Change number
          </button>
        </div>
      </form>

      <!-- API error -->
      <div v-if="apiError" class="alert alert-error mt-4" role="alert">
        <span>{{ apiError }}</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { validateOtpRequest, validateLoginPayload } from '~~/shared/auth.js'

definePageMeta({
  layout: 'auth',
})

const { login: authLogin, requestOtp, loading: authLoading } = useAuth()

const phoneInputRef = ref(null)
const phone = ref('')
const code = ref('')
const password = ref('')
const step = ref('phone') // 'phone' | 'verify'
const mode = ref('otp') // 'otp' | 'password'
const errors = ref({})
const apiError = ref('')
const loading = computed(() => authLoading.value)

onMounted(() => {
  phoneInputRef.value?.focus()
})

function toggleMode() {
  mode.value = mode.value === 'otp' ? 'password' : 'otp'
  code.value = ''
  password.value = ''
  errors.value = {}
}

async function handleRequestOtp() {
  errors.value = {}
  apiError.value = ''

  // Client-side validation using shared validators
  const validationErrors = validateOtpRequest({ phone: phone.value })
  if (validationErrors.length) {
    errors.value.phone = validationErrors[0]
    return
  }

  try {
    await requestOtp(phone.value)
    step.value = 'verify'
  } catch (err) {
    apiError.value = err?.data?.message || err?.message || 'Failed to send OTP'
  }
}

async function handleLogin() {
  errors.value = {}
  apiError.value = ''

  const payload = {
    phone: phone.value,
    ...(mode.value === 'otp' ? { code: code.value } : { password: password.value }),
  }

  // Client-side validation using shared validators
  const validationErrors = validateLoginPayload(payload)
  if (validationErrors.length) {
    for (const msg of validationErrors) {
      if (msg.includes('phone')) errors.value.phone = msg
      else if (msg.includes('code') || msg.includes('password')) {
        errors.value[mode.value === 'otp' ? 'code' : 'password'] = msg
      }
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
