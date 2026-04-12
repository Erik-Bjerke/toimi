<template>
  <div class="p-4 max-w-2xl mx-auto space-y-6">
    <h1 class="text-2xl font-bold">Chat Settings</h1>

    <div v-if="!isAdmin" class="alert alert-error">
      <span>You do not have permission to access this page.</span>
    </div>

    <div v-else-if="loading" class="flex justify-center py-12">
      <span class="loading loading-spinner loading-lg" />
    </div>

    <template v-else>
      <!-- Chat Enable/Disable -->
      <div class="card bg-base-100 shadow">
        <div class="card-body space-y-4">
          <h2 class="card-title text-lg">Chat</h2>
          <label class="label cursor-pointer">
            <span class="text-sm">Enable chat for all users</span>
            <input
              type="checkbox"
              class="toggle toggle-primary"
              :checked="chatEnabled"
              :disabled="saving"
              @change="toggleChat($event.target.checked)"
            />
          </label>
          <p class="text-xs text-base-content/60">
            When enabled, admins can chat with anyone, staff can chat with each other and you, and clients can chat with you and selected staff.
          </p>
        </div>
      </div>

      <!-- Support Chat Config -->
      <div class="card bg-base-100 shadow">
        <div class="card-body space-y-4">
          <h2 class="card-title text-lg">Support Chat</h2>

          <label class="label cursor-pointer">
            <span class="text-sm">Enable support chat</span>
            <input
              type="checkbox"
              class="toggle toggle-primary"
              :checked="supportConfig.enabled"
              :disabled="saving"
              @change="updateSupport('enabled', $event.target.checked)"
            />
          </label>

          <div class="flex flex-col">
            <label class="label"><span class="text-sm">Display name</span></label>
            <div class="flex gap-2">
              <input
                v-model="supportConfig.display_name"
                type="text"
                class="input w-full"
                placeholder="Support"
              />
              <button class="btn btn-primary btn-sm" :disabled="saving" @click="updateSupport('display_name', supportConfig.display_name)">
                Save
              </button>
            </div>
            <p class="text-xs text-base-content/60 mt-1">The name clients see for the support chat.</p>
          </div>

          <div class="flex flex-col">
            <label class="label"><span class="text-sm">Responder identity</span></label>
            <select
              v-model="supportConfig.responder_identity"
              class="select w-full"
              :disabled="saving"
              @change="updateSupport('responder_identity', supportConfig.responder_identity)"
            >
              <option value="company">Company name</option>
              <option value="name">Staff member name</option>
              <option value="both">Both (name + company)</option>
            </select>
            <p class="text-xs text-base-content/60 mt-1">How clients see who replied in support chat.</p>
          </div>

          <label class="label cursor-pointer">
            <div>
              <span class="text-sm">Disable direct messages to clients</span>
              <p class="text-xs text-base-content/60">When on, all client communication goes through support chat only.</p>
            </div>
            <input
              type="checkbox"
              class="toggle toggle-primary"
              :checked="supportConfig.disable_dms"
              :disabled="saving"
              @change="updateSupport('disable_dms', $event.target.checked)"
            />
          </label>

          <label class="label cursor-pointer">
            <div>
              <span class="text-sm">Staff can initiate support threads</span>
              <p class="text-xs text-base-content/60">When off, only admins can start new support conversations.</p>
            </div>
            <input
              type="checkbox"
              class="toggle toggle-primary"
              :checked="supportConfig.staff_can_initiate"
              :disabled="saving"
              @change="updateSupport('staff_can_initiate', $event.target.checked)"
            />
          </label>
        </div>
      </div>

      <!-- Status messages -->
      <div v-if="error" class="alert alert-error">
        <span>{{ error }}</span>
      </div>
      <div v-if="success" class="alert alert-success">
        <span>{{ success }}</span>
      </div>
    </template>
  </div>
</template>

<script setup>
definePageMeta({
  layout: 'default',
  middleware: 'auth',
})

const { isAdmin } = usePermissions()
const { company, fetchCompany, updateCompany, fetchSupportChatConfig, updateSupportChatConfig } = useCompany()

const loading = ref(true)
const saving = ref(false)
const error = ref('')
const success = ref('')

const chatEnabled = ref(false)
const supportConfig = ref({
  enabled: false,
  display_name: 'Support',
  responder_identity: 'company',
  disable_dms: false,
  staff_can_initiate: true,
})

onMounted(async () => {
  if (!isAdmin.value) {
    loading.value = false
    return
  }
  try {
    await fetchCompany()
    chatEnabled.value = company.value?.chat_enabled !== false

    const config = await fetchSupportChatConfig()
    if (config) {
      supportConfig.value = {
        enabled: config.enabled ?? false,
        display_name: config.display_name ?? 'Support',
        responder_identity: config.responder_identity ?? 'company',
        disable_dms: config.disable_dms ?? false,
        staff_can_initiate: config.staff_can_initiate ?? true,
      }
    }
  } finally {
    loading.value = false
  }
})

function clearMessages() {
  error.value = ''
  success.value = ''
}

async function toggleChat(enabled) {
  clearMessages()
  saving.value = true
  try {
    await updateCompany({ chat_enabled: enabled })
    chatEnabled.value = enabled
    success.value = `Chat ${enabled ? 'enabled' : 'disabled'}`
  } catch (err) {
    error.value = err?.data?.message || 'Failed to update chat setting'
    chatEnabled.value = !enabled
  } finally {
    saving.value = false
  }
}

async function updateSupport(key, value) {
  clearMessages()
  saving.value = true
  try {
    await updateSupportChatConfig({ [key]: value })
    success.value = 'Support chat settings updated'
  } catch (err) {
    error.value = err?.data?.message || 'Failed to update support chat setting'
    // Revert the local value
    const config = await fetchSupportChatConfig()
    if (config) {
      supportConfig.value = {
        enabled: config.enabled ?? false,
        display_name: config.display_name ?? 'Support',
        responder_identity: config.responder_identity ?? 'company',
        disable_dms: config.disable_dms ?? false,
        staff_can_initiate: config.staff_can_initiate ?? true,
      }
    }
  } finally {
    saving.value = false
  }
}
</script>
