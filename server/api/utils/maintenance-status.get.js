import { sql } from '~~/server/db/index.js'

/**
 * Public endpoint — no auth required.
 * Returns the current maintenance mode status from instance_config.feature_toggles.
 *
 * @returns {{ maintenance: boolean, message?: string }}
 */
export default defineEventHandler(async () => {
  try {
    const [row] = await sql`
      SELECT feature_toggles FROM app.instance_config LIMIT 1
    `

    const toggles = row?.feature_toggles || {}

    return {
      maintenance: !!toggles.maintenance_mode,
      message: toggles.maintenance_message || null,
    }
  } catch {
    // If the table doesn't exist or DB is unreachable, assume not in maintenance
    return { maintenance: false, message: null }
  }
})
