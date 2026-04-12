/**
 * Booking flow type status machines.
 * Each flow defines time events, valid statuses, allowed transitions, and notification triggers.
 */
export const BOOKING_FLOWS = {
  drop_off_first: {
    timeEvents: ['drop_off_time', 'pickup_time'],
    statuses: ['scheduled', 'dropped_off', 'in_progress', 'ready_for_collection', 'collected', 'completed'],
    transitions: {
      scheduled: ['dropped_off', 'cancelled'],
      dropped_off: ['in_progress', 'cancelled'],
      in_progress: ['ready_for_collection'],
      ready_for_collection: ['collected'],
      collected: ['completed'],
    },
    notifications: {
      ready_for_collection: 'notification.ready_for_collection',
    },
  },
  pickup_first: {
    timeEvents: ['pickup_time', 'dropoff_time'],
    statuses: ['scheduled', 'en_route_to_pickup', 'picked_up', 'in_progress', 'en_route_to_dropoff', 'dropped_off', 'completed'],
    transitions: {
      scheduled: ['en_route_to_pickup', 'cancelled'],
      en_route_to_pickup: ['picked_up', 'cancelled'],
      picked_up: ['in_progress'],
      in_progress: ['en_route_to_dropoff'],
      en_route_to_dropoff: ['dropped_off'],
      dropped_off: ['completed'],
    },
    notifications: {
      en_route_to_pickup: 'notification.provider_on_the_way',
    },
  },
  check_in_out: {
    timeEvents: ['checkin_time', 'checkout_time'],
    statuses: ['scheduled', 'checked_in', 'in_progress', 'checked_out', 'completed'],
    transitions: {
      scheduled: ['checked_in', 'cancelled'],
      checked_in: ['in_progress', 'cancelled'],
      in_progress: ['checked_out'],
      checked_out: ['completed'],
    },
    notifications: {
      checked_out: 'notification.checkout_reminder',
    },
  },
  bidirectional: {
    timeEvents: ['outbound_time', 'return_time'],
    statuses: ['scheduled', 'outbound_completed', 'active', 'return_due', 'returned', 'overdue', 'completed'],
    transitions: {
      scheduled: ['outbound_completed', 'cancelled'],
      outbound_completed: ['active'],
      active: ['return_due'],
      return_due: ['returned', 'overdue'],
      overdue: ['returned'],
      returned: ['completed'],
    },
    notifications: {
      return_due: 'notification.return_due_tomorrow',
    },
  },
}

/**
 * Validate a status transition for a given flow type.
 * @param {string} flowType
 * @param {string} currentStatus
 * @param {string} newStatus
 * @returns {boolean}
 */
export function isValidTransition(flowType, currentStatus, newStatus) {
  if (!Object.hasOwn(BOOKING_FLOWS, flowType)) return false
  const flow = BOOKING_FLOWS[flowType]
  const allowed = flow.transitions[currentStatus]
  return allowed ? allowed.includes(newStatus) : false
}
