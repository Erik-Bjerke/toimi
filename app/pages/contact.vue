<template>
  <div class="max-w-3xl mx-auto">
    <h1 class="text-3xl font-bold mb-2">{{ $t('contact.title') }}</h1>
    <p class="text-base-content/60 mb-6">{{ $t('contact.description') }}</p>

    <div v-if="loading" class="flex justify-center py-12">
      <span class="loading loading-spinner loading-lg text-primary" />
    </div>

    <div v-else-if="hasContact" class="grid gap-4 sm:grid-cols-2">
      <div v-if="contactInfo.email" class="card bg-base-200">
        <div class="card-body">
          <div class="flex items-center gap-3">
            <Icon name="heroicons:envelope" class="w-6 h-6 text-primary" />
            <div>
              <p class="text-sm text-base-content/60">{{ $t('contact.email') }}</p>
              <a :href="'mailto:' + contactInfo.email" class="link link-primary">
                {{ contactInfo.email }}
              </a>
            </div>
          </div>
        </div>
      </div>

      <div v-if="contactInfo.phone" class="card bg-base-200">
        <div class="card-body">
          <div class="flex items-center gap-3">
            <Icon name="heroicons:phone" class="w-6 h-6 text-primary" />
            <div>
              <p class="text-sm text-base-content/60">{{ $t('contact.phone') }}</p>
              <a :href="'tel:' + contactInfo.phone" class="link link-primary">
                {{ contactInfo.phone }}
              </a>
            </div>
          </div>
        </div>
      </div>

      <div v-if="contactInfo.address" class="card bg-base-200 sm:col-span-2">
        <div class="card-body">
          <div class="flex items-center gap-3">
            <Icon name="heroicons:map-pin" class="w-6 h-6 text-primary" />
            <div>
              <p class="text-sm text-base-content/60">{{ $t('contact.address') }}</p>
              <p>{{ contactInfo.address }}</p>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div v-else class="alert alert-info">
      <Icon name="heroicons:information-circle" class="w-5 h-5" />
      <span>{{ $t('contact.noContact') }}</span>
    </div>
  </div>
</template>

<script setup>
definePageMeta({
  layout: 'public',
})

const { t } = useI18n()
const loading = ref(true)
const contactInfo = ref({ email: '', phone: '', address: '' })

const hasContact = computed(
  () => contactInfo.value.email || contactInfo.value.phone || contactInfo.value.address,
)

onMounted(async () => {
  try {
    const data = await $fetch('/api/company', {
      params: { public: true },
    }).catch(() => null)

    if (data?.company) {
      contactInfo.value = {
        email: data.company.contacts?.email || '',
        phone: data.company.contacts?.phone || '',
        address: [data.company.address, data.company.city, data.company.postcode]
          .filter(Boolean)
          .join(', '),
      }
    }
  } finally {
    loading.value = false
  }
})
</script>
