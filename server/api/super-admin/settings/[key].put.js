/**
 * PUT /api/super-admin/settings/:key
 *
 * Update instance settings for a specific group (e.g., email).
 * Validates against the schema before saving.
 */
import { getSettingsSchema, saveSettings, validateSettings } from '~~/server/services/instanceSettingsService.js'

export default defineEventHandler(async (event) => {
  const key = getRouterParam(event, 'key')
  const body = await readBody(event)

  const schema = getSettingsSchema(key)
  if (!schema) {
    throw createError({ statusCode: 404, message: `Unknown settings group: ${key}` })
  }

  const { config } = body
  if (!config) {
    throw createError({ statusCode: 400, message: 'Missing config' })
  }

  const errors = validateSettings(config, schema)
  if (errors.length) {
    throw createError({
      statusCode: 400,
      message: 'Invalid settings',
      data: { errors },
    })
  }

  await saveSettings(key, config)
  return { success: true, key }
})
