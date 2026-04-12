/**
 * GET /api/super-admin/settings
 *
 * Returns all instance settings schemas with current values (secrets masked).
 */
import { getSettingsSchemas, getSettings } from '~~/server/services/instanceSettingsService.js'

export default defineEventHandler(async () => {
  const schemas = getSettingsSchemas()

  const result = schemas.map((schema) => {
    const config = getSettings(schema.key)
    const maskedConfig = {}

    for (const field of schema.fields) {
      const value = config[field.key]
      if (field.type === 'secret' && value) {
        maskedConfig[field.key] = value.length > 4 ? '••••' + value.slice(-4) : '••••'
      } else {
        maskedConfig[field.key] = value ?? field.defaultValue ?? null
      }
    }

    return { ...schema, config: maskedConfig }
  })

  return { settings: result }
})
