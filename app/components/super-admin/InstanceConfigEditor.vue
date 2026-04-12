<template>
  <div class="space-y-6">
    <!-- Industry Selection -->
    <div class="card bg-base-200">
      <div class="card-body">
        <h2 class="card-title">Industry</h2>
        <div class="form-control w-full max-w-xs">
          <label class="label"><span class="label-text">Industry type</span></label>
          <select v-model="form.industry" class="select select-bordered">
            <option v-for="ind in industries" :key="ind" :value="ind">
              {{ ind.replace(/_/g, ' ') }}
            </option>
          </select>
        </div>

        <div class="mt-4">
          <button class="btn btn-secondary btn-sm" :disabled="loading" @click="loadPreset">
            Load Preset
          </button>
          <span class="text-sm text-base-content/60 ml-2">
            Fill terminology, resource schema, and feature toggles from industry defaults
          </span>
        </div>
      </div>
    </div>

    <!-- Terminology -->
    <div class="card bg-base-200">
      <div class="card-body">
        <h2 class="card-title">Terminology</h2>
        <p class="text-sm text-base-content/60 mb-2">Override display labels used throughout the app</p>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div v-for="key in terminologyKeys" :key="key" class="form-control">
            <label class="label"><span class="label-text">{{ key.replace(/_/g, ' ') }}</span></label>
            <input
              v-model="form.terminology[key]"
              type="text"
              class="input input-bordered input-sm"
              :placeholder="key"
            />
          </div>
        </div>
      </div>
    </div>

    <!-- Resource Schema -->
    <div class="card bg-base-200">
      <div class="card-body">
        <h2 class="card-title">Resource Schema</h2>
        <p class="text-sm text-base-content/60 mb-2">Define custom fields for resources</p>

        <div class="overflow-x-auto">
          <table class="table table-sm">
            <thead>
              <tr>
                <th>Key</th>
                <th>Label</th>
                <th>Type</th>
                <th>Required</th>
                <th />
              </tr>
            </thead>
            <tbody>
              <tr v-for="(field, idx) in form.resourceSchema.fields" :key="idx">
                <td>
                  <input v-model="field.key" type="text" class="input input-bordered input-xs w-28" placeholder="key" />
                </td>
                <td>
                  <input v-model="field.label" type="text" class="input input-bordered input-xs w-32" placeholder="Label" />
                </td>
                <td>
                  <select v-model="field.type" class="select select-bordered select-xs">
                    <option value="text">text</option>
                    <option value="number">number</option>
                    <option value="boolean">boolean</option>
                    <option value="textarea">textarea</option>
                  </select>
                </td>
                <td>
                  <input v-model="field.required" type="checkbox" class="toggle toggle-sm" />
                </td>
                <td>
                  <button class="btn btn-ghost btn-xs text-error" @click="removeField(idx)">✕</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <button class="btn btn-outline btn-sm mt-2" @click="addField">+ Add Field</button>
      </div>
    </div>

    <!-- Feature Toggles -->
    <div class="card bg-base-200">
      <div class="card-body">
        <h2 class="card-title">Feature Toggles</h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div v-for="toggle in featureToggleKeys" :key="toggle" class="form-control">
            <label class="label cursor-pointer">
              <span class="label-text">{{ toggle.replace(/_/g, ' ') }}</span>
              <input v-model="form.featureToggles[toggle]" type="checkbox" class="toggle toggle-primary" />
            </label>
          </div>
        </div>
      </div>
    </div>

    <!-- Theme Config -->
    <div class="card bg-base-200">
      <div class="card-body">
        <h2 class="card-title">Theme</h2>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div class="form-control">
            <label class="label"><span class="label-text">App Name</span></label>
            <input v-model="form.themeConfig.app_name" type="text" class="input input-bordered input-sm" placeholder="Toimi" />
          </div>
          <div class="form-control">
            <label class="label"><span class="label-text">Primary Color</span></label>
            <input v-model="form.themeConfig.primary_color" type="color" class="input input-bordered input-sm h-10" />
          </div>
          <div class="form-control">
            <label class="label"><span class="label-text">Secondary Color</span></label>
            <input v-model="form.themeConfig.secondary_color" type="color" class="input input-bordered input-sm h-10" />
          </div>
        </div>
      </div>
    </div>

    <!-- Save -->
    <div class="flex justify-end">
      <button class="btn btn-primary" :disabled="loading" @click="onSave">
        <span v-if="loading" class="loading loading-spinner loading-sm" />
        Save Configuration
      </button>
    </div>
  </div>
</template>

<script setup>
/**
 * Instance configuration editor component.
 * Provides a full editor for industry, terminology, resource schema, feature toggles, and theme.
 * Supports loading preset configurations for common industries.
 *
 * Validates: Requirements 31.1, 31.2, 31.3, 31.4, 31.5, 31.6, 31.7, 31.8
 */

const props = defineProps({
  /** @type {Object|null} Current instance config */
  config: { type: Object, default: null },
  /** @type {boolean} Whether a save operation is in progress */
  loading: { type: Boolean, default: false },
})

const emit = defineEmits(['save', 'load-preset'])

const industries = [
  'dog_walking', 'pet_hotel', 'kennel', 'cattery',
  'hair_salon', 'beauty_salon', 'spa', 'gym', 'general_booking',
]

const terminologyKeys = [
  'resource', 'resources', 'service_session', 'service_sessions',
  'drop_off_time', 'pickup_time', 'checkin_time', 'checkout_time',
]

const featureToggleKeys = [
  'resources', 'recurring_bookings', 'invoicing', 'payouts', 'chat', 'reports', 'routes',
]

/** Preset configurations for common industries (mirrors server-side presets) */
const presets = {
  dog_walking: {
    terminology: {
      resource: 'Dog', resources: 'Dogs', service_session: 'Walk', service_sessions: 'Walks',
      drop_off_time: 'Pick-up', pickup_time: 'Drop-off', checkin_time: 'Start', checkout_time: '',
    },
    resourceSchema: {
      fields: [
        { key: 'breed', label: 'Breed', type: 'text', required: false },
        { key: 'age', label: 'Age', type: 'number', required: false },
        { key: 'weight', label: 'Weight (kg)', type: 'number', required: false },
        { key: 'neutered', label: 'Neutered', type: 'boolean', required: false },
        { key: 'medical_notes', label: 'Medical Notes', type: 'textarea', required: false },
      ],
    },
    featureToggles: {
      resources: true, recurring_bookings: true, invoicing: true,
      payouts: true, chat: true, reports: true, routes: true,
    },
  },
  pet_hotel: {
    terminology: {
      resource: 'Pet', resources: 'Pets', service_session: 'Stay', service_sessions: 'Stays',
      drop_off_time: 'Check-in', pickup_time: 'Check-out', checkin_time: 'Arrival', checkout_time: '',
    },
    resourceSchema: {
      fields: [
        { key: 'species', label: 'Species', type: 'text', required: true },
        { key: 'breed', label: 'Breed', type: 'text', required: false },
        { key: 'weight', label: 'Weight (kg)', type: 'number', required: false },
        { key: 'dietary_needs', label: 'Dietary Needs', type: 'textarea', required: false },
        { key: 'medical_notes', label: 'Medical Notes', type: 'textarea', required: false },
      ],
    },
    featureToggles: {
      resources: true, recurring_bookings: true, invoicing: true,
      payouts: false, chat: true, reports: true, routes: false,
    },
  },
  kennel: {
    terminology: {
      resource: 'Pet', resources: 'Pets', service_session: 'Boarding', service_sessions: 'Boardings',
      drop_off_time: 'Drop-off', pickup_time: 'Collection', checkin_time: 'Arrival', checkout_time: '',
    },
    resourceSchema: {
      fields: [
        { key: 'species', label: 'Species', type: 'text', required: true },
        { key: 'breed', label: 'Breed', type: 'text', required: false },
        { key: 'vaccination_status', label: 'Vaccination Status', type: 'text', required: true },
        { key: 'dietary_needs', label: 'Dietary Needs', type: 'textarea', required: false },
        { key: 'medical_notes', label: 'Medical Notes', type: 'textarea', required: false },
      ],
    },
    featureToggles: {
      resources: true, recurring_bookings: true, invoicing: true,
      payouts: false, chat: true, reports: true, routes: false,
    },
  },
  hair_salon: {
    terminology: {
      resource: 'Client', resources: 'Clients', service_session: 'Appointment', service_sessions: 'Appointments',
      drop_off_time: 'Start Time', pickup_time: 'End Time', checkin_time: 'Arrival', checkout_time: '',
    },
    resourceSchema: {
      fields: [
        { key: 'hair_type', label: 'Hair Type', type: 'text', required: false },
        { key: 'allergies', label: 'Allergies', type: 'textarea', required: false },
        { key: 'preferences', label: 'Preferences', type: 'textarea', required: false },
      ],
    },
    featureToggles: {
      resources: false, recurring_bookings: true, invoicing: true,
      payouts: true, chat: false, reports: true, routes: false,
    },
  },
  general_booking: {
    terminology: {
      resource: 'Resource', resources: 'Resources', service_session: 'Session', service_sessions: 'Sessions',
      drop_off_time: 'Start', pickup_time: 'End', checkin_time: 'Check-in', checkout_time: '',
    },
    resourceSchema: {
      fields: [
        { key: 'notes', label: 'Notes', type: 'textarea', required: false },
      ],
    },
    featureToggles: {
      resources: true, recurring_bookings: true, invoicing: true,
      payouts: true, chat: true, reports: true, routes: false,
    },
  },
}

/** @returns {Object} Default empty form shape */
function defaultForm() {
  return {
    industry: 'general_booking',
    terminology: Object.fromEntries(terminologyKeys.map((k) => [k, ''])),
    resourceSchema: { fields: [] },
    featureToggles: Object.fromEntries(featureToggleKeys.map((k) => [k, false])),
    themeConfig: { app_name: '', primary_color: '#570df8', secondary_color: '#f000b8' },
  }
}

const form = reactive(defaultForm())

/** Populate form from config prop when it changes */
watch(
  () => props.config,
  (cfg) => {
    if (!cfg) return
    form.industry = cfg.industry || 'general_booking'
    form.terminology = { ...Object.fromEntries(terminologyKeys.map((k) => [k, ''])), ...cfg.terminology }
    form.resourceSchema = cfg.resource_schema?.fields
      ? { fields: cfg.resource_schema.fields.map((f) => ({ ...f })) }
      : { fields: [] }
    form.featureToggles = { ...Object.fromEntries(featureToggleKeys.map((k) => [k, false])), ...cfg.feature_toggles }
    form.themeConfig = {
      app_name: cfg.theme_config?.app_name || '',
      primary_color: cfg.theme_config?.primary_color || '#570df8',
      secondary_color: cfg.theme_config?.secondary_color || '#f000b8',
    }
  },
  { immediate: true },
)

function addField() {
  form.resourceSchema.fields.push({ key: '', label: '', type: 'text', required: false })
}

function removeField(idx) {
  form.resourceSchema.fields.splice(idx, 1)
}

function loadPreset() {
  const preset = presets[form.industry] || presets.general_booking
  form.terminology = { ...form.terminology, ...preset.terminology }
  form.resourceSchema = { fields: preset.resourceSchema.fields.map((f) => ({ ...f })) }
  form.featureToggles = { ...form.featureToggles, ...preset.featureToggles }
  emit('load-preset', form.industry)
}

function onSave() {
  emit('save', {
    industry: form.industry,
    terminology: { ...form.terminology },
    resourceSchema: { ...form.resourceSchema, fields: form.resourceSchema.fields.map((f) => ({ ...f })) },
    featureToggles: { ...form.featureToggles },
    themeConfig: { ...form.themeConfig },
  })
}
</script>
