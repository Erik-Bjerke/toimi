/**
 * Usability audit tests — onboarding and booking flow targets.
 *
 * Verifies structural proxies for the <10 min onboarding and <3 min booking
 * targets, plus correct flow-type-specific time event labels across all UI surfaces.
 *
 * Validates: Requirements 40.1, 40.2, 40.3
 */
import { describe, it, expect } from 'vitest'
import { readFileSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..')

/**
 * Read a file relative to the project root.
 * @param {string} relPath
 * @returns {string}
 */
function read(relPath) {
  return readFileSync(join(ROOT, relPath), 'utf-8')
}

// ─── 1. Onboarding flow step count (proxy for <10 min target) ──────────────

describe('Onboarding flow — proxy for <10 min target (Req 40.1)', () => {
  const wizardContent = read('app/components/signup/SignupWizard.vue')

  it('signup wizard has ≤ 5 visible steps', () => {
    // Count <li class="step" ...> elements in the steps indicator
    const stepItems = wizardContent.match(/<li\s[^>]*class="step"/g) || []
    expect(stepItems.length).toBeLessThanOrEqual(5)
    expect(stepItems.length).toBeGreaterThan(0)
  })

  it('service creation form exists and is a single page (tabbed, not multi-page wizard)', () => {
    const serviceFormPath = join(ROOT, 'app/components/service/ServiceForm.vue')
    expect(existsSync(serviceFormPath)).toBe(true)

    const serviceFormContent = read('app/components/service/ServiceForm.vue')
    // ServiceForm uses tabs (role="tablist"), not a multi-step wizard with step indicators
    expect(serviceFormContent).toMatch(/role="tablist"/)
    // Should NOT have a steps indicator like BookingForm or SignupWizard
    expect(serviceFormContent).not.toMatch(/class="steps\s/)
  })

  it('flow type selector is embedded in the service form (not a separate page)', () => {
    const serviceFormContent = read('app/components/service/ServiceForm.vue')
    // FlowTypeSelector is used inside ServiceForm
    expect(serviceFormContent).toMatch(/FlowTypeSelector/)
    // There should be no separate page for flow type selection
    expect(existsSync(join(ROOT, 'app/pages/services/flow-type.vue'))).toBe(false)
  })

  it('company settings page exists for completing business setup', () => {
    const settingsPath = join(ROOT, 'app/pages/settings/company.vue')
    expect(existsSync(settingsPath)).toBe(true)
  })
})

// ─── 2. Booking flow step count (proxy for <3 min target) ──────────────────

describe('Booking flow — proxy for <3 min target (Req 40.2)', () => {
  const bookingFormContent = read('app/components/booking/BookingForm.vue')

  it('booking form exists and is a multi-step form (not separate pages)', () => {
    const formPath = join(ROOT, 'app/components/booking/BookingForm.vue')
    expect(existsSync(formPath)).toBe(true)
    // Uses step indicator within a single component
    expect(bookingFormContent).toMatch(/class="steps\s/)
  })

  it('booking form has ≤ 4 steps', () => {
    // Count <li class="step" ...> elements in the steps indicator
    const stepItems = bookingFormContent.match(/<li\s[^>]*class="step"/g) || []
    expect(stepItems.length).toBeLessThanOrEqual(4)
    expect(stepItems.length).toBeGreaterThan(0)
  })

  it('booking form handles all 4 flow types via selectedFlowType computed', () => {
    // The form derives flow type from the selected service
    expect(bookingFormContent).toMatch(/selectedFlowType/)
    // It conditionally shows location fields for pickup_first / bidirectional
    expect(bookingFormContent).toMatch(/pickup_first/)
    expect(bookingFormContent).toMatch(/bidirectional/)
    expect(bookingFormContent).toMatch(/showLocationFields/)
  })

  it('new booking page exists at /bookings/new', () => {
    const newBookingPath = join(ROOT, 'app/pages/bookings/new.vue')
    expect(existsSync(newBookingPath)).toBe(true)

    const pageContent = read('app/pages/bookings/new.vue')
    // Page delegates to BookingForm component
    expect(pageContent).toMatch(/BookingForm/)
  })
})

// ─── 3. Flow-type-specific time event labels (Req 40.3) ────────────────────

describe('Flow-type-specific time event labels (Req 40.3)', () => {
  const terminologyContent = read('app/composables/useTerminology.js')

  it('useTerminology exports flowTimeLabel function', () => {
    expect(terminologyContent).toMatch(/function\s+flowTimeLabel\s*\(/)
    // Returned from the composable
    expect(terminologyContent).toMatch(/return\s*\{[^}]*flowTimeLabel/)
  })

  it('flowTimeLabel handles start and end time types', () => {
    // The function checks for 'start' vs 'end' timeType
    expect(terminologyContent).toMatch(/timeType\s*===\s*['"]start['"]/)
    expect(terminologyContent).toMatch(/startTime/)
    expect(terminologyContent).toMatch(/endTime/)
  })

  it('flowTimeLabel uses flow-type-specific i18n keys (not generic labels)', () => {
    // Uses flowType.{type}.startTime / flowType.{type}.endTime pattern
    expect(terminologyContent).toMatch(/flowType\.\$\{flowType\}/)
  })

  describe('BookingCard uses flowTimeLabel for time labels', () => {
    const content = read('app/components/booking/BookingCard.vue')

    it('imports and uses flowTimeLabel from useTerminology', () => {
      expect(content).toMatch(/useTerminology\(\)/)
      expect(content).toMatch(/flowTimeLabel/)
    })

    it('computes start and end labels from flow type', () => {
      expect(content).toMatch(/startLabel/)
      expect(content).toMatch(/endLabel/)
      expect(content).toMatch(/flowTimeLabel\(flowType\.value,\s*['"]start['"]\)/)
      expect(content).toMatch(/flowTimeLabel\(flowType\.value,\s*['"]end['"]\)/)
    })

    it('does not use generic "Start time" / "End time" labels', () => {
      expect(content).not.toMatch(/Start\s+time/i)
      expect(content).not.toMatch(/End\s+time/i)
    })
  })

  describe('CompactBookingCard uses flowTimeLabel for time labels', () => {
    const content = read('app/components/booking/CompactBookingCard.vue')

    it('imports and uses flowTimeLabel from useTerminology', () => {
      expect(content).toMatch(/useTerminology\(\)/)
      expect(content).toMatch(/flowTimeLabel/)
    })

    it('does not use generic "Start time" / "End time" labels', () => {
      expect(content).not.toMatch(/Start\s+time/i)
      expect(content).not.toMatch(/End\s+time/i)
    })
  })

  describe('BookingStatusBadge uses flow-type-aware status labels', () => {
    const content = read('app/components/booking/BookingStatusBadge.vue')

    it('accepts flowType prop', () => {
      expect(content).toMatch(/flowType/)
    })

    it('uses flowStatusLabel from useTerminology', () => {
      expect(content).toMatch(/useTerminology\(\)/)
      expect(content).toMatch(/flowStatusLabel/)
    })

    it('does not use generic status labels', () => {
      expect(content).not.toMatch(/Start\s+time/i)
      expect(content).not.toMatch(/End\s+time/i)
    })
  })

  describe('ClientBookingsView uses flowTimeLabel for time labels', () => {
    const content = read('app/components/client/ClientBookingsView.vue')

    it('imports and uses flowTimeLabel from useTerminology', () => {
      expect(content).toMatch(/useTerminology\(\)/)
      expect(content).toMatch(/flowTimeLabel/)
    })

    it('uses flow-type-aware start/end label functions', () => {
      expect(content).toMatch(/getStartLabel/)
      expect(content).toMatch(/getEndLabel/)
    })

    it('does not use generic "Start time" / "End time" labels in time display', () => {
      // The report section may use "Check-in" / "Check-out" which is fine
      // We check the time event display section doesn't use generic labels
      expect(content).not.toMatch(/Start\s+time/i)
      expect(content).not.toMatch(/End\s+time/i)
    })
  })
})
