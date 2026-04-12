/**
 * PUT /api/super-admin/gateways/:name
 *
 * Update a payment gateway's configuration for a specific mode (test/live),
 * toggle enabled/default status, or switch the active mode.
 *
 * When enabling a gateway, validates that the active mode's required fields
 * are properly filled — prevents enabling with incomplete credentials.
 */
import { getGatewayByName, initializeGateways } from '~~/server/gateways/gatewayRegistry.js'
import { saveConfig, validateConfig, validateCanEnable, getGatewayMode } from '~~/server/gateways/configStore.js'

export default defineEventHandler(async (event) => {
  const name = getRouterParam(event, 'name')
  const body = await readBody(event)

  const gateway = getGatewayByName(name)
  if (!gateway) {
    throw createError({ statusCode: 404, message: `Unknown gateway: ${name}` })
  }

  const { config, mode, enabled, isDefault, activeMode } = body

  // Save config for a specific mode
  if (config && mode) {
    const errors = validateConfig(config, gateway.configSchema, mode)
    if (errors.length) {
      throw createError({
        statusCode: 400,
        message: 'Invalid gateway configuration',
        data: { errors },
      })
    }
    await saveConfig(name, mode, config, { enabled, isDefault, activeMode })
  }

  // Enabling — validate that the active mode has required fields filled
  if (enabled === true) {
    const checkMode = activeMode || getGatewayMode(name) || 'test'
    const enableErrors = validateCanEnable(name, gateway.configSchema, checkMode)
    if (enableErrors.length) {
      throw createError({
        statusCode: 400,
        message: `Cannot enable ${name} — missing required ${checkMode} credentials`,
        data: { errors: enableErrors },
      })
    }
    await saveConfig(name, checkMode, {}, { enabled: true, isDefault, activeMode: checkMode })
  }

  // Just toggling mode or default without config changes
  if (!config && (activeMode || isDefault != null || enabled === false)) {
    const currentMode = getGatewayMode(name) || 'test'
    await saveConfig(name, activeMode || currentMode, {}, { enabled, isDefault, activeMode })
  }

  await initializeGateways()
  return { success: true, gateway: name }
})
