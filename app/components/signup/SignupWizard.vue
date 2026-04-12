<template>
  <div class="card bg-base-100 shadow-xl">
    <div class="card-body">
      <!-- Steps indicator -->
      <ul class="steps steps-horizontal w-full mb-6 text-xs">
        <li class="step" :class="{ 'step-primary': stepIndex >= 0 }">
          {{ $t('auth.stepPhone') }}
        </li>
        <li class="step" :class="{ 'step-primary': stepIndex >= 1 }">
          {{ $t('auth.stepPath') }}
        </li>
        <li class="step" :class="{ 'step-primary': stepIndex >= 2 }">
          {{ $t('auth.stepDetails') }}
        </li>
        <li v-if="signupPath === 'create'" class="step" :class="{ 'step-primary': stepIndex >= 3 }">
          {{ $t('auth.stepPayment') }}
        </li>
        <li class="step" :class="{ 'step-primary': step === 'complete' }">
          {{ $t('auth.stepDone') }}
        </li>
      </ul>

      <!-- Step 1: Name + phone + email + password -->
      <template v-if="step === 'phone'">
        <h1 class="card-title text-2xl justify-center mb-4">{{ $t('auth.signUpTitle') }}</h1>

        <div class="flex flex-col mb-3">
          <label class="label">
            <span class="text-sm">{{ $t('auth.yourName') }} *</span>
          </label>
          <input
            ref="nameInputRef"
            v-model="name"
            type="text"
            class="input w-full"
            :class="{ 'input-error': errors.name }"
            :placeholder="$t('auth.yourName')"
          />
          <label v-if="errors.name" class="label">
            <span class="text-xs text-error">{{ errors.name }}</span>
          </label>
        </div>

        <div class="flex flex-col mb-3">
          <label class="label">
            <span class="text-sm">{{ $t('common.email') }} *</span>
          </label>
          <input
            v-model="email"
            type="email"
            class="input w-full"
            :class="{ 'input-error': errors.email }"
            :placeholder="$t('common.email')"
            autocomplete="email"
          />
          <label v-if="errors.email" class="label">
            <span class="text-xs text-error">{{ errors.email }}</span>
          </label>
        </div>

        <div class="flex flex-col mb-3">
          <label class="label">
            <span class="text-sm">{{ $t('auth.phone') }} *</span>
          </label>
          <input
            v-model="phone"
            type="tel"
            inputmode="tel"
            class="input w-full"
            :class="{ 'input-error': errors.phone }"
            placeholder="+44 7700 900000"
            autocomplete="tel"
          />
          <label v-if="errors.phone" class="label">
            <span class="text-xs text-error">{{ errors.phone }}</span>
          </label>
        </div>

        <div class="flex flex-col mb-4">
          <label class="label">
            <span class="text-sm">{{ $t('auth.password') }} *</span>
          </label>
          <input
            v-model="password"
            type="password"
            class="input w-full"
            :class="{ 'input-error': errors.password }"
            placeholder="Min 8 characters"
            autocomplete="new-password"
          />
          <label v-if="errors.password" class="label">
            <span class="text-xs text-error">{{ errors.password }}</span>
          </label>
        </div>

        <button
          class="btn btn-primary w-full"
          :disabled="loading"
          @click="handleSendOtp"
        >
          <span v-if="loading" class="loading loading-spinner loading-sm" />
          {{ $t('auth.verifyPhone') }}
        </button>
      </template>

      <!-- Step 1b: OTP verification (phone verification only) -->
      <template v-else-if="step === 'otp'">
        <p class="text-sm text-base-content/70 mb-4 text-center">
          {{ $t('auth.codeSentTo', { phone }) }}
        </p>

        <div class="mb-4">
          <AuthOtpForm
            v-model="otpCode"
            :error="errors.code"
            :disabled="loading"
            @complete="handleVerifyOtp"
          />
        </div>

        <button
          class="btn btn-primary w-full mb-3"
          :disabled="loading"
          @click="handleVerifyOtp"
        >
          <span v-if="loading" class="loading loading-spinner loading-sm" />
          {{ $t('auth.verifyOtp') }}
        </button>

        <button
          type="button"
          class="btn btn-ghost btn-sm w-full"
          @click="step = 'phone'"
        >
          {{ $t('auth.changeNumber') }}
        </button>
      </template>

      <!-- Step 2: Path selection -->
      <template v-else-if="step === 'path'">
        <h2 class="card-title text-xl justify-center mb-4">{{ $t('auth.chooseSignupPath') }}</h2>

        <div class="space-y-3">
          <button
            class="btn btn-outline w-full justify-start gap-3 h-auto py-4"
            @click="selectPath('create')"
          >
            <Icon name="lucide:building-2" class="w-6 h-6 shrink-0" />
            <div class="text-left">
              <div class="font-semibold">{{ $t('auth.createCompany') }}</div>
              <div class="text-xs text-base-content/60 font-normal">{{ $t('auth.createCompanyDesc') }}</div>
            </div>
          </button>

          <button
            class="btn btn-outline w-full justify-start gap-3 h-auto py-4"
            @click="selectPath('join')"
          >
            <Icon name="lucide:user-plus" class="w-6 h-6 shrink-0" />
            <div class="text-left">
              <div class="font-semibold">{{ $t('auth.joinCompany') }}</div>
              <div class="text-xs text-base-content/60 font-normal">{{ $t('auth.joinCompanyDesc') }}</div>
            </div>
          </button>
        </div>
      </template>

      <!-- Step 3a: Company details (create path) -->
      <template v-else-if="step === 'company'">
        <SignupCompanyForm
          :model-value="companyForm"
          :errors="errors"
          @update:model-value="Object.assign(companyForm, $event)"
        />

        <div class="flex gap-2 mt-4">
          <button class="btn btn-ghost flex-1" @click="step = 'path'">
            {{ $t('common.back') }}
          </button>
          <button
            class="btn btn-primary flex-1"
            :disabled="loading"
            @click="handleCreateCompany"
          >
            <span v-if="loading" class="loading loading-spinner loading-sm" />
            {{ $t('common.next') }}
          </button>
        </div>
      </template>

      <!-- Step 3b: Invitation (join path) -->
      <template v-else-if="step === 'join'">
        <h2 class="text-lg font-semibold mb-4">{{ $t('auth.joinCompany') }}</h2>

        <div class="flex flex-col mb-4">
          <label class="label">
            <span class="text-sm">{{ $t('auth.invitationId') }} *</span>
          </label>
          <input
            v-model="invitationId"
            type="text"
            class="input w-full"
            :class="{ 'input-error': errors.invitationId }"
            :placeholder="$t('auth.invitationIdPlaceholder')"
          />
          <label v-if="errors.invitationId" class="label">
            <span class="text-xs text-error">{{ errors.invitationId }}</span>
          </label>
        </div>

        <div class="flex gap-2">
          <button class="btn btn-ghost flex-1" @click="step = 'path'">
            {{ $t('common.back') }}
          </button>
          <button
            class="btn btn-primary flex-1"
            :disabled="loading"
            @click="handleJoinCompany"
          >
            <span v-if="loading" class="loading loading-spinner loading-sm" />
            {{ $t('common.next') }}
          </button>
        </div>
      </template>

      <!-- Step 4: Payment setup (create path only) -->
      <template v-else-if="step === 'payment'">
        <h2 class="text-lg font-semibold mb-2">{{ $t('auth.setupPayment') }}</h2>
        <p class="text-sm text-base-content/60 mb-4">{{ $t('auth.setupPaymentDesc') }}</p>

        <PaymentCardForm
          @saved="handlePaymentSaved"
          @error="handlePaymentError"
        />

        <button
          class="btn btn-ghost w-full mt-3"
          @click="handleSkipPayment"
        >
          {{ $t('auth.skipPayment') }}
        </button>
      </template>

      <!-- Step 5: Complete -->
      <template v-else-if="step === 'complete'">
        <div class="text-center py-6">
          <Icon name="lucide:check-circle" class="w-16 h-16 text-success mx-auto mb-4" />
          <h2 class="text-2xl font-bold mb-2">{{ $t('auth.signupComplete') }}</h2>
          <p class="text-base-content/60 mb-6">{{ $t('auth.signupCompleteDesc') }}</p>
          <button
            class="btn btn-primary w-full"
            :disabled="loading"
            @click="handleFinish"
          >
            <span v-if="loading" class="loading loading-spinner loading-sm" />
            {{ $t('auth.goToApp') }}
          </button>
        </div>
      </template>

      <!-- API error -->
      <div v-if="apiError" class="alert alert-error mt-4">
        <Icon name="lucide:alert-circle" class="w-4 h-4" />
        <span>{{ apiError }}</span>
      </div>

      <!-- Link to sign-in -->
      <div v-if="step !== 'complete'" class="text-center mt-4 text-sm">
        {{ $t('auth.alreadyHaveAccount') }}
        <NuxtLink to="/sign-in" class="link link-primary">{{ $t('auth.signIn') }}</NuxtLink>
      </div>
    </div>
  </div>
</template>

<script setup>
import {
  validateSignupStartPayload,
  validateSignupCompanyPayload,
  validateSignupJoinPayload,
} from '~~/shared/auth.js'

/**
 * SignupWizard — multi-step signup flow:
 *   1. User details (name + email + phone + password → sends OTP for phone verification)
 *   2. OTP verification (verifies phone number; auto-filled in dev when SEND_OTP_IN_RESPONSE=true)
 *   3. Path selection (create company or join via invitation)
 *   3a. Company details (if creating)
 *   3b. Invitation ID (if joining)
 *   4. Payment setup (create path only)
 *   5. Complete → auto-login with email + password
 *
 * Validates: Requirements 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7
 */

const { login: authLogin } = useAuth()
const config = useRuntimeConfig()

const step = ref('phone')
const signupPath = ref('') // 'create' | 'join'
const loading = ref(false)
const errors = ref({})
const apiError = ref('')

// Phone step
const nameInputRef = ref(null)
const name = ref('')
const phone = ref('')
const email = ref('')
const password = ref('')
const otpCode = ref('')

// Company step
const companyForm = reactive({
  companyName: '',
  address: '',
  city: '',
  postcode: '',
  businessType: '',
})

// Join step
const invitationId = ref('')

// Result data
const createdCompanyId = ref(null)

const stepIndex = computed(() => {
  if (step.value === 'phone' || step.value === 'otp') return 0
  if (step.value === 'path') return 1
  if (step.value === 'company' || step.value === 'join') return 2
  if (step.value === 'payment') return 3
  if (step.value === 'complete') return 4
  return 0
})

onMounted(() => {
  nameInputRef.value?.focus()
})

function clearErrors() {
  errors.value = {}
  apiError.value = ''
}

async function handleSendOtp() {
  clearErrors()

  const validationErrors = validateSignupStartPayload({
    phone: phone.value,
    name: name.value,
    email: email.value,
    password: password.value,
  })
  if (validationErrors.length) {
    for (const msg of validationErrors) {
      if (msg.includes('phone')) errors.value.phone = msg
      else if (msg.includes('name')) errors.value.name = msg
      else if (msg.includes('email')) errors.value.email = msg
      else if (msg.includes('password')) errors.value.password = msg
    }
    return
  }

  loading.value = true
  try {
    const result = await $fetch('/api/auth/signup/start', {
      method: 'POST',
      body: { phone: phone.value, name: name.value, email: email.value, password: password.value },
    })
    // In dev mode, auto-fill OTP if returned in response
    if (result.code) {
      otpCode.value = result.code
    }
    step.value = 'otp'
  } catch (err) {
    apiError.value = err?.data?.message || err?.message || 'Failed to send OTP'
  } finally {
    loading.value = false
  }
}

async function handleVerifyOtp() {
  clearErrors()
  if (!otpCode.value || otpCode.value.length < 6) {
    errors.value.code = 'Please enter the 6-digit code'
    return
  }
  // OTP is verified during the company/join step — move to path selection
  step.value = 'path'
}

function selectPath(path) {
  signupPath.value = path
  step.value = path === 'create' ? 'company' : 'join'
}

async function handleCreateCompany() {
  clearErrors()

  const payload = {
    phone: phone.value,
    code: otpCode.value,
    name: name.value,
    email: email.value,
    password: password.value,
    companyName: companyForm.companyName,
    address: companyForm.address || undefined,
    city: companyForm.city || undefined,
    postcode: companyForm.postcode || undefined,
    businessType: companyForm.businessType || undefined,
  }

  const validationErrors = validateSignupCompanyPayload(payload)
  if (validationErrors.length) {
    for (const msg of validationErrors) {
      if (msg.includes('companyName')) errors.value.companyName = msg
    }
    if (validationErrors.length && !Object.keys(errors.value).length) {
      apiError.value = validationErrors[0]
    }
    return
  }

  loading.value = true
  try {
    const result = await $fetch('/api/auth/signup/company', {
      method: 'POST',
      body: payload,
    })
    createdCompanyId.value = result.company?.id
    step.value = 'payment'
  } catch (err) {
    apiError.value = err?.data?.message || err?.message || 'Failed to create company'
  } finally {
    loading.value = false
  }
}

async function handleJoinCompany() {
  clearErrors()

  const payload = {
    phone: phone.value,
    code: otpCode.value,
    name: name.value,
    email: email.value,
    password: password.value,
    invitationId: invitationId.value,
  }

  const validationErrors = validateSignupJoinPayload(payload)
  if (validationErrors.length) {
    for (const msg of validationErrors) {
      if (msg.includes('invitationId')) errors.value.invitationId = msg
    }
    if (validationErrors.length && !Object.keys(errors.value).length) {
      apiError.value = validationErrors[0]
    }
    return
  }

  loading.value = true
  try {
    await $fetch('/api/auth/signup/join', {
      method: 'POST',
      body: payload,
    })
    step.value = 'complete'
  } catch (err) {
    apiError.value = err?.data?.message || err?.message || 'Failed to join company'
  } finally {
    loading.value = false
  }
}

function handlePaymentSaved() {
  step.value = 'complete'
}

function handlePaymentError(msg) {
  apiError.value = msg
}

function handleSkipPayment() {
  step.value = 'complete'
}

async function handleFinish() {
  loading.value = true
  try {
    // Auto-login with email + password (set during signup)
    await authLogin({ identifier: email.value, password: password.value })
    navigateTo('/welcome')
  } catch {
    // If auto-login fails, redirect to sign-in
    navigateTo('/sign-in')
  } finally {
    loading.value = false
  }
}
</script>
