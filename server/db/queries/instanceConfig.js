import { sql } from '../index.js'

// ─── Instance Config CRUD ────────────────────────────────────────────────────

/**
 * Get the single instance config row.
 * @returns {Promise<Object|undefined>}
 */
export async function findInstanceConfig() {
  const [config] = await sql`
    SELECT id, industry, terminology, resource_schema,
           feature_toggles, theme_config,
           created_at, updated_at
    FROM app.instance_config
    ORDER BY id ASC
    LIMIT 1
  `
  return config
}

/**
 * Upsert instance configuration.
 * @param {Object} data
 * @param {string} [data.industry]
 * @param {Object} [data.terminology]
 * @param {Object} [data.resourceSchema]
 * @param {Object} [data.featureToggles]
 * @param {Object} [data.themeConfig]
 * @returns {Promise<Object>}
 */
export async function upsertInstanceConfig(data) {
  const existing = await findInstanceConfig()

  if (existing) {
    const fields = {}
    if (data.industry !== undefined) fields.industry = data.industry
    if (data.terminology !== undefined) fields.terminology = JSON.stringify(data.terminology)
    if (data.resourceSchema !== undefined) fields.resource_schema = JSON.stringify(data.resourceSchema)
    if (data.featureToggles !== undefined) fields.feature_toggles = JSON.stringify(data.featureToggles)
    if (data.themeConfig !== undefined) fields.theme_config = JSON.stringify(data.themeConfig)

    if (Object.keys(fields).length === 0) return existing

    const [updated] = await sql`
      UPDATE app.instance_config
      SET ${sql(fields)}, updated_at = NOW()
      WHERE id = ${existing.id}
      RETURNING *
    `
    return updated
  }

  const [created] = await sql`
    INSERT INTO app.instance_config (
      industry, terminology, resource_schema, feature_toggles, theme_config
    )
    VALUES (
      ${data.industry || 'general_booking'},
      ${JSON.stringify(data.terminology || {})},
      ${JSON.stringify(data.resourceSchema || {})},
      ${JSON.stringify(data.featureToggles || {})},
      ${JSON.stringify(data.themeConfig || {})}
    )
    RETURNING *
  `
  return created
}

/**
 * Get preset configuration for a given industry.
 * Returns terminology, resource schema, and feature toggles defaults.
 * @param {string} industry
 * @returns {Object}
 */
export function findPresetConfig(industry) {
  const presets = {
    dog_walking: {
      terminology: {
        resource: 'Dog',
        resources: 'Dogs',
        service_session: 'Walk',
        service_sessions: 'Walks',
        drop_off_time: 'Pick-up',
        pickup_time: 'Drop-off',
        checkin_time: 'Start',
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
        resources: true,
        recurring_bookings: true,
        invoicing: true,
        payouts: true,
        chat: true,
        reports: true,
        routes: true,
      },
    },
    pet_hotel: {
      terminology: {
        resource: 'Pet',
        resources: 'Pets',
        service_session: 'Stay',
        service_sessions: 'Stays',
        drop_off_time: 'Check-in',
        pickup_time: 'Check-out',
        checkin_time: 'Arrival',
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
        resources: true,
        recurring_bookings: true,
        invoicing: true,
        payouts: false,
        chat: true,
        reports: true,
        routes: false,
      },
    },
    kennel: {
      terminology: {
        resource: 'Pet',
        resources: 'Pets',
        service_session: 'Boarding',
        service_sessions: 'Boardings',
        drop_off_time: 'Drop-off',
        pickup_time: 'Collection',
        checkin_time: 'Arrival',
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
        resources: true,
        recurring_bookings: true,
        invoicing: true,
        payouts: false,
        chat: true,
        reports: true,
        routes: false,
      },
    },
    hair_salon: {
      terminology: {
        resource: 'Client',
        resources: 'Clients',
        service_session: 'Appointment',
        service_sessions: 'Appointments',
        drop_off_time: 'Start Time',
        pickup_time: 'End Time',
        checkin_time: 'Arrival',
      },
      resourceSchema: {
        fields: [
          { key: 'hair_type', label: 'Hair Type', type: 'text', required: false },
          { key: 'allergies', label: 'Allergies', type: 'textarea', required: false },
          { key: 'preferences', label: 'Preferences', type: 'textarea', required: false },
        ],
      },
      featureToggles: {
        resources: false,
        recurring_bookings: true,
        invoicing: true,
        payouts: true,
        chat: false,
        reports: true,
        routes: false,
      },
    },
    general_booking: {
      terminology: {
        resource: 'Resource',
        resources: 'Resources',
        service_session: 'Session',
        service_sessions: 'Sessions',
        drop_off_time: 'Start',
        pickup_time: 'End',
        checkin_time: 'Check-in',
      },
      resourceSchema: {
        fields: [
          { key: 'notes', label: 'Notes', type: 'textarea', required: false },
        ],
      },
      featureToggles: {
        resources: true,
        recurring_bookings: true,
        invoicing: true,
        payouts: true,
        chat: true,
        reports: true,
        routes: false,
      },
    },
  }

  return presets[industry] || presets.general_booking
}
