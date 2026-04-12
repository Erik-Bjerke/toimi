/**
 * Platform webhook endpoint for Stripe.
 * Reads raw body for signature verification, routes to platform webhook handler.
 */
import stripeModule from '~~/server/gateways/stripe/stripeModule.js'
import { handlePlatformWebhook } from '~~/server/gateways/stripe/webhooks.js'

export default defineEventHandler(async (event) => {
  const rawBody = await readRawBody(event)
  const signature = getHeader(event, 'stripe-signature')

  if (!rawBody || !signature) {
    throw createError({ statusCode: 400, message: 'Missing body or Stripe-Signature header' })
  }

  try {
    const parsed = await stripeModule.handleWebhook(rawBody, signature)
    const result = await handlePlatformWebhook(parsed)
    return { received: true, ...result }
  } catch (err) {
    console.error('[stripe:webhook] Verification failed:', err.message)
    throw createError({ statusCode: 400, message: 'Webhook signature verification failed' })
  }
})
