<template>
  <div class="p-6 space-y-6">
    <h1 class="text-2xl font-bold">System Configuration</h1>

    <div v-if="loading" class="flex justify-center py-12">
      <span class="loading loading-spinner loading-lg" />
    </div>

    <template v-else>
      <!-- Feature Flags -->
      <div class="card bg-base-200">
        <div class="card-body">
          <h2 class="card-title">Feature Flags</h2>
          <p class="text-sm text-base-content/60 mb-4">
            Current feature toggles from instance configuration. Edit via the Config page.
          </p>
          <div v-if="featureToggles" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div v-for="(enabled, key) in featureToggles" :key="key" class="form-control">
              <label class="label cursor-pointer">
                <span class="label-text">{{ String(key).replace(/_/g, ' ') }}</span>
                <input type="checkbox" class="toggle toggle-primary" :checked="enabled" disabled />
              </label>
            </div>
          </div>
          <div v-else class="text-base-content/60">No feature toggles configured.</div>
        </div>
      </div>

      <!-- Rate Limits -->
      <div class="card bg-base-200">
        <div class="card-body">
          <h2 class="card-title">Rate Limits</h2>
          <p class="text-sm text-base-content/60 mb-4">Current rate limit configuration</p>
          <div class="overflow-x-auto">
            <table class="table table-sm">
              <thead>
                <tr>
                  <th>Endpoint</th>
                  <th>Window</th>
                  <th>Max Requests</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="rl in rateLimits" :key="rl.endpoint">
                  <td>{{ rl.endpoint }}</td>
                  <td>{{ rl.window }}</td>
                  <td>{{ rl.maxRequests }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- API Keys -->
      <div class="card bg-base-200">
        <div class="card-body">
          <h2 class="card-title">API Keys</h2>
          <p class="text-sm text-base-content/60 mb-4">Manage API keys for external integrations</p>
          <div class="text-base-content/60 italic">
            API key management coming soon.
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
/**
 * Super admin system configuration page.
 * Displays feature flags (from instance config), rate limits, and API key placeholders.
 *
 * Validates: Requirements 31.7, 31.8
 */
definePageMeta({
  layout: 'super-admin',
  middleware: ['auth', 'super-admin'],
})

const { fetchConfig } = useSuperAdmin()

const loading = ref(false)
const featureToggles = ref(null)

/** Placeholder rate limit display data */
const rateLimits = ref([
  { endpoint: '/api/auth/*', window: '15 min', maxRequests: 30 },
  { endpoint: '/api/bookings/*', window: '1 min', maxRequests: 60 },
  { endpoint: '/api/chat/*', window: '1 min', maxRequests: 120 },
  { endpoint: '/api/super-admin/*', window: '1 min', maxRequests: 30 },
])

async function loadSystem() {
  loading.value = true
  try {
    const data = await fetchConfig()
    featureToggles.value = data.config?.feature_toggles || null
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  loadSystem()
})
</script>
