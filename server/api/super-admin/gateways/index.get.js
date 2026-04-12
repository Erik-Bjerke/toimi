/**
 * GET /api/super-admin/gateways
 *
 * Returns all registered payment gateways with their config schemas,
 * current config values (secrets masked) for both test and live modes,
 * and enabled/default/mode status.
 */
import { listGateways, getGatewayByName } from '~~/server/gateways/gatewayRegistry.js'
import { getConfigForMode, getGatewayMode } from '~~/server/gateways/configStore.js'

export default defineEventHandler(async (event) => {
  const gateways = listGateways()

  const result = gateways.map((gw) => {
    const gateway = getGatewayByName(gw.name)
    const mode = getGatewayMode(gw.name)

    // Mask secrets for both modes
    function maskConfig(config, modeGroup) {
      const masked = {}
      const fields = (gateway?.configSchema?.fields || []).filter((f) => f.group === modeGroup)
      for (const field of fields) {
        const value = config[field.key]
        if (field.type === 'secret' && value) {
          masked[field.key] = value.length > 4 ? '••••' + value.slice(-4) : '••••'
        } else {
          masked[field.key] = value ?? field.defaultValue ?? null
        }
      }
      return masked
    }

    return {
      ...gw,
      mode,
      testConfig: maskConfig(getConfigForMode(gw.name, 'test'), 'test'),
      liveConfig: maskConfig(getConfigForMode(gw.name, 'live'), 'live'),
    }
  })

  return { gateways: result }
})
