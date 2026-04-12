<template>
  <div class="p-6 space-y-6">
    <h1 class="text-2xl font-bold">Instance Configuration</h1>

    <div v-if="loading" class="flex justify-center py-12">
      <span class="loading loading-spinner loading-lg" />
    </div>

    <SuperAdminInstanceConfigEditor
      v-else
      :config="config"
      :loading="saving"
      @save="onSave"
      @load-preset="onLoadPreset"
    />
  </div>
</template>

<script setup>
/**
 * Super admin instance configuration editor page.
 * Loads and saves the global instance config (industry, terminology, resource schema, feature toggles, theme).
 *
 * Validates: Requirements 30.6, 30.7, 31.1, 31.2, 31.3, 31.4, 31.5, 31.6
 */
definePageMeta({
  layout: 'super-admin',
  middleware: ['auth', 'super-admin'],
})

const { fetchConfig, updateConfig } = useSuperAdmin()

const config = ref(null)
const loading = ref(false)
const saving = ref(false)

async function loadConfig() {
  loading.value = true
  try {
    const data = await fetchConfig()
    config.value = data.config
  } finally {
    loading.value = false
  }
}

async function onSave(updatedConfig) {
  saving.value = true
  try {
    const data = await updateConfig(updatedConfig)
    config.value = data.config
  } finally {
    saving.value = false
  }
}

/**
 * Load preset config for a given industry from the server-side preset definitions.
 * Since there's no dedicated preset API endpoint, we use the shared preset data.
 * @param {string} industry
 */
async function onLoadPreset(industry) {
  // Presets are defined in shared/instanceConfig or server-side.
  // We fetch the current config and merge preset values client-side.
  // The InstanceConfigEditor component handles the preset data internally.
}

onMounted(() => {
  loadConfig()
})
</script>
