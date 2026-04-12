/**
 * Nitro server plugin — registers payment gateway modules and loads their
 * configurations from the database at startup.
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

// Reference the imports so bundlers don't tree-shake them.
// The actual registration happens inside each module via registerGateway().
const _modules = [stripeModule, mollieModule]

export default defineNitroPlugin(async (nitroApp) => {
  console.log(`[plugin:gateways] ${_modules.length} gateway module(s) loaded`)
  try {
    await initializeGateways()
  } catch (err) {
    // Don't crash the server if gateway init fails (DB not ready, no configs yet).
    // Gateways are registered but unconfigured — Super Admin can configure them.
    console.warn('[plugin:gateways] Initialization warning:', err.message)
  }
})
