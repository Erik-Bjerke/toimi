<template>
  <div class="max-w-3xl mx-auto p-4 sm:p-6">
    <h1 class="text-2xl font-bold mb-6">{{ $t('policies.title') }}</h1>

    <div v-if="loading" class="flex justify-center py-12">
      <span class="loading loading-spinner loading-lg text-primary" />
    </div>

    <div v-else class="flex flex-col gap-4">
      <!-- Re-accept banner -->
      <div v-if="reAcceptRequired" class="alert alert-warning">
        <Icon name="heroicons:exclamation-triangle" class="w-5 h-5" />
        <span>{{ $t('policies.reAcceptRequired') }}</span>
      </div>

      <!-- Company Terms -->
      <div class="collapse collapse-arrow bg-base-200">
        <input type="checkbox" />
        <div class="collapse-title font-medium">
          {{ $t('policies.companyTerms') }}
        </div>
        <div class="collapse-content">
          <div v-if="policies.terms" class="prose max-w-none text-sm">
            <p v-if="policies.terms.updated_at" class="text-base-content/50 text-xs mb-2">
              {{ $t('policies.lastUpdated', { date: formatDate(policies.terms.updated_at) }) }}
            </p>
            <div v-html="policies.terms.content" />
          </div>
          <p v-else class="text-base-content/50 text-sm">{{ $t('policies.noContent') }}</p>
        </div>
      </div>

      <!-- Privacy Policy -->
      <div class="collapse collapse-arrow bg-base-200">
        <input type="checkbox" />
        <div class="collapse-title font-medium">
          {{ $t('policies.privacyPolicy') }}
        </div>
        <div class="collapse-content">
          <div v-if="policies.privacy" class="prose max-w-none text-sm">
            <p v-if="policies.privacy.updated_at" class="text-base-content/50 text-xs mb-2">
              {{ $t('policies.lastUpdated', { date: formatDate(policies.privacy.updated_at) }) }}
            </p>
            <div v-html="policies.privacy.content" />
          </div>
          <p v-else class="text-base-content/50 text-sm">{{ $t('policies.noContent') }}</p>
        </div>
      </div>

      <!-- Staff Terms -->
      <div class="collapse collapse-arrow bg-base-200">
        <input type="checkbox" />
        <div class="collapse-title font-medium">
          {{ $t('policies.staffTerms') }}
        </div>
        <div class="collapse-content">
          <div v-if="policies.staff_terms" class="prose max-w-none text-sm">
            <p v-if="policies.staff_terms.updated_at" class="text-base-content/50 text-xs mb-2">
              {{ $t('policies.lastUpdated', { date: formatDate(policies.staff_terms.updated_at) }) }}
            </p>
            <div v-html="policies.staff_terms.content" />
          </div>
          <p v-else class="text-base-content/50 text-sm">{{ $t('policies.noContent') }}</p>
        </div>
      </div>

      <!-- Social Media Policy link -->
      <NuxtLink to="/policies/social-media" class="btn btn-ghost justify-between">
        {{ $t('policies.socialMedia') }}
        <Icon name="heroicons:chevron-right" class="w-5 h-5" />
      </NuxtLink>
    </div>
  </div>
</template>

<script setup>
definePageMeta({
  layout: 'default',
  middleware: ['auth'],
})

const { t } = useI18n()
const loading = ref(true)
const policies = ref({})
const reAcceptRequired = ref(false)

/**
 * Format a date string for display.
 * @param {string} dateStr
 * @returns {string}
 */
function formatDate(dateStr) {
  return dateStr ? new Date(dateStr).toLocaleDateString() : ''
}

onMounted(async () => {
  try {
    const data = await $fetch('/api/company/policies').catch(() => null)
    if (data?.policies) {
      // Policies come as an array, index by type
      for (const p of data.policies) {
        policies.value[p.type] = p
      }
    }
    if (data?.reAcceptRequired) {
      reAcceptRequired.value = true
    }
  } finally {
    loading.value = false
  }
})
</script>
