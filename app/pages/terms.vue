<template>
  <div class="max-w-3xl mx-auto">
    <h1 class="text-3xl font-bold mb-2">{{ $t('terms.title') }}</h1>
    <p class="text-base-content/60 mb-6">{{ $t('terms.description') }}</p>

    <div v-if="loading" class="flex justify-center py-12">
      <span class="loading loading-spinner loading-lg text-primary" />
    </div>

    <div v-else-if="content" class="prose max-w-none">
      <p v-if="updatedAt" class="text-sm text-base-content/50 mb-4">
        {{ $t('terms.lastUpdated', { date: updatedAt }) }}
      </p>
      <div v-html="content" />
    </div>

    <div v-else class="alert alert-info">
      <Icon name="heroicons:information-circle" class="w-5 h-5" />
      <span>{{ $t('terms.noContent') }}</span>
    </div>
  </div>
</template>

<script setup>
definePageMeta({
  layout: 'public',
})

const { t } = useI18n()
const loading = ref(true)
const content = ref('')
const updatedAt = ref('')

onMounted(async () => {
  try {
    const data = await $fetch('/api/company/policies', {
      params: { type: 'terms' },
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
