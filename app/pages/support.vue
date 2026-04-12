<template>
  <div class="max-w-3xl mx-auto p-4 sm:p-6">
    <h1 class="text-2xl font-bold mb-2">{{ $t('supportPage.title') }}</h1>
    <p class="text-base-content/60 mb-6">{{ $t('supportPage.description') }}</p>

    <div v-if="loading" class="flex justify-center py-12">
      <span class="loading loading-spinner loading-lg text-primary" />
    </div>

    <div v-else-if="hasSupport" class="grid gap-4 sm:grid-cols-2">
      <div v-if="supportInfo.email" class="card bg-base-200">
        <div class="card-body">
          <div class="flex items-center gap-3">
            <Icon name="heroicons:envelope" class="w-6 h-6 text-primary" />
            <div>
              <p class="text-sm text-base-content/60">{{ $t('supportPage.contactEmail') }}</p>
              <a :href="'mailto:' + supportInfo.email" class="link link-primary">
                {{ supportInfo.email }}
              </a>
            </div>
          </div>
        </div>
      </div>

      <div v-if="supportInfo.phone" class="card bg-base-200">
        <div class="card-body">
          <div class="flex items-center gap-3">
            <Icon name="heroicons:phone" class="w-6 h-6 text-primary" />
            <div>
              <p class="text-sm text-base-content/60">{{ $t('supportPage.contactPhone') }}</p>
              <a :href="'tel:' + supportInfo.phone" class="link link-primary">
                {{ supportInfo.phone }}
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div v-else class="alert alert-info">
      <Icon name="heroicons:information-circle" class="w-5 h-5" />
      <span>{{ $t('supportPage.noSupport') }}</span>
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
const supportInfo = ref({ email: '', phone: '' })

const hasSupport = computed(
  () => supportInfo.value.email || supportInfo.value.phone,
)

onMounted(async () => {
  try {
    const data = await $fetch('/api/company').catch(() => null)
    if (data?.company?.contacts) {
      supportInfo.value = {
        email: data.company.contacts.support_email || data.company.contacts.email || '',
        phone: data.company.contacts.support_phone || data.company.contacts.phone || '',
      }
    }
  } finally {
    loading.value = false
  }
})
</script>
