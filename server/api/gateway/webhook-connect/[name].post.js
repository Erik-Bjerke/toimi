/**
 * Generic connected-account webhook endpoint for any payment gateway.
 *
 * URL: POST /api/gateway/webhook-connect/:name
 *
 * Some providers (e.g., Stripe Connect) use a separate webhook endpoint for
 * connected account events. Configure this URL in the provider's dashboard.
 * Providers that don't distinguish (e.g., Mollie) can use the same URL as
 * the platform webhook — their handleConnectWebhook delegates to handleWebhook.
 */
import { getGatewayByName } from '~~/server/gateways/gatewayRegistry.js'
import { handleConnectWebhook } from '~~/server/gateways/webhookHandlers.js'

export default defineEventHandler(async (event) => {
  const name = getRouterParam(event, 'name')

  const gateway = getGatewayByName(name)
  if (!gateway) {
    throw createError({ statusCode: 404, message: `Unknown gateway: ${name}` })
  }

  const rawBody = await readRawBody(event)
  if (!rawBody) {
    throw createError({ statusCode: 400, message: 'Missing request body' })
  }

  const signature = gateway.webhookSignatureHeader
    ? getHeader(event, gateway.webhookSignatureHeader) || ''
    : ''

  try {
    const parsed = await gateway.handleConnectWebhook(rawBody, signature)
    const result = handleConnectWebhook(parsed)
    return { received: true, ...result }
  } catch (err) {
    console.error(`[gateway:webhook-connect:${name}] Failed:`, err.message)
    throw createError({ statusCode: 400, message: 'Webhook processing failed' })
  }
})
