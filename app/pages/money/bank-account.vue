<template>
  <div class="p-4 max-w-3xl mx-auto space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="text-2xl font-bold">{{ $t('money.bankAccount') }}</h1>
      <NuxtLink to="/money" class="btn btn-ghost btn-sm">
        {{ $t('common.back') }}
      </NuxtLink>
    </div>

    <div v-if="!isAdmin" class="alert alert-error">
      <span>{{ $t('error.forbidden') }}</span>
    </div>

    <template v-else>
      <!-- Loading -->
      <div v-if="loadingAccount" class="flex justify-center py-12">
        <span class="loading loading-spinner loading-lg" />
      </div>

      <template v-else>
        <!-- Account status card -->
        <div class="card card-bordered bg-base-100 shadow-sm">
          <div class="card-body space-y-4">
            <h2 class="card-title text-lg">{{ $t('money.paymentAccountStatus') }}</h2>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div class="flex items-center gap-2">
                <span
                  class="badge badge-lg"
                  :class="accountStatus.chargesEnabled ? 'badge-success' : 'badge-warning'"
                >
                  {{ accountStatus.chargesEnabled ? '✓' : '✗' }}
                </span>
                <span>{{ $t('money.chargesEnabled') }}</span>
              </div>
              <div class="flex items-center gap-2">
                <span
                  class="badge badge-lg"
                  :class="accountStatus.payoutsEnabled ? 'badge-success' : 'badge-warning'"
                >
                  {{ accountStatus.payoutsEnabled ? '✓' : '✗' }}
                </span>
                <span>{{ $t('money.payoutsEnabled') }}</span>
              </div>
            </div>

            <!-- Onboarding prompt -->
            <div v-if="!accountStatus.chargesEnabled || !accountStatus.payoutsEnabled" class="alert alert-warning">
              <span>{{ $t('money.onboardingRequired') }}</span>
            </div>

            <div class="card-actions justify-end">
              <button
                v-if="!accountStatus.chargesEnabled || !accountStatus.payoutsEnabled"
                class="btn btn-primary btn-sm"
                :class="{ 'loading': loadingOnboarding }"
                :disabled="loadingOnboarding"
                @click="startOnboarding"
              >
                {{ $t('money.completeVerification') }}
              </button>
              <span v-else class="text-success font-medium">
                {{ $t('money.fullyVerified') }}
              </span>
            </div>
          </div>
        </div>
      </template>
    </template>
  </div>
</template>

<script setup>
definePageMeta({
  layout: 'default',
  middleware: 'auth',
})

const { isAdmin } = usePermissions()
const { company } = useCompany()

const loadingAccount = ref(true)
const loadingOnboarding = ref(false)

const accountStatus = ref({
  chargesEnabled: false,
  payoutsEnabled: false,
})

onMounted(async () => {
  if (isAdmin.value) {
    await fetchAccountStatus()
  }
})

async function fetchAccountStatus() {
  loadingAccount.value = true
  try {
    const data = await $fetch('/api/company')
    const co = data.company || {}
    accountStatus.value = {
      chargesEnabled: co.charges_enabled || false,
      payoutsEnabled: co.payouts_enabled || false,
    }
  } catch {
    accountStatus.value = { chargesEnabled: false, payoutsEnabled: false }
  } finally {
    loadingAccount.value = false
  }
}

async function startOnboarding() {
  loadingOnboarding.value = true
  try {
    const data = await $fetch('/api/company/onboarding-link', {
      method: 'POST',
      body: {
        returnUrl: window.location.href,
        refreshUrl: window.location.href,
      },
    })
    if (data.url) {
      window.location.href = data.url
    }
  } finally {
    loadingOnboarding.value = false
  }
}
</script>
