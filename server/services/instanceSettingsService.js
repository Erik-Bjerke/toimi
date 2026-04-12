/**
 * Instance settings service — reads and writes instance-level settings
 * from the database. Used for email/SMTP config, push notification config,
 * and any other settings managed via the Super Admin dashboard.
 *
 * Settings are cached in memory after first load.
 */

import { sql } from '../db/index.js'

/** @type {Map<string, Object>} key → config */
const cache = new Map()
let loaded = false

/**
 * @typedef {Object} SettingsField
 * @property {string} key
 * @property {string} label - i18n key
 * @property {'text'|'email'|'number'|'secret'|'toggle'|'select'} type
 * @property {boolean} required
 * @property {string} [group]
 * @property {string} [placeholder]
 * @property {string} [helpText]
 * @property {Array<{ value: string, label: string }>} [options]
 * @property {Object} [validation]
 * @property {*} [defaultValue]
 */

/**
 * @typedef {Object} SettingsSchema
 * @property {string} key - Settings group identifier
 * @property {string} label - i18n key for the section title
 * @property {string} description - i18n key for the section description
 * @property {string} icon - Icon name for the sidebar/UI
 * @property {SettingsField[]} fields
 * @property {string[]} groups - Ordered group names for UI sections
 */

/** @type {SettingsSchema[]} */
const schemas = [
  {
    key: 'email',
    label: 'settings.email.title',
    description: 'settings.email.description',
    icon: 'heroicons:envelope',
    groups: ['smtp', 'sender', 'options'],
    fields: [
      {
        key: 'host',
        label: 'settings.email.host',
        type: 'text',
        required: true,
        group: 'smtp',
        placeholder: 'smtp.example.com',
        helpText: 'settings.email.help.host',
      },
      {
        key: 'port',
        label: 'settings.email.port',
        type: 'number',
        required: true,
        group: 'smtp',
        placeholder: '587',
        defaultValue: 587,
        helpText: 'settings.email.help.port',
      },
      {
        key: 'secure',
        label: 'settings.email.secure',
        type: 'toggle',
        required: false,
        group: 'smtp',
        defaultValue: false,
        helpText: 'settings.email.help.secure',
      },
      {
        key: 'username',
        label: 'settings.email.username',
        type: 'text',
        required: false,
        group: 'smtp',
        placeholder: 'user@example.com',
        helpText: 'settings.email.help.username',
      },
      {
        key: 'password',
        label: 'settings.email.password',
        type: 'secret',
        required: false,
        group: 'smtp',
        helpText: 'settings.email.help.password',
      },
      {
        key: 'fromAddress',
        label: 'settings.email.fromAddress',
        type: 'email',
        required: true,
        group: 'sender',
        placeholder: 'noreply@example.com',
        helpText: 'settings.email.help.fromAddress',
      },
      {
        key: 'fromName',
        label: 'settings.email.fromName',
        type: 'text',
        required: false,
        group: 'sender',
        placeholder: 'Toimi',
        defaultValue: 'Toimi',
      },
      {
        key: 'replyTo',
        label: 'settings.email.replyTo',
        type: 'email',
        required: false,
        group: 'sender',
        placeholder: 'support@example.com',
      },
    ],
  },
]

/**
 * Load all instance settings from the database.
 * @returns {Promise<void>}
 */
export async function loadSettings() {
  try {
    const rows = await sql`SELECT key, config FROM app.instance_settings`
    cache.clear()
    for (const row of rows) {
      cache.set(row.key, row.config || {})
    }
  } catch (err) {
    console.warn('[instance-settings] Could not load:', err.message)
  }
  loaded = true
}

/**
 * Get settings for a group.
 * @param {string} key
 * @returns {Object}
 */
export function getSettings(key) {
  return cache.get(key) || {}
}

/**
 * Get a single setting value.
 * @param {string} group
 * @param {string} field
 * @returns {*}
 */
export function getSetting(group, field) {
  return getSettings(group)[field] ?? null
}

/**
 * Save settings for a group.
 * @param {string} key
 * @param {Object} config
 * @returns {Promise<void>}
 */
export async function saveSettings(key, config) {
  await sql`
    INSERT INTO app.instance_settings (key, config)
    VALUES (${key}, ${sql.json(config)})
    ON CONFLICT (key) DO UPDATE SET
      config = ${sql.json(config)},
      updated_at = NOW()
  `
  cache.set(key, config)
}

/**
 * Get all registered settings schemas.
 * @returns {SettingsSchema[]}
 */
export function getSettingsSchemas() {
  return schemas
}

/**
 * Get a specific settings schema by key.
 * @param {string} key
 * @returns {SettingsSchema|undefined}
 */
export function getSettingsSchema(key) {
  return schemas.find((s) => s.key === key)
}

/**
 * Validate settings against a schema.
 * @param {Object} config
 * @param {SettingsSchema} schema
 * @returns {string[]}
 */
export function validateSettings(config, schema) {
  const errors = []
  for (const field of schema.fields) {
    const value = config[field.key]
    if (field.required && (!value || (typeof value === 'string' && value.trim() === ''))) {
      errors.push(`${field.label || field.key} is required`)
    }
    if (value && field.validation?.pattern) {
      if (!new RegExp(field.validation.pattern).test(String(value))) {
        errors.push(field.validation.message || `${field.label || field.key} is invalid`)
      }
    }
  }
  return errors
}
