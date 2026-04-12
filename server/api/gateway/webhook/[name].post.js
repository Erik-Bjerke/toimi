/**
 * Generic platform webhook endpoint for any payment gateway.
 *
 * URL: POST /api/gateway/webhook/:name
 *
 * The :name param identifies which gateway module handles the webhook
 * (e.g., /api/gateway/webhook/stripe, /api/gateway/webhook/mollie).
 * Configure this URL in the provider's dashboard as the webhook endpoint.
 *
 * The gateway module's handleWebhook() verifies the signature (if applicable),
 * normalizes the event into a generic shape, and the shared webhook handlers
 * process it. The signature header name is declared by each gateway module
 * via webhookSignatureHeader — no provider-specific code here.
 */
import { getGatewayByName } from '~~/server/gateways/gatewayRegistry.js'
import { handlePlatformWebhook } from '~~/server/gateways/webhookHandlers.js'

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
    const parsed = await gateway.handleWebhook(rawBody, signature)
    const result = await handlePlatformWebhook(parsed)
    return { received: true, ...result }
  } catch (err) {
    console.error(`[gateway:webhook:${name}] Failed:`, err.message)
    throw createError({ statusCode: 400, message: 'Webhook processing failed' })
  }
})
