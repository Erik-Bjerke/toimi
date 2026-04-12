/**
 * Nitro server plugin — registers payment gateway modules, loads their
 * configurations, and loads instance settings from the database at startup.
 *
 * Each gateway module self-registers via registerGateway() when imported.
 * After all modules are registered, initializeGateways() loads their
 * configs from app.gateway_configs.
 *
 * To add a new gateway, import it and reference its default export below.
 */
import stripeModule from '~~/server/gateways/stripe/stripeModule.js'
import mollieModule from '~~/server/gateways/mollie/mollieModule.js'
import { initializeGateways } from '~~/server/gateways/gatewayRegistry.js'
import { loadSettings } from '~~/server/services/instanceSettingsService.js'

// Reference the imports so bundlers don't tree-shake them.
// The actual registration happens inside each module via registerGateway().
const _modules = [stripeModule, mollieModule]

export default defineNitroPlugin(async (nitroApp) => {
  console.log(`[plugin:startup] ${_modules.length} gateway module(s) loaded`)

  try {
    await initializeGateways()
  } catch (err) {
    console.warn('[plugin:startup] Gateway init warning:', err.message)
  }

  try {
    await loadSettings()
    console.log('[plugin:startup] Instance settings loaded')
  } catch (err) {
    console.warn('[plugin:startup] Settings load warning:', err.message)
  }
})
