/**
 * Webhook endpoint for Mollie.
 *
 * Mollie POSTs application/x-www-form-urlencoded with just an `id` field.
 * No signature verification — Mollie relies on HTTPS + webhook URL secrecy.
 * The gateway module fetches the resource by ID to determine status.
 */
import { getGateway } from '~~/server/gateways/gatewayRegistry.js'
import { handlePlatformWebhook } from '~~/server/gateways/webhookHandlers.js'

export default defineEventHandler(async (event) => {
  const rawBody = await readRawBody(event)

  if (!rawBody) {
    throw createError({ statusCode: 400, message: 'Missing request body' })
  }

  try {
    const gateway = getGateway()
    const parsed = await gateway.handleWebhook(rawBody, '')
    const result = await handlePlatformWebhook(parsed)
    return { received: true, ...result }
  } catch (err) {
    console.error('[mollie:webhook] Processing failed:', err.message)
    throw createError({ statusCode: 400, message: 'Webhook processing failed' })
  }
})
