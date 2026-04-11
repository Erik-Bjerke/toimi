<template>
  <div class="card bg-base-100 shadow-lg">
    <div class="card-body">
      <h2 class="card-title text-xl mb-2">Staff Terms and Conditions</h2>
      <p class="text-sm text-base-content/70 mb-4">
        Please review and accept the staff terms and conditions to continue.
      </p>

      <!-- Terms content -->
      <div class="bg-base-200 rounded-lg p-4 max-h-64 overflow-y-auto text-sm leading-relaxed mb-4">
        <p class="mb-3">
          As a staff member, you agree to the following terms governing your role and
          responsibilities within the company.
        </p>
        <p class="mb-3">
          You are responsible for maintaining confidentiality of client information and
          adhering to the company's operational policies.
        </p>
        <p class="mb-3">
          The company reserves the right to modify staff terms at any time. You will be
          notified of any changes and may be required to re-accept updated terms.
        </p>
        <p>
          For the full staff handbook and policies, please contact your company administrator.
        </p>
      </div>

      <!-- Agreement checkbox -->
      <label class="flex items-start gap-3 cursor-pointer mb-4">
        <input
          v-model="agreed"
          type="checkbox"
          class="checkbox checkbox-primary mt-0.5"
        />
        <span class="text-sm">I have read and agree to the staff terms and conditions</span>
      </label>

      <!-- Error message -->
      <div v-if="error" class="alert alert-error text-sm mb-4">
        <Icon name="heroicons:exclamation-circle" class="w-5 h-5" />
        <span>{{ error }}</span>
      </div>

      <!-- Submit -->
      <div class="card-actions justify-end">
        <button
          class="btn btn-primary"
          :class="{ 'btn-disabled': !agreed }"
          :disabled="!agreed || submitting"
          @click="acceptTerms"
        >
          <span v-if="submitting" class="loading loading-spinner loading-sm" />
          Accept and Continue
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
definePageMeta({
  layout: 'auth',
  middleware: ['auth'],
})

const agreed = ref(false)
const submitting = ref(false)
const error = ref('')

const { fetchMe } = useAuth()
const { activeMembership } = usePermissions()

async function acceptTerms() {
  if (!agreed.value || submitting.value) return

  submitting.value = true
  error.value = ''

  try {
    await $fetch('/api/auth/consent', {
      method: 'POST',
      body: { consentType: 'staff_terms' },
      headers: activeMembership.value?.company_id
        ? { 'x-company-id': activeMembership.value.company_id }
        : {},
    })

    // Refresh memberships to get updated consents
    await fetchMe()

    navigateTo('/')
  } catch (err) {
    error.value = err?.data?.message || 'Failed to accept terms. Please try again.'
  } finally {
    submitting.value = false
  }
}
</script>
