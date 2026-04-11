import * as sessionQueries from '../db/queries/serviceSessions.js'
import * as serviceQueries from '../db/queries/services.js'
import { isValidTransition } from '../utils/bookingFlows.js'
import { calculateSessionLateReturnFee } from '../services/pricingService.js'

// ─── Drop-off Receipt ────────────────────────────────────────────────────────

/**
 * Generate a drop-off receipt object for a session.
 * @param {Object} session - the session row
 * @param {Object[]} resources - array of { id, name } from session_resources join
 * @param {Object} [service] - the service row (for end_hour)
 * @returns {{ referenceNumber: string, sessionId: string, serviceName: string, resourceNames: string[], dropoffTimestamp: string, estimatedCollectionTime: string|null }}
 */
export function generateDropoffReceipt(session, resources, service) {
  const referenceNumber = session.id.replace(/-/g, '').slice(0, 8).toUpperCase()
  const dropoffTimestamp = new Date().toISOString()

  let estimatedCollectionTime = null
  if (service?.end_hour) {
    const [h, m] = service.end_hour.split(':').map(Number)
    const sessionDate = new Date(typeof session.timestamp === 'number' ? session.timestamp : Date.now())
    sessionDate.setHours(h, m, 0, 0)
    estimatedCollectionTime = sessionDate.toISOString()
  }

  return {
    referenceNumber,
    sessionId: session.id,
    serviceName: session.service_name,
    resourceNames: resources.map((r) => r.name),
    dropoffTimestamp,
    estimatedCollectionTime,
  }
}

// ─── Session Retrieval ───────────────────────────────────────────────────────

/**
 * Reconstruct a drop-off receipt from session notes.
 * Returns null if no receipt note exists.
 * @param {Object[]} notes - session notes array
 * @returns {Object|null}
 */
export function getReceiptFromNotes(notes) {
  const receiptNote = notes.find((n) => n.note && n.note.startsWith('[RECEIPT] '))
  if (!receiptNote) return null
  try {
    return JSON.parse(receiptNote.note.slice('[RECEIPT] '.length))
  } catch {
    return null
  }
}

// ─── Late Return Fee ─────────────────────────────────────────────────────────

/**
 * Calculate the late return fee for a bidirectional session.
 * @param {Object} session - the session row (must have end_time)
 * @param {Object} service - the service row (must have late_return_fee_type, late_return_fee_amount, late_return_grace_hours)
 * @returns {{ feeAmount: number, feeType: string, hoursOverdue: number, graceHours: number, calculatedAt: string }}
 */
export function calculateLateFee(session, service) {
  const now = new Date()
  const endTime = new Date(typeof session.end_time === 'number' ? session.end_time : session.end_time)
  const hoursOverdue = Math.max(0, (now - endTime) / (1000 * 60 * 60))

  const feeType = service.late_return_fee_type || 'flat'
  const feeAmount = calculateSessionLateReturnFee({
    feeType,
    feeAmount: service.late_return_fee_amount || 0,
    graceHours: service.late_return_grace_hours || 0,
    hoursOverdue,
  })

  return {
    feeAmount,
    feeType,
    hoursOverdue: Math.round(hoursOverdue * 100) / 100,
    graceHours: service.late_return_grace_hours || 0,
    calculatedAt: now.toISOString(),
  }
}

/**
 * Reconstruct late fee info from session notes.
 * Returns null if no late fee note exists.
 * @param {Object[]} notes - session notes array
 * @returns {Object|null}
 */
export function getLateFeeFromNotes(notes) {
  const feeNote = notes.find((n) => n.note && n.note.startsWith('[LATE_FEE] '))
  if (!feeNote) return null
  try {
    return JSON.parse(feeNote.note.slice('[LATE_FEE] '.length))
  } catch {
    return null
  }
}

// ─── Session Retrieval ───────────────────────────────────────────────────────

/**
 * Get a session with resources, notes, and tags.
 * @param {string} sessionId
 * @returns {Promise<Object>}
 */
export async function getSession(sessionId) {
  const session = await sessionQueries.findSessionById(sessionId)
  if (!session) {
    throw createError({ statusCode: 404, message: 'Session not found' })
  }

  const [resources, notes, tags] = await Promise.all([
    getSessionResources(sessionId),
    sessionQueries.findSessionNotes(sessionId),
    sessionQueries.findSessionTags(sessionId),
  ])

  return { ...session, resources, notes, tags }
}

/**
 * Get resources linked to a session via session_resources join.
 * @param {string} sessionId
 * @returns {Promise<Object[]>}
 */
async function getSessionResources(sessionId) {
  return sessionQueries.findResourcesBySession(sessionId)
}

/**
 * List sessions for a company (calendar data).
 * @param {string} companyId
 * @param {Object} filters
 * @returns {Promise<Object[]>}
 */
export async function listSessions(companyId, filters) {
  return sessionQueries.findSessionsByCompany(companyId, filters)
}

// ─── Status Transitions ─────────────────────────────────────────────────────

/**
 * Transition a session to a new status.
 * @param {string} sessionId
 * @param {string} newStatus
 * @param {string} triggeredBy - user ID
 * @param {string} [notes]
 * @returns {Promise<Object>}
 */
export async function transitionStatus(sessionId, newStatus, triggeredBy, notes) {
  const session = await sessionQueries.findSessionById(sessionId)
  if (!session) {
    throw createError({ statusCode: 404, message: 'Session not found' })
  }

  if (!isValidTransition(session.booking_flow_type, session.status, newStatus)) {
    throw createError({
      statusCode: 400,
      message: `Invalid transition from '${session.status}' to '${newStatus}' for flow '${session.booking_flow_type}'`,
    })
  }

  // Update status
  const updated = await sessionQueries.updateSessionStatus(sessionId, newStatus)

  // Generate drop-off receipt for drop_off_first services transitioning to dropped_off
  let receipt = null
  if (newStatus === 'dropped_off' && session.booking_flow_type === 'drop_off_first') {
    const resources = await sessionQueries.findResourcesBySession(sessionId)
    const service = await serviceQueries.findServiceById(session.service_id)
    receipt = generateDropoffReceipt(session, resources, service)

    // Store receipt as a session note with [RECEIPT] prefix
    await sessionQueries.addSessionNote({
      session_id: sessionId,
      resource_id: null,
      timestamp: Date.now(),
      note: `[RECEIPT] ${JSON.stringify(receipt)}`,
    })
  }

  // Calculate late return fee for bidirectional services transitioning to overdue
  let lateFeeInfo = null
  if (newStatus === 'overdue' && session.booking_flow_type === 'bidirectional') {
    const service = await serviceQueries.findServiceById(session.service_id)
    if (service && service.late_return_fee_type && service.late_return_fee_amount > 0) {
      lateFeeInfo = calculateLateFee(session, service)

      if (lateFeeInfo.feeAmount > 0) {
        // Store late fee as a session note with [LATE_FEE] prefix
        await sessionQueries.addSessionNote({
          session_id: sessionId,
          resource_id: null,
          timestamp: Date.now(),
          note: `[LATE_FEE] ${JSON.stringify(lateFeeInfo)}`,
        })

        // Add late fee to the session's fee field
        const currentFee = updated.fee || 0
        await sessionQueries.updateSession(sessionId, {
          fee: currentFee + lateFeeInfo.feeAmount,
        })
        updated.fee = currentFee + lateFeeInfo.feeAmount
      }
    }
  }

  // Log transition
  const transitionNotes = receipt
    ? (notes ? `${notes} | Receipt: ${receipt.referenceNumber}` : `Receipt: ${receipt.referenceNumber}`)
    : lateFeeInfo && lateFeeInfo.feeAmount > 0
      ? (notes ? `${notes} | Late fee: ${lateFeeInfo.feeAmount}` : `Late fee: ${lateFeeInfo.feeAmount}`)
      : notes

  await sessionQueries.insertStatusTransition({
    session_id: sessionId,
    from_status: session.status,
    to_status: newStatus,
    triggered_by: triggeredBy,
    notes: transitionNotes,
  })

  if (receipt) {
    updated.receipt = receipt
  }

  if (lateFeeInfo) {
    updated.lateFee = lateFeeInfo
  }

  return updated
}

// ─── Cancellation ────────────────────────────────────────────────────────────

/**
 * Cancel a session with refund policy check.
 * @param {string} sessionId
 * @param {string} cancelledBy - user ID
 * @param {boolean} isAdmin
 * @param {string} [reason]
 * @returns {Promise<Object>}
 */
export async function cancelSession(sessionId, cancelledBy, isAdmin, reason) {
  const session = await sessionQueries.findSessionById(sessionId)
  if (!session) {
    throw createError({ statusCode: 404, message: 'Session not found' })
  }
  if (session.status === 'cancelled') {
    throw createError({ statusCode: 400, message: 'Session is already cancelled' })
  }
  if (session.status === 'completed') {
    throw createError({ statusCode: 400, message: 'Cannot cancel a completed session' })
  }

  // Check cancellation policy
  const cancellation = await serviceQueries.findCancellationPolicy(session.service_id)
  if (cancellation && !isAdmin) {
    if (!cancellation.cancellation_enabled) {
      throw createError({ statusCode: 400, message: 'Cancellation is not allowed for this service' })
    }
    const sessionDate = new Date(session.timestamp)
    const hoursBefore = (sessionDate - new Date()) / (1000 * 60 * 60)
    if (hoursBefore < cancellation.cancellation_hours_before) {
      throw createError({
        statusCode: 400,
        message: `Cancellation must be at least ${cancellation.cancellation_hours_before} hours before the session`,
      })
    }
  }

  const updated = await sessionQueries.updateSession(sessionId, {
    status: 'cancelled',
    cancelled_by: cancelledBy,
    cancelled_by_admin: isAdmin,
    cancelled_at: new Date().toISOString(),
  })

  // Log transition
  await sessionQueries.insertStatusTransition({
    session_id: sessionId,
    from_status: session.status,
    to_status: 'cancelled',
    triggered_by: cancelledBy,
    notes: reason,
  })

  return updated
}


// ─── Reschedule ──────────────────────────────────────────────────────────────

/**
 * Reschedule a session to a new date/time.
 * @param {string} sessionId
 * @param {number} newDate - epoch ms
 * @param {string} [newStartTime]
 * @param {string} [newEndTime]
 * @param {string} rescheduledBy - user ID
 * @returns {Promise<Object>}
 */
export async function rescheduleSession(sessionId, newDate, newStartTime, newEndTime, rescheduledBy) {
  const session = await sessionQueries.findSessionById(sessionId)
  if (!session) {
    throw createError({ statusCode: 404, message: 'Session not found' })
  }
  if (session.status === 'cancelled' || session.status === 'completed') {
    throw createError({ statusCode: 400, message: 'Cannot reschedule a cancelled or completed session' })
  }

  // Check rescheduling policy
  const cancellation = await serviceQueries.findCancellationPolicy(session.service_id)
  if (cancellation && !cancellation.rescheduling_enabled) {
    throw createError({ statusCode: 400, message: 'Rescheduling is not allowed for this service' })
  }
  if (cancellation) {
    const sessionDate = new Date(session.timestamp)
    const hoursBefore = (sessionDate - new Date()) / (1000 * 60 * 60)
    if (hoursBefore < cancellation.rescheduling_hours_before) {
      throw createError({
        statusCode: 400,
        message: `Rescheduling must be at least ${cancellation.rescheduling_hours_before} hours before the session`,
      })
    }
  }

  const updateData = {
    rescheduled_from_ts: session.timestamp,
    timestamp: newDate,
    rescheduled_by: rescheduledBy,
    rescheduled_at: new Date().toISOString(),
  }
  if (newStartTime !== undefined) updateData.start_time = newStartTime
  if (newEndTime !== undefined) updateData.end_time = newEndTime

  const updated = await sessionQueries.updateSession(sessionId, updateData)

  // Log transition
  await sessionQueries.insertStatusTransition({
    session_id: sessionId,
    from_status: session.status,
    to_status: session.status,
    triggered_by: rescheduledBy,
    notes: `Rescheduled from ${new Date(session.timestamp).toISOString()} to ${new Date(newDate).toISOString()}`,
  })

  return updated
}

// ─── Bulk Cancel ─────────────────────────────────────────────────────────────

/**
 * Bulk cancel multiple sessions.
 * @param {string[]} sessionIds
 * @param {string} cancelledBy
 * @param {boolean} isAdmin
 * @returns {Promise<Object[]>}
 */
export async function bulkCancel(sessionIds, cancelledBy, isAdmin) {
  const cancelled = await sessionQueries.bulkCancelSessions(sessionIds, cancelledBy, isAdmin)

  // Log transitions for each
  for (const session of cancelled) {
    await sessionQueries.insertStatusTransition({
      session_id: session.id,
      from_status: session.status === 'cancelled' ? 'scheduled' : session.status,
      to_status: 'cancelled',
      triggered_by: cancelledBy,
      notes: 'Bulk cancellation',
    })
  }

  return cancelled
}

// ─── Report ──────────────────────────────────────────────────────────────────

/**
 * Submit a check-in/out report with per-resource notes.
 * @param {string} sessionId
 * @param {Object} reportData
 * @param {number} [reportData.checkInTime]
 * @param {number} [reportData.checkOutTime]
 * @param {string} [reportData.notes]
 * @param {Array<{resourceId: string, note: string}>} [reportData.resourceNotes]
 * @param {string} [reportData.submittedBy]
 * @returns {Promise<Object>}
 */
export async function submitReport(sessionId, reportData) {
  const session = await sessionQueries.findSessionById(sessionId)
  if (!session) {
    throw createError({ statusCode: 404, message: 'Session not found' })
  }

  const updateData = {}
  if (reportData.checkInTime != null) {
    updateData.check_in_time = reportData.checkInTime
    updateData.checked_in_by = reportData.submittedBy
  }
  if (reportData.checkOutTime != null) {
    updateData.check_out_time = reportData.checkOutTime
    updateData.checked_out_by = reportData.submittedBy
  }

  let updated = session
  if (Object.keys(updateData).length > 0) {
    updated = await sessionQueries.updateSession(sessionId, updateData)
  }

  // Add general note
  if (reportData.notes) {
    await sessionQueries.addSessionNote({
      session_id: sessionId,
      resource_id: null,
      timestamp: Date.now(),
      note: reportData.notes,
    })
  }

  // Add per-resource notes
  if (reportData.resourceNotes?.length) {
    for (const rn of reportData.resourceNotes) {
      await sessionQueries.addSessionNote({
        session_id: sessionId,
        resource_id: rn.resourceId,
        timestamp: Date.now(),
        note: rn.note,
      })
    }
  }

  return updated
}

// ─── Staff Assignment ────────────────────────────────────────────────────────

/**
 * Assign staff to a session.
 * @param {string} sessionId
 * @param {string} staffId
 * @returns {Promise<Object>}
 */
export async function assignStaff(sessionId, staffId) {
  const session = await sessionQueries.findSessionById(sessionId)
  if (!session) {
    throw createError({ statusCode: 404, message: 'Session not found' })
  }
  return sessionQueries.updateSession(sessionId, { assigned_staff: staffId })
}

// ─── Payment ─────────────────────────────────────────────────────────────────

/**
 * Mark sessions as paid.
 * @param {string[]} sessionIds
 * @param {string} paymentMethod
 * @param {string} paymentDate - ISO date string
 * @returns {Promise<Object[]>}
 */
export async function markAsPaid(sessionIds, paymentMethod, paymentDate) {
  const results = []
  for (const id of sessionIds) {
    const updated = await sessionQueries.updateSession(id, {
      used_payment_method: paymentMethod,
      payment_date: paymentDate,
      paid_out_of_band: paymentMethod !== 'PAY_UPON_BOOKING',
    })
    results.push(updated)
  }
  return results
}

// ─── Ordering ────────────────────────────────────────────────────────────────

/**
 * Reorder sessions within a day.
 * @param {Array<{id: string, displayOrder: number}>} items
 * @returns {Promise<void>}
 */
export async function reorderSessions(items) {
  const mapped = items.map((item) => ({
    id: item.id,
    display_order: item.displayOrder,
  }))
  await sessionQueries.updateSessionOrder(mapped)
}

// ─── Tags & Notes ────────────────────────────────────────────────────────────

/**
 * Add a tag to a session resource.
 * @param {string} sessionId
 * @param {string} resourceId
 * @param {string} value
 * @returns {Promise<Object>}
 */
export async function addTag(sessionId, resourceId, value) {
  const session = await sessionQueries.findSessionById(sessionId)
  if (!session) {
    throw createError({ statusCode: 404, message: 'Session not found' })
  }
  return sessionQueries.addSessionTag({
    session_id: sessionId,
    resource_id: resourceId,
    value,
  })
}

/**
 * Add a note to a session resource.
 * @param {string} sessionId
 * @param {string} resourceId
 * @param {string} note
 * @returns {Promise<Object>}
 */
export async function addNote(sessionId, resourceId, note) {
  const session = await sessionQueries.findSessionById(sessionId)
  if (!session) {
    throw createError({ statusCode: 404, message: 'Session not found' })
  }
  return sessionQueries.addSessionNote({
    session_id: sessionId,
    resource_id: resourceId ?? null,
    timestamp: Date.now(),
    note,
  })
}
