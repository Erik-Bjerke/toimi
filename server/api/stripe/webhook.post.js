/**
 * Platform webhook endpoint for Stripe.
 * Reads raw body for signature verification, routes to platform webhook handler.
 *
 * Note: This endpoint lives under /api/stripe/ because the webhook URL is
 * configured in the Stripe dashboard. The handler itself uses the gateway
 * registry so the business logic stays provider-agnostic.
 */
import { getGateway } from '~~/server/gateways/gatewayRegistry.js'
import { handlePlatformWebhook } from '~~/server/gateways/webhookHandlers.js'

export default defineEventHandler(async (event) => {
  const rawBody = await readRawBody(event)
  const signature = getHeader(event, 'stripe-signature')

  if (!rawBody || !signature) {
    throw createError({ statusCode: 400, message: 'Missing body or signature header' })
  }

  try {
    const gateway = getGateway()
    const parsed = await gateway.handleWebhook(rawBody, signature)
    const result = await handlePlatformWebhook(parsed)
    return { received: true, ...result }
  } catch (err) {
    console.error('[webhook] Verification failed:', err.message)
    throw createError({ statusCode: 400, message: 'Webhook signature verification failed' })
  }
})
