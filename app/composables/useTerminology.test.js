import { describe, it, expect, vi, beforeEach } from 'vitest'
import fc from 'fast-check'

/**
 * Property 33: Terminology override propagation
 * Feature: toimi-nuxt-rebuild, Property 33: Terminology override propagation
 * Validates: Requirements 31.6
 *
 * For any terminology override in Instance_Config, the corresponding i18n key
 * should return the overridden display name instead of the default.
 *
 * Property 34: i18n fallback to English
 * Feature: toimi-nuxt-rebuild, Property 34: i18n fallback to English
 * Validates: Requirements 21.5
 *
 * For any translation key that is missing in the active locale, the system
 * should return the English (en-GB) value for that key.
 */

// --- Mock Nuxt auto-imports ---

/** Simulated en-GB translations (subset) */
const enGB = {
  service_session: 'Service Session',
  resource: 'Resource',
  booking: 'Booking',
  service: 'Service',
  client: 'Client',
  staff: 'Staff',
  invoice: 'Invoice',
  payout: 'Payout',
  'flowType.drop_off_first.startTime': 'Drop-off Time',
  'flowType.drop_off_first.endTime': 'Collection Time',
  'flowType.pickup_first.startTime': 'Pick-up Time',
  'flowType.pickup_first.endTime': 'Drop-off Time',
  'flowType.check_in_out.startTime': 'Check-in Time',
  'flowType.check_in_out.endTime': 'Check-out Time',
  'flowType.bidirectional.startTime': 'Outbound Time',
  'flowType.bidirectional.endTime': 'Return Time',
  'flowType.drop_off_first.statuses.scheduled': 'Scheduled',
  'flowType.drop_off_first.statuses.dropped_off': 'Dropped Off',
  'flowType.drop_off_first.statuses.in_progress': 'In Progress',
  'flowType.drop_off_first.statuses.ready_for_collection': 'Ready for Collection',
  'flowType.drop_off_first.statuses.collected': 'Collected',
  'flowType.drop_off_first.statuses.completed': 'Completed',
  'flowType.drop_off_first.statuses.cancelled': 'Cancelled',
  'flowType.pickup_first.statuses.scheduled': 'Scheduled',
  'flowType.pickup_first.statuses.en_route_to_pickup': 'En Route to Pick-up',
  'flowType.pickup_first.statuses.picked_up': 'Picked Up',
  'flowType.pickup_first.statuses.in_progress': 'In Progress',
  'flowType.pickup_first.statuses.en_route_to_dropoff': 'En Route to Drop-off',
  'flowType.pickup_first.statuses.dropped_off': 'Dropped Off',
  'flowType.pickup_first.statuses.completed': 'Completed',
  'flowType.pickup_first.statuses.cancelled': 'Cancelled',
  'flowType.check_in_out.statuses.scheduled': 'Scheduled',
  'flowType.check_in_out.statuses.checked_in': 'Checked In',
  'flowType.check_in_out.statuses.in_progress': 'In Progress',
  'flowType.check_in_out.statuses.checked_out': 'Checked Out',
  'flowType.check_in_out.statuses.completed': 'Completed',
  'flowType.check_in_out.statuses.cancelled': 'Cancelled',
  'flowType.bidirectional.statuses.scheduled': 'Scheduled',
  'flowType.bidirectional.statuses.outbound_completed': 'Outbound Completed',
  'flowType.bidirectional.statuses.active': 'Active',
  'flowType.bidirectional.statuses.return_due': 'Return Due',
  'flowType.bidirectional.statuses.returned': 'Returned',
  'flowType.bidirectional.statuses.overdue': 'Overdue',
  'flowType.bidirectional.statuses.completed': 'Completed',
  'flowType.bidirectional.statuses.cancelled': 'Cancelled',
}

/** Shared mutable state store for useState mock */
let stateStore = {}

/** Active locale translations — starts as en-GB, can be swapped for fallback tests */
let activeLocaleMessages = { ...enGB }

/** Mock useI18n — t() looks up activeLocaleMessages, falls back to enGB */
function mockUseI18n() {
  return {
    t: (key) => {
      if (activeLocaleMessages[key] != null) return activeLocaleMessages[key]
      // Fallback to en-GB
      if (enGB[key] != null) return enGB[key]
      return key
    },
  }
}

/** Mock useState — mirrors Nuxt's useState with shared state */
function mockUseState(key, init) {
  if (!(key in stateStore)) {
    stateStore[key] = { value: typeof init === 'function' ? init() : undefined }
  }
  return stateStore[key]
}

// Stub globals before importing the composable
vi.stubGlobal('useI18n', mockUseI18n)
vi.stubGlobal('useState', mockUseState)

const { useTerminology } = await import('./useTerminology.js')

// --- Arbitraries ---

const conceptKeyArb = fc.constantFrom(
  'service_session',
  'resource',
  'booking',
  'service',
  'client',
  'staff',
  'invoice',
  'payout',
)

const flowTypeArb = fc.constantFrom('drop_off_first', 'pickup_first', 'check_in_out', 'bidirectional')

const flowStatusesMap = {
  drop_off_first: ['scheduled', 'dropped_off', 'in_progress', 'ready_for_collection', 'collected', 'completed', 'cancelled'],
  pickup_first: ['scheduled', 'en_route_to_pickup', 'picked_up', 'in_progress', 'en_route_to_dropoff', 'dropped_off', 'completed', 'cancelled'],
  check_in_out: ['scheduled', 'checked_in', 'in_progress', 'checked_out', 'completed', 'cancelled'],
  bidirectional: ['scheduled', 'outbound_completed', 'active', 'return_due', 'returned', 'overdue', 'completed', 'cancelled'],
}

const flowTypeWithStatusArb = flowTypeArb.chain((flowType) =>
  fc.constantFrom(...flowStatusesMap[flowType]).map((status) => ({ flowType, status })),
)

const timeTypeArb = fc.constantFrom('start', 'end')

const overrideValueArb = fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0)

const enGBKeyArb = fc.constantFrom(...Object.keys(enGB))

// --- Tests ---

describe('Property 33: Terminology override propagation', () => {
  beforeEach(() => {
    stateStore = {}
    activeLocaleMessages = { ...enGB }
  })

  it('term() returns override value instead of i18n default for concept keys', () => {
    // Feature: toimi-nuxt-rebuild, Property 33: Terminology override propagation
    // **Validates: Requirements 31.6**
    fc.assert(
      fc.property(conceptKeyArb, overrideValueArb, (key, overrideValue) => {
        stateStore = {}
        const { term, overrides } = useTerminology()
        overrides.value[key] = overrideValue

        const result = term(key)
        expect(result).toBe(overrideValue)
        expect(result).not.toBe(enGB[key])
      }),
      { numRuns: 100 },
    )
  })

  it('flowTimeLabel() returns override for flow time keys', () => {
    // Feature: toimi-nuxt-rebuild, Property 33: Terminology override propagation
    // **Validates: Requirements 31.6**
    fc.assert(
      fc.property(flowTypeArb, timeTypeArb, overrideValueArb, (flowType, timeType, overrideValue) => {
        stateStore = {}
        const { flowTimeLabel, overrides } = useTerminology()
        const overrideKey = `${flowType}_${timeType === 'start' ? 'startTime' : 'endTime'}`
        overrides.value[overrideKey] = overrideValue

        const result = flowTimeLabel(flowType, timeType)
        expect(result).toBe(overrideValue)
      }),
      { numRuns: 100 },
    )
  })

  it('flowStatusLabel() returns override for flow status keys', () => {
    // Feature: toimi-nuxt-rebuild, Property 33: Terminology override propagation
    // **Validates: Requirements 31.6**
    fc.assert(
      fc.property(flowTypeWithStatusArb, overrideValueArb, ({ flowType, status }, overrideValue) => {
        stateStore = {}
        const { flowStatusLabel, overrides } = useTerminology()
        overrides.value[`${flowType}_status_${status}`] = overrideValue

        const result = flowStatusLabel(flowType, status)
        expect(result).toBe(overrideValue)
      }),
      { numRuns: 100 },
    )
  })

  it('term() falls back to i18n t(key) when no override exists', () => {
    // Feature: toimi-nuxt-rebuild, Property 33: Terminology override propagation
    // **Validates: Requirements 31.6**
    fc.assert(
      fc.property(conceptKeyArb, (key) => {
        stateStore = {}
        const { term } = useTerminology()

        const result = term(key)
        expect(result).toBe(enGB[key])
      }),
      { numRuns: 100 },
    )
  })
})

describe('Property 34: i18n fallback to English', () => {
  beforeEach(() => {
    stateStore = {}
    activeLocaleMessages = { ...enGB }
  })

  it('t() returns en-GB value when key is missing in active locale', () => {
    // Feature: toimi-nuxt-rebuild, Property 34: i18n fallback to English
    // **Validates: Requirements 21.5**
    fc.assert(
      fc.property(enGBKeyArb, (key) => {
        stateStore = {}
        // Simulate a locale where this key is missing
        activeLocaleMessages = {}

        const { term } = useTerminology()
        const result = term(key)

        // Should fall back to en-GB value
        expect(result).toBe(enGB[key])
      }),
      { numRuns: 100 },
    )
  })

  it('t() returns active locale value when key exists in both locales', () => {
    // Feature: toimi-nuxt-rebuild, Property 34: i18n fallback to English
    // **Validates: Requirements 21.5**
    fc.assert(
      fc.property(enGBKeyArb, overrideValueArb, (key, localizedValue) => {
        stateStore = {}
        // Simulate a locale where this key has a different translation
        activeLocaleMessages = { [key]: localizedValue }

        const { term } = useTerminology()
        const result = term(key)

        // Should return the active locale value, not en-GB
        expect(result).toBe(localizedValue)
      }),
      { numRuns: 100 },
    )
  })
})
