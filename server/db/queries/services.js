import { sql } from '../index.js'

// ─── Service CRUD ────────────────────────────────────────────────────────────

/**
 * Find all services for a company (excluding soft-deleted).
 * @param {string} companyId
 * @returns {Promise<Object[]>}
 */
export async function findServicesByCompany(companyId) {
  return sql`
    SELECT id, company_id, name, type, enabled, pricing, color,
           booking_flow_type, hour, end_hour, cut_off_time,
           fetch_times_enabled, fetch_times_duration, fetch_times_mandatory,
           fetch_times_format_24h, fetch_times_prevent_overrun,
           resources_limit, large_resources_limit, do_large_resources_limit,
           daily_resources_limit_enabled, minimum_bookings_at_once,
           workdays, display_order,
           late_return_grace_hours, late_return_fee_type, late_return_fee_amount,
           created_at, updated_at
    FROM app.services
    WHERE company_id = ${companyId} AND deleted = FALSE
    ORDER BY display_order ASC NULLS LAST, created_at ASC
  `
}

/**
 * Find a single service by ID (excluding soft-deleted).
 * @param {string} serviceId
 * @returns {Promise<Object|undefined>}
 */
export async function findServiceById(serviceId) {
  const [service] = await sql`
    SELECT id, company_id, name, type, enabled, pricing, color,
           booking_flow_type, hour, end_hour, cut_off_time,
           fetch_times_enabled, fetch_times_duration, fetch_times_mandatory,
           fetch_times_format_24h, fetch_times_prevent_overrun,
           resources_limit, large_resources_limit, do_large_resources_limit,
           daily_resources_limit_enabled, minimum_bookings_at_once,
           workdays, display_order,
           late_return_grace_hours, late_return_fee_type, late_return_fee_amount,
           deleted, created_at, updated_at
    FROM app.services
    WHERE id = ${serviceId} AND deleted = FALSE
    LIMIT 1
  `
  return service
}

/**
 * Create a new service.
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function createService(data) {
  const [service] = await sql`
    INSERT INTO app.services (
      company_id, name, type, enabled, pricing, color,
      booking_flow_type, hour, end_hour, cut_off_time,
      fetch_times_enabled, fetch_times_duration, fetch_times_mandatory,
      fetch_times_format_24h, fetch_times_prevent_overrun,
      resources_limit, large_resources_limit, do_large_resources_limit,
      daily_resources_limit_enabled, minimum_bookings_at_once,
      workdays, display_order,
      late_return_grace_hours, late_return_fee_type, late_return_fee_amount
    ) VALUES (
      ${data.company_id},
      ${data.name},
      ${data.type},
      ${data.enabled ?? false},
      ${data.pricing ?? 1000},
      ${data.color ?? '#8bc34a'},
      ${data.booking_flow_type ?? 'pickup_first'},
      ${data.hour ?? '08:00'},
      ${data.end_hour ?? '16:00'},
      ${data.cut_off_time ?? 12},
      ${data.fetch_times_enabled ?? false},
      ${data.fetch_times_duration ?? 60},
      ${data.fetch_times_mandatory ?? false},
      ${data.fetch_times_format_24h ?? false},
      ${data.fetch_times_prevent_overrun ?? false},
      ${data.resources_limit ?? 10},
      ${data.large_resources_limit ?? 0},
      ${data.do_large_resources_limit ?? false},
      ${data.daily_resources_limit_enabled ?? false},
      ${data.minimum_bookings_at_once ?? 1},
      ${data.workdays ?? [1, 2, 3, 4, 5]},
      ${data.display_order ?? null},
      ${data.late_return_grace_hours ?? 0},
      ${data.late_return_fee_type ?? null},
      ${data.late_return_fee_amount ?? 0}
    )
    RETURNING *
  `
  return service
}


/**
 * Update a service. Only updates provided fields.
 * @param {string} serviceId
 * @param {Object} data
 * @returns {Promise<Object|undefined>}
 */
export async function updateService(serviceId, data) {
  const fields = {}
  const allowed = [
    'name', 'type', 'enabled', 'pricing', 'color',
    'booking_flow_type', 'hour', 'end_hour', 'cut_off_time',
    'fetch_times_enabled', 'fetch_times_duration', 'fetch_times_mandatory',
    'fetch_times_format_24h', 'fetch_times_prevent_overrun',
    'resources_limit', 'large_resources_limit', 'do_large_resources_limit',
    'daily_resources_limit_enabled', 'minimum_bookings_at_once',
    'workdays', 'display_order',
    'late_return_grace_hours', 'late_return_fee_type', 'late_return_fee_amount',
  ]
  for (const key of allowed) {
    if (data[key] !== undefined) {
      fields[key] = data[key]
    }
  }
  if (Object.keys(fields).length === 0) return findServiceById(serviceId)

  const [updated] = await sql`
    UPDATE app.services
    SET ${sql(fields)}, updated_at = NOW()
    WHERE id = ${serviceId} AND deleted = FALSE
    RETURNING *
  `
  return updated
}

/**
 * Soft-delete a service.
 * @param {string} serviceId
 * @returns {Promise<Object|undefined>}
 */
export async function softDeleteService(serviceId) {
  const [deleted] = await sql`
    UPDATE app.services
    SET deleted = TRUE, updated_at = NOW()
    WHERE id = ${serviceId} AND deleted = FALSE
    RETURNING id
  `
  return deleted
}

/**
 * Update display order for multiple services.
 * @param {Array<{id: string, display_order: number}>} items
 * @returns {Promise<void>}
 */
export async function updateServiceOrder(items) {
  if (!items.length) return
  await sql.begin(async (tx) => {
    for (const item of items) {
      await tx`
        UPDATE app.services
        SET display_order = ${item.display_order}, updated_at = NOW()
        WHERE id = ${item.id} AND deleted = FALSE
      `
    }
  })
}

// ─── Daily Limits ────────────────────────────────────────────────────────────

/**
 * Get daily resource limits for a service.
 * @param {string} serviceId
 * @returns {Promise<Object[]>}
 */
export async function findDailyLimits(serviceId) {
  return sql`
    SELECT service_id, weekday, max_resources
    FROM app.service_daily_limits
    WHERE service_id = ${serviceId}
    ORDER BY weekday ASC
  `
}

/**
 * Upsert daily resource limits for a service.
 * @param {string} serviceId
 * @param {Array<{weekday: number, max_resources: number}>} limits
 * @returns {Promise<Object[]>}
 */
export async function upsertDailyLimits(serviceId, limits) {
  if (!limits.length) {
    await sql`DELETE FROM app.service_daily_limits WHERE service_id = ${serviceId}`
    return []
  }
  await sql.begin(async (tx) => {
    await tx`DELETE FROM app.service_daily_limits WHERE service_id = ${serviceId}`
    for (const limit of limits) {
      await tx`
        INSERT INTO app.service_daily_limits (service_id, weekday, max_resources)
        VALUES (${serviceId}, ${limit.weekday}, ${limit.max_resources})
      `
    }
  })
  return findDailyLimits(serviceId)
}

// ─── Disabled Days ───────────────────────────────────────────────────────────

/**
 * Get all disabled days for a service.
 * @param {string} serviceId
 * @returns {Promise<Object[]>}
 */
export async function findDisabledDays(serviceId) {
  return sql`
    SELECT id, service_id, disabled_date
    FROM app.service_disabled_days
    WHERE service_id = ${serviceId}
    ORDER BY disabled_date ASC
  `
}

/**
 * Add a disabled day for a service.
 * @param {string} serviceId
 * @param {string} date
 * @returns {Promise<Object>}
 */
export async function addDisabledDay(serviceId, date) {
  const [day] = await sql`
    INSERT INTO app.service_disabled_days (service_id, disabled_date)
    VALUES (${serviceId}, ${date})
    ON CONFLICT (service_id, disabled_date) DO NOTHING
    RETURNING *
  `
  return day
}

/**
 * Remove a disabled day for a service.
 * @param {string} serviceId
 * @param {string} date
 */
export async function removeDisabledDay(serviceId, date) {
  await sql`
    DELETE FROM app.service_disabled_days
    WHERE service_id = ${serviceId} AND disabled_date = ${date}
  `
}


// ─── Discounts ───────────────────────────────────────────────────────────────

/**
 * Get all discounts for a service.
 * @param {string} serviceId
 * @returns {Promise<Object[]>}
 */
export async function findDiscounts(serviceId) {
  return sql`
    SELECT id, service_id, discount_type, enabled, config
    FROM app.service_discounts
    WHERE service_id = ${serviceId}
    ORDER BY discount_type ASC
  `
}

/**
 * Upsert discounts for a service (replace all).
 * @param {string} serviceId
 * @param {Array<{discount_type: string, enabled: boolean, config: Object}>} discounts
 * @returns {Promise<Object[]>}
 */
export async function upsertDiscounts(serviceId, discounts) {
  if (!discounts.length) {
    await sql`DELETE FROM app.service_discounts WHERE service_id = ${serviceId}`
    return []
  }
  await sql.begin(async (tx) => {
    for (const d of discounts) {
      await tx`
        INSERT INTO app.service_discounts (service_id, discount_type, enabled, config)
        VALUES (${serviceId}, ${d.discount_type}, ${d.enabled ?? false}, ${JSON.stringify(d.config ?? {})})
        ON CONFLICT (service_id, discount_type) DO UPDATE SET
          enabled = EXCLUDED.enabled,
          config = EXCLUDED.config
      `
    }
  })
  return findDiscounts(serviceId)
}

// ─── Cancellations ───────────────────────────────────────────────────────────

/**
 * Get cancellation policy for a service.
 * @param {string} serviceId
 * @returns {Promise<Object|undefined>}
 */
export async function findCancellationPolicy(serviceId) {
  const [policy] = await sql`
    SELECT service_id, cancellation_enabled, cancellation_hours_before,
           auto_refund, auto_refund_hours,
           rescheduling_enabled, rescheduling_hours_before
    FROM app.service_cancellations
    WHERE service_id = ${serviceId}
    LIMIT 1
  `
  return policy
}

/**
 * Upsert cancellation policy for a service.
 * @param {string} serviceId
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function upsertCancellationPolicy(serviceId, data) {
  const [policy] = await sql`
    INSERT INTO app.service_cancellations (
      service_id, cancellation_enabled, cancellation_hours_before,
      auto_refund, auto_refund_hours,
      rescheduling_enabled, rescheduling_hours_before
    ) VALUES (
      ${serviceId},
      ${data.cancellation_enabled ?? true},
      ${data.cancellation_hours_before ?? 24},
      ${data.auto_refund ?? true},
      ${data.auto_refund_hours ?? 24},
      ${data.rescheduling_enabled ?? true},
      ${data.rescheduling_hours_before ?? 24}
    )
    ON CONFLICT (service_id) DO UPDATE SET
      cancellation_enabled = EXCLUDED.cancellation_enabled,
      cancellation_hours_before = EXCLUDED.cancellation_hours_before,
      auto_refund = EXCLUDED.auto_refund,
      auto_refund_hours = EXCLUDED.auto_refund_hours,
      rescheduling_enabled = EXCLUDED.rescheduling_enabled,
      rescheduling_hours_before = EXCLUDED.rescheduling_hours_before
    RETURNING *
  `
  return policy
}

// ─── Recurring Settings ──────────────────────────────────────────────────────

/**
 * Get recurring booking settings for a service.
 * @param {string} serviceId
 * @returns {Promise<Object|undefined>}
 */
export async function findRecurringSettings(serviceId) {
  const [settings] = await sql`
    SELECT service_id, enabled, override_price, pricing,
           weekly_enabled, end_of_month_enabled,
           monthly_by_day_enabled, monthly_by_weekday_enabled,
           allow_client_reschedule, allow_payment_timing_choice,
           default_payment_timing, allow_payment_interval_choice,
           default_payment_interval, allow_payment_date_choice,
           default_payment_day_of_week, default_payment_day_of_month,
           discounts
    FROM app.service_recurring_settings
    WHERE service_id = ${serviceId}
    LIMIT 1
  `
  return settings
}

/**
 * Upsert recurring booking settings for a service.
 * @param {string} serviceId
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function upsertRecurringSettings(serviceId, data) {
  const [settings] = await sql`
    INSERT INTO app.service_recurring_settings (
      service_id, enabled, override_price, pricing,
      weekly_enabled, end_of_month_enabled,
      monthly_by_day_enabled, monthly_by_weekday_enabled,
      allow_client_reschedule, allow_payment_timing_choice,
      default_payment_timing, allow_payment_interval_choice,
      default_payment_interval, allow_payment_date_choice,
      default_payment_day_of_week, default_payment_day_of_month,
      discounts
    ) VALUES (
      ${serviceId},
      ${data.enabled ?? false},
      ${data.override_price ?? false},
      ${data.pricing ?? 1000},
      ${data.weekly_enabled ?? true},
      ${data.end_of_month_enabled ?? false},
      ${data.monthly_by_day_enabled ?? true},
      ${data.monthly_by_weekday_enabled ?? true},
      ${data.allow_client_reschedule ?? false},
      ${data.allow_payment_timing_choice ?? false},
      ${data.default_payment_timing ?? 'advance'},
      ${data.allow_payment_interval_choice ?? false},
      ${data.default_payment_interval ?? 'monthly'},
      ${data.allow_payment_date_choice ?? false},
      ${data.default_payment_day_of_week ?? 5},
      ${data.default_payment_day_of_month ?? 1},
      ${JSON.stringify(data.discounts ?? {})}
    )
    ON CONFLICT (service_id) DO UPDATE SET
      enabled = EXCLUDED.enabled,
      override_price = EXCLUDED.override_price,
      pricing = EXCLUDED.pricing,
      weekly_enabled = EXCLUDED.weekly_enabled,
      end_of_month_enabled = EXCLUDED.end_of_month_enabled,
      monthly_by_day_enabled = EXCLUDED.monthly_by_day_enabled,
      monthly_by_weekday_enabled = EXCLUDED.monthly_by_weekday_enabled,
      allow_client_reschedule = EXCLUDED.allow_client_reschedule,
      allow_payment_timing_choice = EXCLUDED.allow_payment_timing_choice,
      default_payment_timing = EXCLUDED.default_payment_timing,
      allow_payment_interval_choice = EXCLUDED.allow_payment_interval_choice,
      default_payment_interval = EXCLUDED.default_payment_interval,
      allow_payment_date_choice = EXCLUDED.allow_payment_date_choice,
      default_payment_day_of_week = EXCLUDED.default_payment_day_of_week,
      default_payment_day_of_month = EXCLUDED.default_payment_day_of_month,
      discounts = EXCLUDED.discounts
    RETURNING *
  `
  return settings
}

// ─── Exclusions ──────────────────────────────────────────────────────────────

/**
 * Get all exclusions for a service.
 * @param {string} serviceId
 * @returns {Promise<Object[]>}
 */
export async function findExclusions(serviceId) {
  return sql`
    SELECT id, service_id, target_type, target_ids, exclude_from,
           time_type, date_type, specific_dates, days_of_week,
           start_time, end_time, enabled
    FROM app.service_exclusions
    WHERE service_id = ${serviceId}
    ORDER BY target_type ASC
  `
}

/**
 * Replace all exclusions for a service.
 * @param {string} serviceId
 * @param {Object[]} exclusions
 * @returns {Promise<Object[]>}
 */
export async function replaceExclusions(serviceId, exclusions) {
  await sql.begin(async (tx) => {
    await tx`DELETE FROM app.service_exclusions WHERE service_id = ${serviceId}`
    for (const e of exclusions) {
      await tx`
        INSERT INTO app.service_exclusions (
          service_id, target_type, target_ids, exclude_from,
          time_type, date_type, specific_dates, days_of_week,
          start_time, end_time, enabled
        ) VALUES (
          ${serviceId},
          ${e.target_type},
          ${e.target_ids},
          ${e.exclude_from ?? 'booking'},
          ${e.time_type ?? 'wholeDay'},
          ${e.date_type ?? 'allDays'},
          ${e.specific_dates ?? null},
          ${e.days_of_week ?? null},
          ${e.start_time ?? null},
          ${e.end_time ?? null},
          ${e.enabled ?? true}
        )
      `
    }
  })
  return findExclusions(serviceId)
}

// ─── Custom Prices ───────────────────────────────────────────────────────────

/**
 * Find a custom price for a specific service + target (client or resource).
 * Returns the first matching row or undefined.
 * @param {string} serviceId
 * @param {string} targetType — 'client' or 'resource'
 * @param {string} targetId
 * @returns {Promise<Object|undefined>}
 */
export async function findCustomPriceForTarget(serviceId, targetType, targetId) {
  const [row] = await sql`
    SELECT id, service_id, target_type, target_id, price, override_discounts
    FROM app.custom_prices
    WHERE service_id = ${serviceId}
      AND target_type = ${targetType}
      AND target_id = ${targetId}
    LIMIT 1
  `
  return row
}

/**
 * Get all custom prices for a service.
 * @param {string} serviceId
 * @returns {Promise<Object[]>}
 */
export async function findCustomPrices(serviceId) {
  return sql`
    SELECT id, service_id, target_type, target_id, price, override_discounts
    FROM app.custom_prices
    WHERE service_id = ${serviceId}
    ORDER BY target_type ASC, target_id ASC
  `
}

/**
 * Replace all custom prices for a service.
 * @param {string} serviceId
 * @param {Object[]} prices
 * @returns {Promise<Object[]>}
 */
export async function replaceCustomPrices(serviceId, prices) {
  await sql.begin(async (tx) => {
    await tx`DELETE FROM app.custom_prices WHERE service_id = ${serviceId}`
    for (const p of prices) {
      await tx`
        INSERT INTO app.custom_prices (service_id, target_type, target_id, price, override_discounts)
        VALUES (${serviceId}, ${p.target_type}, ${p.target_id}, ${p.price}, ${p.override_discounts ?? false})
      `
    }
  })
  return findCustomPrices(serviceId)
}
