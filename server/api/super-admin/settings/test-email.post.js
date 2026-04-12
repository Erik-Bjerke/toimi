/**
 * POST /api/super-admin/settings/test-email
 *
 * Send a test email using the current SMTP settings.
 * Used by the Super Admin to verify email configuration works.
 */
import { getSettings } from '~~/server/services/instanceSettingsService.js'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { to } = body

  if (!to) {
    throw createError({ statusCode: 400, message: 'Recipient email address is required' })
  }

  const emailConfig = getSettings('email')
  if (!emailConfig.host) {
    throw createError({ statusCode: 400, message: 'Email settings are not configured yet' })
  }

  try {
    const { default: nodemailer } = await import('nodemailer')
    const transporter = nodemailer.createTransport({
      host: emailConfig.host,
      port: Number(emailConfig.port) || 587,
      secure: emailConfig.secure || false,
      auth: emailConfig.username
        ? { user: emailConfig.username, pass: emailConfig.password || '' }
        : undefined,
    })

    await transporter.sendMail({
      from: emailConfig.fromName
        ? `"${emailConfig.fromName}" <${emailConfig.fromAddress}>`
        : emailConfig.fromAddress,
      to,
      replyTo: emailConfig.replyTo || undefined,
      subject: 'Toimi — Test Email',
      text: 'This is a test email from Toimi. If you received this, your email settings are working correctly.',
      html: '<p>This is a test email from <strong>Toimi</strong>.</p><p>If you received this, your email settings are working correctly.</p>',
    })

    return { success: true, message: `Test email sent to ${to}` }
  } catch (err) {
    throw createError({
      statusCode: 500,
      message: `Failed to send test email: ${err.message}`,
    })
  }
})
