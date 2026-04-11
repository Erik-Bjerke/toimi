<template>
  <form class="space-y-4" @submit.prevent="handleSubmit">
    <!-- Name (always required) -->
    <div class="form-control">
      <label class="label"><span class="label-text">Name</span></label>
      <input v-model="form.name" type="text" class="input input-bordered" required />
    </div>

    <!-- Dynamic fields from Instance_Config resource schema -->
    <template v-for="field in schemaFields" :key="field.key">
      <!-- Text -->
      <div v-if="field.type === 'text'" class="form-control">
        <label class="label"><span class="label-text">{{ field.label }}</span></label>
        <input v-model="form.data[field.key]" type="text" class="input input-bordered" />
      </div>

      <!-- Number -->
      <div v-else-if="field.type === 'number'" class="form-control">
        <label class="label"><span class="label-text">{{ field.label }}</span></label>
        <input v-model.number="form.data[field.key]" type="number" class="input input-bordered" />
      </div>

      <!-- Date -->
      <div v-else-if="field.type === 'date'" class="form-control">
        <label class="label"><span class="label-text">{{ field.label }}</span></label>
        <input v-model="form.data[field.key]" type="date" class="input input-bordered" />
      </div>

      <!-- Boolean -->
      <div v-else-if="field.type === 'boolean'" class="form-control">
        <label class="label cursor-pointer justify-start gap-3">
          <input v-model="form.data[field.key]" type="checkbox" class="checkbox checkbox-primary" />
          <span class="label-text">{{ field.label }}</span>
        </label>
      </div>

      <!-- Select (single) -->
      <div v-else-if="field.type === 'select'" class="form-control">
        <label class="label"><span class="label-text">{{ field.label }}</span></label>
        <select v-model="form.data[field.key]" class="select select-bordered">
          <option value="">Select...</option>
          <option v-for="opt in field.options" :key="opt" :value="opt">{{ opt }}</option>
        </select>
      </div>

      <!-- Select (multi) -->
      <div v-else-if="field.type === 'multi_select'" class="form-control">
        <label class="label"><span class="label-text">{{ field.label }}</span></label>
        <div class="flex flex-wrap gap-2">
          <label v-for="opt in field.options" :key="opt" class="label cursor-pointer gap-2">
            <input
              type="checkbox"
              class="checkbox checkbox-sm checkbox-primary"
              :checked="(form.data[field.key] || []).includes(opt)"
              @change="toggleMultiSelect(field.key, opt)"
            />
            <span class="label-text text-sm">{{ opt }}</span>
          </label>
        </div>
      </div>

      <!-- Rich text (textarea fallback) -->
      <div v-else-if="field.type === 'rich_text'" class="form-control">
        <label class="label"><span class="label-text">{{ field.label }}</span></label>
        <textarea v-model="form.data[field.key]" class="textarea textarea-bordered" rows="3" />
      </div>

      <!-- File upload -->
      <div v-else-if="field.type === 'file'" class="form-control">
        <label class="label"><span class="label-text">{{ field.label }}</span></label>
        <input type="file" class="file-input file-input-bordered file-input-sm" @change="handleFieldFile(field.key, $event)" />
        <p v-if="form.data[field.key]" class="text-xs text-success mt-1">File uploaded</p>
      </div>
    </template>

    <!-- Actions -->
    <div class="flex gap-2 pt-2">
      <button type="submit" class="btn btn-primary" :disabled="saving">
        <span v-if="saving" class="loading loading-spinner loading-xs" />
        {{ resource ? 'Save' : 'Create' }}
      </button>
      <button type="button" class="btn btn-ghost" @click="$router.back()">Cancel</button>
    </div>

    <div v-if="error" class="alert alert-error mt-2">
      <span>{{ error }}</span>
    </div>
  </form>
</template>

<script setup>
/**
 * ResourceForm — dynamic fields from Instance_Config resource schema.
 * Renders form fields based on the instance's configured resource schema.
 * The `data` JSONB field stores all configurable fields.
 */
const props = defineProps({
  /** Existing resource to edit (null for create) */
  resource: {
    type: Object,
    default: null,
  },
})

const emit = defineEmits(['saved'])

const { createResource, updateResource } = useResources()
const { uploadFile } = useFiles()
const { term } = useTerminology()
const { activeMembership } = usePermissions()

const saving = ref(false)
const error = ref('')

/**
 * Default dog-walking instance schema fields.
 * In production, this comes from Instance_Config.
 */
const defaultSchema = [
  { key: 'breed', label: 'Breed', type: 'text' },
  { key: 'sex', label: 'Sex', type: 'select', options: ['Male', 'Female'] },
  { key: 'birthDate', label: 'Birth Date', type: 'date' },
  { key: 'size', label: 'Size', type: 'select', options: ['Small', 'Medium', 'Large', 'Extra Large'] },
  { key: 'allergyInfo', label: 'Allergy Information', type: 'rich_text' },
  { key: 'insurance', label: 'Insurance Details', type: 'text' },
  { key: 'feedingRoutine', label: 'Feeding Routine', type: 'rich_text' },
  { key: 'behavioralAssessment', label: 'Behavioral Assessment', type: 'rich_text' },
  { key: 'microchip', label: 'Microchip Number', type: 'text' },
  { key: 'vetInfo', label: 'Vet Information', type: 'text' },
]

/** Resource schema fields — from Instance_Config or default */
const schemaFields = computed(() => {
  // TODO: Load from Instance_Config when super-admin config is implemented
  return defaultSchema
})

const form = reactive({
  name: props.resource?.name || '',
  data: { ...(props.resource?.data || {}) },
})

// Sync form when resource prop changes
watch(() => props.resource, (res) => {
  if (res) {
    form.name = res.name || ''
    form.data = { ...(res.data || {}) }
  }
}, { deep: true })

function toggleMultiSelect(key, opt) {
  const arr = form.data[key] || []
  const idx = arr.indexOf(opt)
  if (idx >= 0) {
    arr.splice(idx, 1)
  } else {
    arr.push(opt)
  }
  form.data[key] = [...arr]
}

async function handleFieldFile(key, event) {
  const file = event.target.files?.[0]
  if (!file) return
  try {
    const { fileId } = await uploadFile({
      file,
      entityType: 'resource_document',
      entityId: props.resource?.id || '',
    })
    form.data[key] = fileId
  } catch (err) {
    console.error('File upload failed:', err)
  }
}

async function handleSubmit() {
  saving.value = true
  error.value = ''
  try {
    const payload = {
      name: form.name,
      data: form.data,
    }

    let result
    if (props.resource?.id) {
      result = await updateResource(props.resource.id, payload)
    } else {
      payload.ownerId = activeMembership.value?.user_id || ''
      payload.companyId = activeMembership.value?.company_id || ''
      result = await createResource(payload)
    }
    emit('saved', result)
  } catch (err) {
    error.value = err?.data?.message || err?.message || 'Failed to save'
  } finally {
    saving.value = false
  }
}
</script>
