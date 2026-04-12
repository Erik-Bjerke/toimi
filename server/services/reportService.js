import { sql } from '../db/index.js'

/**
 * @typedef {Object} ReportParams
 * @property {'booking_volumes' | 'revenue' | 'service_utilization'} reportType
 * @property {string} startDate - ISO date string (YYYY-MM-DD)
 * @property {string} endDate - ISO date string (YYYY-MM-DD)
 * @property {string} [serviceId] - optional service filter
 * @property {string} [staffId] - optional staff filter
 */

/**
 * Generate a report based on type and parameters.
 * @param {string} companyId
 * @param {ReportParams} params
 * @returns {Promise<Object>}
 */
export async function generateReport(companyId, params) {
  const { reportType, startDate, endDate, serviceId, staffId } = params

  switch (reportType) {
    case 'booking_volumes':
      return generateBookingVolumes(companyId, startDate, endDate, serviceId, staffId)
    case 'revenue':
      return generateRevenue(companyId, startDate, endDate, serviceId)
    case 'service_utilization':
      return generateServiceUtilization(companyId, startDate, endDate, serviceId, staffId)
    default:
      throw new Error(`Unknown report type: ${reportType}`)
  }
}

/**
 * Booking volumes — count of sessions grouped by date and status.
 * @param {string} companyId
 * @param {string} startDate
 * @param {string} endDate
 * @param {string} [serviceId]
 * @param {string} [staffId]
 * @returns {Promise<Object>}
 */
async function generateBookingVolumes(companyId, startDate, endDate, serviceId, staffId) {
  const conditions = [
    sql`ss.company_id = ${companyId}`,
    sql`to_timestamp(ss.timestamp / 1000)::date >= ${startDate}::date`,
    sql`to_timestamp(ss.timestamp / 1000)::date <= ${endDate}::date`,
  ]
  if (serviceId) conditions.push(sql`ss.service_id = ${serviceId}`)
  if (staffId) conditions.push(sql`ss.assigned_staff = ${staffId}`)

  const where = conditions.reduce((a, c, i) => (i === 0 ? c : sql`${a} AND ${c}`))

  const rows = await sql`
    SELECT
      to_char(to_timestamp(ss.timestamp / 1000), 'YYYY-MM-DD') AS date,
      ss.status,
      COUNT(*)::int AS count
    FROM app.service_sessions ss
    WHERE ${where}
    GROUP BY date, ss.status
    ORDER BY date ASC, ss.status ASC
  `

  const totalRow = await sql`
    SELECT
      COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE ss.status = 'completed')::int AS completed,
      COUNT(*) FILTER (WHERE ss.status = 'cancelled')::int AS cancelled,
      COUNT(*) FILTER (WHERE ss.status = 'scheduled')::int AS scheduled
    FROM app.service_sessions ss
    WHERE ${where}
  `

  return {
    reportType: 'booking_volumes',
    startDate,
    endDate,
    rows,
    summary: totalRow[0] || { total: 0, completed: 0, cancelled: 0, scheduled: 0 },
  }
}


/**
 * Revenue — aggregated revenue from invoices and sessions.
 * @param {string} companyId
 * @param {string} startDate
 * @param {string} endDate
 * @param {string} [serviceId]
 * @returns {Promise<Object>}
 */
async function generateRevenue(companyId, startDate, endDate, serviceId) {
  // Revenue from service sessions (price in cents)
  const sessionConditions = [
    sql`ss.company_id = ${companyId}`,
    sql`to_timestamp(ss.timestamp / 1000)::date >= ${startDate}::date`,
    sql`to_timestamp(ss.timestamp / 1000)::date <= ${endDate}::date`,
    sql`ss.status IN ('completed', 'paid')`,
  ]
  if (serviceId) sessionConditions.push(sql`ss.service_id = ${serviceId}`)

  const sessionWhere = sessionConditions.reduce((a, c, i) => (i === 0 ? c : sql`${a} AND ${c}`))

  const sessionRows = await sql`
    SELECT
      to_char(to_timestamp(ss.timestamp / 1000), 'YYYY-MM-DD') AS date,
      ss.service_name,
      SUM(ss.price)::bigint AS total_cents,
      COUNT(*)::int AS session_count
    FROM app.service_sessions ss
    WHERE ${sessionWhere}
    GROUP BY date, ss.service_name
    ORDER BY date ASC
  `

  const sessionSummary = await sql`
    SELECT
      COALESCE(SUM(ss.price), 0)::bigint AS total_cents,
      COUNT(*)::int AS session_count
    FROM app.service_sessions ss
    WHERE ${sessionWhere}
  `

  // Revenue from invoices
  const invoiceRows = await sql`
    SELECT
      to_char(i.created_at, 'YYYY-MM-DD') AS date,
      i.status,
      SUM(i.total)::bigint AS total_cents,
      COUNT(*)::int AS invoice_count
    FROM app.invoices i
    WHERE i.company_id = ${companyId}
      AND i.created_at::date >= ${startDate}::date
      AND i.created_at::date <= ${endDate}::date
    GROUP BY date, i.status
    ORDER BY date ASC
  `

  const invoiceSummary = await sql`
    SELECT
      COALESCE(SUM(i.total), 0)::bigint AS total_cents,
      COUNT(*)::int AS invoice_count
    FROM app.invoices i
    WHERE i.company_id = ${companyId}
      AND i.created_at::date >= ${startDate}::date
      AND i.created_at::date <= ${endDate}::date
  `

  return {
    reportType: 'revenue',
    startDate,
    endDate,
    sessions: {
      rows: sessionRows,
      summary: sessionSummary[0] || { total_cents: 0, session_count: 0 },
    },
    invoices: {
      rows: invoiceRows,
      summary: invoiceSummary[0] || { total_cents: 0, invoice_count: 0 },
    },
  }
}

/**
 * Service utilization — sessions per service with capacity usage.
 * @param {string} companyId
 * @param {string} startDate
 * @param {string} endDate
 * @param {string} [serviceId]
 * @param {string} [staffId]
 * @returns {Promise<Object>}
 */
async function generateServiceUtilization(companyId, startDate, endDate, serviceId, staffId) {
  const conditions = [
    sql`ss.company_id = ${companyId}`,
    sql`to_timestamp(ss.timestamp / 1000)::date >= ${startDate}::date`,
    sql`to_timestamp(ss.timestamp / 1000)::date <= ${endDate}::date`,
  ]
  if (serviceId) conditions.push(sql`ss.service_id = ${serviceId}`)
  if (staffId) conditions.push(sql`ss.assigned_staff = ${staffId}`)

  const where = conditions.reduce((a, c, i) => (i === 0 ? c : sql`${a} AND ${c}`))

  const rows = await sql`
    SELECT
      s.id AS service_id,
      s.name AS service_name,
      COUNT(ss.id)::int AS total_sessions,
      COUNT(ss.id) FILTER (WHERE ss.status = 'completed')::int AS completed,
      COUNT(ss.id) FILTER (WHERE ss.status = 'cancelled')::int AS cancelled,
      COUNT(ss.id) FILTER (WHERE ss.status = 'scheduled')::int AS scheduled,
      COUNT(DISTINCT to_char(to_timestamp(ss.timestamp / 1000), 'YYYY-MM-DD'))::int AS active_days,
      ROUND(
        COUNT(ss.id)::numeric /
        NULLIF(COUNT(DISTINCT to_char(to_timestamp(ss.timestamp / 1000), 'YYYY-MM-DD')), 0),
        2
      ) AS avg_sessions_per_day
    FROM app.services s
    LEFT JOIN app.service_sessions ss ON ss.service_id = s.id AND ${where}
    WHERE s.company_id = ${companyId}
      AND s.deleted = FALSE
    GROUP BY s.id, s.name
    ORDER BY total_sessions DESC
  `

  return {
    reportType: 'service_utilization',
    startDate,
    endDate,
    rows,
  }
}
