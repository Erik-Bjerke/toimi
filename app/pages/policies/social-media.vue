<template>
  <div class="max-w-3xl mx-auto p-4 sm:p-6">
    <div class="flex items-center gap-2 mb-6">
      <NuxtLink to="/policies" class="btn btn-ghost btn-sm btn-square">
        <Icon name="heroicons:arrow-left" class="w-5 h-5" />
      </NuxtLink>
      <h1 class="text-2xl font-bold">{{ $t('policies.socialMediaTitle') }}</h1>
    </div>

    <div v-if="loading" class="flex justify-center py-12">
      <span class="loading loading-spinner loading-lg text-primary" />
    </div>

    <div v-else-if="content" class="prose max-w-none">
      <p v-if="updatedAt" class="text-sm text-base-content/50 mb-4">
        {{ $t('policies.lastUpdated', { date: updatedAt }) }}
      </p>
      <div v-html="content" />
    </div>

    <div v-else class="alert alert-info">
      <Icon name="heroicons:information-circle" class="w-5 h-5" />
      <span>{{ $t('policies.noContent') }}</span>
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
const content = ref('')
const updatedAt = ref('')

onMounted(async () => {
  try {
    const data = await $fetch('/api/company/policies', {
      params: { type: 'social_media' },
    }).catch(() => null)

    if (data?.policy?.content) {
      content.value = data.policy.content
      updatedAt.value = data.policy.updated_at
        ? new Date(data.policy.updated_at).toLocaleDateString()
        : ''
    }
  } finally {
    loading.value = false
  }
})
</script>
