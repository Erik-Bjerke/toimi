<template>
  <div class="space-y-6">
    <div
      v-for="gw in gateways"
      :key="gw.name"
      class="card card-border bg-base-100 shadow-sm"
    >
      <div class="card-body">
        <!-- Gateway header -->
        <div class="flex items-center justify-between flex-wrap gap-2">
          <div class="flex items-center gap-3">
            <h2 class="card-title text-lg capitalize">{{ gw.name }}</h2>
            <span
              v-if="gw.enabled"
              class="badge badge-success badge-sm"
            >{{ $t('gateway.enabled') }}</span>
            <span v-else class="badge badge-ghost badge-sm">{{ $t('gateway.disabled') }}</span>
            <span class="badge badge-outline badge-sm">{{ gw.mode }}</span>
          </div>
          <div class="flex items-center gap-3">
            <label class="label cursor-pointer gap-2">
              <span class="text-sm">{{ $t('gateway.default') }}</span>
              <input
                type="checkbox"
                class="toggle toggle-sm toggle-primary"
                :checked="gw.isDefault"
                @change="onToggle(gw.name, { isDefault: $event.target.checked })"
              />
            </label>
            <label class="label cursor-pointer gap-2">
              <span class="text-sm">{{ $t('gateway.enabled') }}</span>
              <input
                type="checkbox"
                class="toggle toggle-sm toggle-success"
                :checked="gw.enabled"
                @change="onToggle(gw.name, { enabled: $event.target.checked })"
              />
            </label>
          </div>
        </div>

        <!-- Mode tabs -->
        <div role="tablist" class="tabs tabs-bordered mt-4">
          <button
            role="tab"
            class="tab"
            :class="{ 'tab-active': activeTab[gw.name] !== 'live' }"
            @click="activeTab[gw.name] = 'test'"
          >
            {{ $t('gateway.testMode') }}
          </button>
          <button
            role="tab"
            class="tab"
            :class="{ 'tab-active': activeTab[gw.name] === 'live' }"
            @click="activeTab[gw.name] = 'live'"
          >
            {{ $t('gateway.liveMode') }}
          </button>
        </div>

        <!-- Active mode selector -->
        <div class="flex items-center gap-2 mt-2">
          <span class="text-sm text-base-content/60">{{ $t('gateway.activeMode') }}:</span>
          <select
            class="select select-bordered select-xs"
            :value="gw.mode"
            @change="onToggle(gw.name, { activeMode: $event.target.value })"
          >
            <option value="test">{{ $t('gateway.testMode') }}</option>
            <option value="live">{{ $t('gateway.liveMode') }}</option>
          </select>
        </div>

        <!-- Config fields for the active tab -->
        <div class="space-y-3 mt-3">
          <div
            v-for="field in fieldsForMode(gw, currentTab(gw.name))"
            :key="`${gw.name}-${currentTab(gw.name)}-${field.key}`"
            class="form-control"
          >
            <label class="label">
              <span class="text-sm">{{ $t(field.label) }}</span>
              <span v-if="field.required" class="text-error text-xs">*</span>
            </label>

            <input
              v-if="field.type === 'secret'"
              type="password"
              class="input input-bordered w-full"
              :placeholder="field.placeholder || ''"
              :value="getFieldValue(gw, field.key)"
              @input="onFieldChange(gw.name, currentTab(gw.name), field.key, $event.target.value)"
            />
            <input
              v-else-if="field.type === 'url'"
              type="url"
              class="input input-bordered w-full"
              :placeholder="field.placeholder || 'https://'"
              :value="getFieldValue(gw, field.key)"
              @input="onFieldChange(gw.name, currentTab(gw.name), field.key, $event.target.value)"
            />
            <input
              v-else
              type="text"
              class="input input-bordered w-full"
              :placeholder="field.placeholder || ''"
              :value="getFieldValue(gw, field.key)"
              @input="onFieldChange(gw.name, currentTab(gw.name), field.key, $event.target.value)"
            />

            <label v-if="field.helpText" class="label">
              <span class="text-xs text-base-content/50">{{ $t(field.helpText) }}</span>
            </label>
          </div>
        </div>

        <!-- Webhook URLs -->
        <div class="mt-4 bg-base-200 rounded-lg p-3 space-y-1">
          <p class="text-sm text-base-content/70">
            <span class="font-medium">{{ $t('gateway.webhookUrl') }}:</span>
            <code class="ml-1 text-xs select-all">{{ webhookUrl(gw.name) }}</code>
          </p>
          <p class="text-sm text-base-content/70">
            <span class="font-medium">{{ $t('gateway.connectWebhookUrl') }}:</span>
            <code class="ml-1 text-xs select-all">{{ connectWebhookUrl(gw.name) }}</code>
          </p>
        </div>

        <!-- Save button -->
        <div class="card-actions justify-end mt-4">
          <button
            class="btn btn-primary btn-sm"
            :disabled="!hasChanges(gw.name, currentTab(gw.name)) || saving === gw.name"
            @click="save(gw.name)"
          >
            <span v-if="saving === gw.name" class="loading loading-spinner loading-xs" />
            {{ $t('common.save') }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
const props = defineProps({
  gateways: { type: Array, required: true },
})

const emit = defineEmits(['save'])

const editState = ref({})
const activeTab = ref({})
const saving = ref(null)

function currentTab(gwName) {
  return activeTab.value[gwName] || 'test'
}

function fieldsForMode(gw, mode) {
  return (gw.configSchema?.fields || []).filter((f) => f.group === mode)
}

function getFieldValue(gw, key) {
  const mode = currentTab(gw.name)
  const edited = editState.value[`${gw.name}:${mode}`]
  if (edited && key in edited) return edited[key]
  const modeConfig = mode === 'live' ? gw.liveConfig : gw.testConfig
  return modeConfig?.[key] ?? ''
}

function onFieldChange(gwName, mode, key, value) {
  const stateKey = `${gwName}:${mode}`
  if (!editState.value[stateKey]) editState.value[stateKey] = {}
  editState.value[stateKey][key] = value
}

function hasChanges(gwName, mode) {
  const stateKey = `${gwName}:${mode}`
  return editState.value[stateKey] && Object.keys(editState.value[stateKey]).length > 0
}

function webhookUrl(gwName) {
  return `${window.location.origin}/api/gateway/webhook/${gwName}`
}

function connectWebhookUrl(gwName) {
  return `${window.location.origin}/api/gateway/webhook-connect/${gwName}`
}

async function save(gwName) {
  const mode = currentTab(gwName)
  const stateKey = `${gwName}:${mode}`
  saving.value = gwName
  try {
    const config = { ...editState.value[stateKey] }
    emit('save', { name: gwName, mode, config })
    delete editState.value[stateKey]
  } finally {
    saving.value = null
  }
}

function onToggle(gwName, opts) {
  emit('save', { name: gwName, ...opts })
}
</script>
