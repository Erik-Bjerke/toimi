<template>
  <div class="p-6 space-y-6">
    <div>
      <h1 class="text-2xl font-bold">{{ $t('gateway.title') }}</h1>
      <p class="text-sm text-base-content/60 mt-1">
        {{ $t('gateway.description') }}
      </p>
    </div>

    <div v-if="loading" class="flex justify-center py-12">
      <span class="loading loading-spinner loading-lg" />
    </div>

    <!-- Error alert -->
    <div v-if="error" class="alert alert-error text-sm">
      <Icon name="lucide:alert-circle" class="w-4 h-4" />
      <span>{{ error }}</span>
    </div>

    <!-- Success alert -->
    <div v-if="success" class="alert alert-success text-sm">
      <Icon name="lucide:check-circle" class="w-4 h-4" />
      <span>{{ success }}</span>
    </div>

    <SuperAdminGatewayConfigEditor
      v-if="!loading && gateways.length"
      :gateways="gateways"
      @save="onSave"
    />

    <div v-if="!loading && !gateways.length" class="text-center py-12 text-base-content/50">
      <Icon name="heroicons:credit-card" class="w-12 h-12 mx-auto mb-3 opacity-30" />
      <p>{{ $t('gateway.noGateways') }}</p>
    </div>
  </div>
</template>

<script setup>
/**
 * Super Admin — Payment Gateways configuration page.
 * Lists all registered gateways with their config schemas and allows
 * the super admin to configure credentials, enable/disable, and set defaults.
 *
 * Validates: Requirements 14.3, 14.12
 */
definePageMeta({
  layout: 'super-admin',
  middleware: ['super-admin'],
})

const { fetchGateways, updateGatewayConfig } = useSuperAdmin()

const gateways = ref([])
const loading = ref(false)
const error = ref(null)
const success = ref(null)

async function loadGateways() {
  loading.value = true
  error.value = null
  try {
    const data = await fetchGateways()
    gateways.value = data.gateways || []
  } catch (err) {
    error.value = err?.data?.message || err?.message || 'Failed to load gateways'
  } finally {
    loading.value = false
  }
}

async function onSave({ name, config, mode, enabled, isDefault, activeMode }) {
  error.value = null
  success.value = null
  try {
    await updateGatewayConfig(name, { config, mode, enabled, isDefault, activeMode })
    success.value = `${name} configuration saved`
    await loadGateways()
    setTimeout(() => { success.value = null }, 3000)
  } catch (err) {
    error.value = err?.data?.message || err?.message || 'Failed to save configuration'
  }
}

onMounted(() => {
  loadGateways()
})
</script>
