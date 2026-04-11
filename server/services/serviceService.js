import * as serviceQueries from '../db/queries/services.js'

// ─── Service CRUD ────────────────────────────────────────────────────────────

/**
 * List all services for a company with related data.
 * @param {string} companyId
 * @returns {Promise<Object[]>}
 */
export async function listServices(companyId) {
  return serviceQueries.findServicesByCompany(companyId)
}

/**
 * Get a single service with all related sub-resources.
 * @param {string} serviceId
 * @returns {Promise<Object>}
 */
export async function getService(serviceId) {
  const service = await serviceQueries.findServiceById(serviceId)
  if (!service) {
    throw createError({ statusCode: 404, message: 'Service not found' })
  }

  const [dailyLimits, disabledDays, discounts, cancellation, recurringSettings, exclusions, customPrices] =
    await Promise.all([
      serviceQueries.findDailyLimits(serviceId),
      serviceQueries.findDisabledDays(serviceId),
      serviceQueries.findDiscounts(serviceId),
      serviceQueries.findCancellationPolicy(serviceId),
      serviceQueries.findRecurringSettings(serviceId),
      serviceQueries.findExclusions(serviceId),
      serviceQueries.findCustomPrices(serviceId),
    ])

  return {
    ...service,
    dailyLimits,
    disabledDays,
    discounts,
    cancellation: cancellation || null,
    recurringSettings: recurringSettings || null,
    exclusions,
    customPrices,
  }
}

/**
 * Create a new service.
 * @param {Object} data — validated payload
 * @returns {Promise<Object>}
 */
export async function createService(data) {
  const serviceData = {
    company_id: data.companyId,
    name: data.name,
    type: data.type,
    enabled: data.enabled,
    pricing: data.pricing,
    color: data.color,
    booking_flow_type: data.bookingFlowType,
    hour: data.hour,
    end_hour: data.endHour,
    cut_off_time: data.cutOffTime,
    fetch_times_enabled: data.fetchTimesEnabled,
    fetch_times_duration: data.fetchTimesDuration,
    fetch_times_mandatory: data.fetchTimesMandatory,
    fetch_times_format_24h: data.fetchTimesFormat24h,
    fetch_times_prevent_overrun: data.fetchTimesPreventOverrun,
    resources_limit: data.resourcesLimit,
    large_resources_limit: data.largeResourcesLimit,
    do_large_resources_limit: data.doLargeResourcesLimit,
    daily_resources_limit_enabled: data.dailyResourcesLimitEnabled,
    minimum_bookings_at_once: data.minimumBookingsAtOnce,
    workdays: data.workdays,
    display_order: data.displayOrder,
    late_return_grace_hours: data.lateReturnGraceHours,
    late_return_fee_type: data.lateReturnFeeType,
    late_return_fee_amount: data.lateReturnFeeAmount,
  }

  // Strip undefined values so DB defaults apply
  for (const key of Object.keys(serviceData)) {
    if (serviceData[key] === undefined) delete serviceData[key]
  }

  return serviceQueries.createService(serviceData)
}


/**
 * Update a service.
 * @param {string} serviceId
 * @param {Object} data — validated payload
 * @returns {Promise<Object>}
 */
export async function updateService(serviceId, data) {
  const existing = await serviceQueries.findServiceById(serviceId)
  if (!existing) {
    throw createError({ statusCode: 404, message: 'Service not found' })
  }

  const serviceData = {}
  const fieldMap = {
    name: 'name',
    type: 'type',
    enabled: 'enabled',
    pricing: 'pricing',
    color: 'color',
    bookingFlowType: 'booking_flow_type',
    hour: 'hour',
    endHour: 'end_hour',
    cutOffTime: 'cut_off_time',
    fetchTimesEnabled: 'fetch_times_enabled',
    fetchTimesDuration: 'fetch_times_duration',
    fetchTimesMandatory: 'fetch_times_mandatory',
    fetchTimesFormat24h: 'fetch_times_format_24h',
    fetchTimesPreventOverrun: 'fetch_times_prevent_overrun',
    resourcesLimit: 'resources_limit',
    largeResourcesLimit: 'large_resources_limit',
    doLargeResourcesLimit: 'do_large_resources_limit',
    dailyResourcesLimitEnabled: 'daily_resources_limit_enabled',
    minimumBookingsAtOnce: 'minimum_bookings_at_once',
    workdays: 'workdays',
    displayOrder: 'display_order',
    lateReturnGraceHours: 'late_return_grace_hours',
    lateReturnFeeType: 'late_return_fee_type',
    lateReturnFeeAmount: 'late_return_fee_amount',
  }

  for (const [camel, snake] of Object.entries(fieldMap)) {
    if (data[camel] !== undefined) {
      serviceData[snake] = data[camel]
    }
  }

  // Handle sub-resources if provided
  const promises = []

  if (data.cancellation) {
    promises.push(serviceQueries.upsertCancellationPolicy(serviceId, data.cancellation))
  }
  if (data.dailyLimits) {
    promises.push(serviceQueries.upsertDailyLimits(serviceId, data.dailyLimits))
  }
  if (data.recurringSettings) {
    promises.push(serviceQueries.upsertRecurringSettings(serviceId, data.recurringSettings))
  }

  const [updated] = await Promise.all([
    serviceQueries.updateService(serviceId, serviceData),
    ...promises,
  ])

  return updated
}

/**
 * Soft-delete a service.
 * @param {string} serviceId
 * @returns {Promise<void>}
 */
export async function deleteService(serviceId) {
  const deleted = await serviceQueries.softDeleteService(serviceId)
  if (!deleted) {
    throw createError({ statusCode: 404, message: 'Service not found' })
  }
}

// ─── Sub-resource Management ─────────────────────────────────────────────────

/**
 * Update discounts for a service.
 * @param {string} serviceId
 * @param {Object[]} discounts
 * @returns {Promise<Object[]>}
 */
export async function updateDiscounts(serviceId, discounts) {
  const service = await serviceQueries.findServiceById(serviceId)
  if (!service) {
    throw createError({ statusCode: 404, message: 'Service not found' })
  }
  return serviceQueries.upsertDiscounts(serviceId, discounts)
}

/**
 * Update exclusions for a service.
 * @param {string} serviceId
 * @param {Object[]} exclusions
 * @returns {Promise<Object[]>}
 */
export async function updateExclusions(serviceId, exclusions) {
  const service = await serviceQueries.findServiceById(serviceId)
  if (!service) {
    throw createError({ statusCode: 404, message: 'Service not found' })
  }
  return serviceQueries.replaceExclusions(serviceId, exclusions)
}

/**
 * Update custom prices for a service.
 * @param {string} serviceId
 * @param {Object[]} prices
 * @returns {Promise<Object[]>}
 */
export async function updateCustomPrices(serviceId, prices) {
  const service = await serviceQueries.findServiceById(serviceId)
  if (!service) {
    throw createError({ statusCode: 404, message: 'Service not found' })
  }
  return serviceQueries.replaceCustomPrices(serviceId, prices)
}

/**
 * Update display order for multiple services.
 * @param {string} companyId
 * @param {Array<{id: string, displayOrder: number}>} items
 * @returns {Promise<void>}
 */
export async function reorderServices(companyId, items) {
  const mapped = items.map((item) => ({
    id: item.id,
    display_order: item.displayOrder,
  }))
  await serviceQueries.updateServiceOrder(mapped)
}
