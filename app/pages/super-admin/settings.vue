<template>
  <div class="p-6 space-y-6">
    <div>
      <h1 class="text-2xl font-bold">{{ $t('settings.instance.title') }}</h1>
      <p class="text-sm text-base-content/60 mt-1">{{ $t('settings.instance.description') }}</p>
    </div>

    <div v-if="loading" class="flex justify-center py-12">
      <span class="loading loading-spinner loading-lg" />
    </div>

    <div v-if="error" class="alert alert-error text-sm">
      <Icon name="lucide:alert-circle" class="w-4 h-4" />
      <span>{{ error }}</span>
    </div>

    <div v-if="success" class="alert alert-success text-sm">
      <Icon name="lucide:check-circle" class="w-4 h-4" />
      <span>{{ success }}</span>
    </div>

    <div v-for="section in sections" :key="section.key" class="card card-border bg-base-100 shadow-sm">
      <div class="card-body">
        <div class="flex items-center gap-2 mb-4">
          <Icon :name="section.icon" class="w-5 h-5" />
          <h2 class="card-title text-lg">{{ $t(section.label) }}</h2>
        </div>
        <p class="text-sm text-base-content/60 mb-4">{{ $t(section.description) }}</p>

        <div v-for="group in section.groups" :key="group" class="space-y-3 mb-4">
          <h3 class="text-sm font-semibold uppercase tracking-wide text-base-content/60">
            {{ $t(`settings.group.${group}`) }}
          </h3>

          <div v-for="field in fieldsForGroup(section, group)" :key="field.key" class="form-control">
            <label class="label">
              <span class="text-sm">{{ $t(field.label) }}</span>
              <span v-if="field.required" class="text-error text-xs">*</span>
            </label>

            <input
              v-if="field.type === 'secret'"
              type="password"
              class="input input-bordered w-full"
              :placeholder="field.placeholder || ''"
              :value="getFieldValue(section.key, field.key, section)"
              @input="onFieldChange(section.key, field.key, $event.target.value)"
            />
            <input
              v-else-if="field.type === 'toggle'"
              type="checkbox"
              class="toggle toggle-primary"
              :checked="getFieldValue(section.key, field.key, section)"
              @change="onFieldChange(section.key, field.key, $event.target.checked)"
            />
            <input
              v-else-if="field.type === 'number'"
              type="number"
              class="input input-bordered w-full"
              :placeholder="field.placeholder || ''"
              :value="getFieldValue(section.key, field.key, section)"
              @input="onFieldChange(section.key, field.key, Number($event.target.value))"
            />
            <input
              v-else-if="field.type === 'email'"
              type="email"
              class="input input-bordered w-full"
              :placeholder="field.placeholder || ''"
              :value="getFieldValue(section.key, field.key, section)"
              @input="onFieldChange(section.key, field.key, $event.target.value)"
            />
            <input
              v-else
              type="text"
              class="input input-bordered w-full"
              :placeholder="field.placeholder || ''"
              :value="getFieldValue(section.key, field.key, section)"
              @input="onFieldChange(section.key, field.key, $event.target.value)"
            />

            <label v-if="field.helpText" class="label">
              <span class="text-xs text-base-content/50">{{ $t(field.helpText) }}</span>
            </label>
          </div>
        </div>

        <!-- Test email button (for email section) -->
        <div v-if="section.key === 'email'" class="flex items-center gap-2 mt-2">
          <input
            v-model="testEmailTo"
            type="email"
            class="input input-bordered input-sm flex-1"
            placeholder="test@example.com"
          />
          <button
            class="btn btn-outline btn-sm"
            :disabled="!testEmailTo || testingEmail"
            @click="onTestEmail"
          >
            <span v-if="testingEmail" class="loading loading-spinner loading-xs" />
            {{ $t('settings.email.sendTest') }}
          </button>
        </div>

        <div class="card-actions justify-end mt-4">
          <button
            class="btn btn-primary btn-sm"
            :disabled="!hasChanges(section.key) || saving === section.key"
            @click="onSave(section.key)"
          >
            <span v-if="saving === section.key" class="loading loading-spinner loading-xs" />
            {{ $t('common.save') }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
definePageMeta({
  layout: 'super-admin',
  middleware: ['super-admin'],
})

const { fetchSettings, updateSettings, sendTestEmail } = useSuperAdmin()

const sections = ref([])
const loading = ref(false)
const saving = ref(null)
const error = ref(null)
const success = ref(null)
const editState = ref({})
const testEmailTo = ref('')
const testingEmail = ref(false)

function fieldsForGroup(section, group) {
  return (section.fields || []).filter((f) => f.group === group)
}

function getFieldValue(sectionKey, fieldKey, section) {
  if (editState.value[sectionKey]?.[fieldKey] !== undefined) {
    return editState.value[sectionKey][fieldKey]
  }
  const field = section.fields.find((f) => f.key === fieldKey)
  return section.config?.[fieldKey] ?? field?.defaultValue ?? null
}

function onFieldChange(sectionKey, fieldKey, value) {
  if (!editState.value[sectionKey]) editState.value[sectionKey] = {}
  editState.value[sectionKey][fieldKey] = value
}

function hasChanges(sectionKey) {
  return editState.value[sectionKey] && Object.keys(editState.value[sectionKey]).length > 0
}

async function loadAll() {
  loading.value = true
  error.value = null
  try {
    const data = await fetchSettings()
    sections.value = data.settings || []
  } catch (err) {
    error.value = err?.data?.message || err?.message || 'Failed to load settings'
  } finally {
    loading.value = false
  }
}

async function onSave(sectionKey) {
  error.value = null
  success.value = null
  saving.value = sectionKey
  try {
    const section = sections.value.find((s) => s.key === sectionKey)
    const merged = { ...(section?.config || {}), ...editState.value[sectionKey] }
    await updateSettings(sectionKey, merged)
    success.value = 'Settings saved'
    delete editState.value[sectionKey]
    await loadAll()
    setTimeout(() => { success.value = null }, 3000)
  } catch (err) {
    error.value = err?.data?.message || err?.message || 'Failed to save'
  } finally {
    saving.value = null
  }
}

async function onTestEmail() {
  error.value = null
  success.value = null
  testingEmail.value = true
  try {
    const result = await sendTestEmail(testEmailTo.value)
    success.value = result.message
    setTimeout(() => { success.value = null }, 5000)
  } catch (err) {
    error.value = err?.data?.message || err?.message || 'Failed to send test email'
  } finally {
    testingEmail.value = false
  }
}

onMounted(() => loadAll())
</script>
