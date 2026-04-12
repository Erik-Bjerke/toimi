/**
 * Seed script — populate the database with rich dummy data for development.
 *
 * Creates:
 *   - 2 companies (with contacts, workdays, policies, settings, support chat)
 *   - 12 users across roles: admins, staff, clients, guests
 *   - 6 services per company (various booking flow types)
 *   - Resources (pets) for each client
 *   - Past, today, and future bookings with service_sessions
 *   - Client groups, booking groups
 *   - Invoices, chat messages, audit log entries
 *
 * All users share the password: devpassword123
 * Dates are computed relative to NOW() so past/present/future conditions always hold.
 *
 * Usage:  node server/db/seed.js
 *         npm run db:seed
 *
 * Connects directly to PostgreSQL (port 5432, not PgBouncer).
 */

import postgres from 'postgres'

function createConnection() {
  return postgres({
    host: process.env.PG_HOST || 'localhost',
    port: Number(process.env.PG_PORT) || 5432,
    database: process.env.PG_DATABASE || 'db',
    username: process.env.PG_USER || 'user',
    password: process.env.PG_PASSWORD || 'password',
    max: 1,
    connect_timeout: 10,
  })
}

async function seed() {
  const sql = createConnection()

  try {
    console.log('🌱 Seeding database with dummy data...\n')

    // ── Guard: skip if seed data already exists ──────────────────────────
    const [existing] = await sql`
      SELECT count(*)::int AS cnt FROM auth.users WHERE phone = '+1000000001'
    `
    if (existing.cnt > 0) {
      console.log('Seed data already exists — skipping. Run db:reset first to re-seed.')
      return
    }

    // ── Password hash (bcrypt via pgcrypto) ─────────────────────────────
    const [{ hash: pwHash }] = await sql`SELECT crypt('devpassword123', gen_salt('bf')) AS hash`

    // ════════════════════════════════════════════════════════════════════
    // 1. COMPANIES
    // ════════════════════════════════════════════════════════════════════
    console.log('  Creating companies...')

    const [company1] = await sql`
      INSERT INTO app.companies (name, address, city, postcode, business_type, about_us, enabled, chat_enabled, recurring_bookings_enabled, default_payment_method, include_vat, invoice_tax_rate, days_until_invoice_due)
      VALUES ('Happy Paws Pet Care', '123 Bark Street', 'London', 'SW1A 1AA', 'pet_care',
              'We provide top-quality pet care services including dog walking, daycare, and boarding.',
              TRUE, TRUE, TRUE, 'PAY_UPON_BOOKING', TRUE, '20', 14)
      RETURNING id
    `
    const [company2] = await sql`
      INSERT INTO app.companies (name, address, city, postcode, business_type, about_us, enabled, chat_enabled, recurring_bookings_enabled, default_payment_method, include_vat, invoice_tax_rate, days_until_invoice_due)
      VALUES ('Sunrise Wellness Studio', '456 Zen Avenue', 'Manchester', 'M1 1AA', 'wellness',
              'Holistic wellness studio offering massage, yoga, and personal training sessions.',
              TRUE, TRUE, FALSE, 'PAY_UPON_BOOKING', FALSE, NULL, 30)
      RETURNING id
    `
    const c1 = company1.id
    const c2 = company2.id

    // Company contacts
    await sql`INSERT INTO app.company_contacts (company_id, email, phone, website, facebook, instagram)
      VALUES (${c1}, 'info@happypaws.dev', '+441234567890', 'https://happypaws.dev', 'happypawspetcare', 'happypaws_uk')`
    await sql`INSERT INTO app.company_contacts (company_id, email, phone, website, instagram)
      VALUES (${c2}, 'hello@sunrisewellness.dev', '+449876543210', 'https://sunrisewellness.dev', 'sunrise_wellness')`

    // Company workdays
    await sql`INSERT INTO app.company_workdays (company_id, monday, tuesday, wednesday, thursday, friday, saturday, sunday)
      VALUES (${c1}, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, FALSE)`
    await sql`INSERT INTO app.company_workdays (company_id, monday, tuesday, wednesday, thursday, friday, saturday, sunday)
      VALUES (${c2}, TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, FALSE)`

    // Company policies
    await sql`INSERT INTO app.company_policies (company_id, terms_and_conditions, privacy_policy)
      VALUES (${c1}, 'By using our services you agree to our standard terms.', 'We respect your privacy and protect your data.')`
    await sql`INSERT INTO app.company_policies (company_id, terms_and_conditions, privacy_policy)
      VALUES (${c2}, 'Standard wellness studio terms apply.', 'Your personal data is handled with care.')`

    // Company support chat
    await sql`INSERT INTO app.company_support_chat (company_id, enabled, display_name, responder_identity)
      VALUES (${c1}, TRUE, 'Happy Paws Support', 'company')`
    await sql`INSERT INTO app.company_support_chat (company_id, enabled, display_name, responder_identity)
      VALUES (${c2}, TRUE, 'Sunrise Support', 'both')`

    // Company licences (company 1 — pet care)
    await sql`INSERT INTO app.company_licences (company_id, authority, number, expiry_date, capacity_boarding, capacity_daycare)
      VALUES (${c1}, 'Local Council', 'LIC-2024-HP-001', NOW()::date + INTERVAL '1 year', 20, 30)`

    // ════════════════════════════════════════════════════════════════════
    // 2. USERS
    // ════════════════════════════════════════════════════════════════════
    console.log('  Creating users...')

    // Helper to insert a user and return their id
    async function createUser(name, phone, email) {
      const [u] = await sql`
        INSERT INTO auth.users (name, phone, email, password_hash)
        VALUES (${name}, ${phone}, ${email}, ${pwHash})
        RETURNING id
      `
      return u.id
    }

    // ── Company 1 users ──
    const admin1  = await createUser('Alice Admin',     '+1000000001', 'alice@happypaws.dev')
    const admin2  = await createUser('Bob Boss',        '+1000000002', 'bob@happypaws.dev')
    const staff1  = await createUser('Charlie Walker',  '+1000000003', 'charlie@happypaws.dev')
    const staff2  = await createUser('Diana Trainer',   '+1000000004', 'diana@happypaws.dev')
    const staff3  = await createUser('Eddie Groomer',   '+1000000005', 'eddie@happypaws.dev')
    const client1 = await createUser('Fiona Client',    '+1000000006', 'fiona@example.com')
    const client2 = await createUser('George Owner',    '+1000000007', 'george@example.com')
    const client3 = await createUser('Hannah Pet Mom',  '+1000000008', 'hannah@example.com')
    const client4 = await createUser('Ivan Dogfather',  '+1000000009', 'ivan@example.com')
    const guest1  = await createUser('Julia Guest',     '+1000000010', 'julia@example.com')
    const guest2  = await createUser('Kevin Visitor',   '+1000000011', 'kevin@example.com')

    // ── Company 2 users ──
    const admin3  = await createUser('Laura Manager',   '+1000000012', 'laura@sunrisewellness.dev')
    const staff4  = await createUser('Mike Therapist',  '+1000000013', 'mike@sunrisewellness.dev')
    const staff5  = await createUser('Nina Yoga',       '+1000000014', 'nina@sunrisewellness.dev')
    const client5 = await createUser('Oscar Wellness',  '+1000000015', 'oscar@example.com')
    const client6 = await createUser('Penny Relaxer',   '+1000000016', 'penny@example.com')
    const guest3  = await createUser('Quinn Observer',  '+1000000017', 'quinn@example.com')

    // ════════════════════════════════════════════════════════════════════
    // 3. COMPANY MEMBERSHIPS (roles)
    // ════════════════════════════════════════════════════════════════════
    console.log('  Creating company memberships...')

    // Helper
    async function addMembership(userId, companyId, role, extra = {}) {
      await sql`
        INSERT INTO auth.company_memberships (user_id, company_id, role, address, city, postcode, emergency_name, emergency_number, can_book, enabled, granted_by_user_id, guest_permission_level, notifications)
        VALUES (
          ${userId}, ${companyId}, ${role},
          ${extra.address || null}, ${extra.city || null}, ${extra.postcode || null},
          ${extra.emergencyName || null}, ${extra.emergencyNumber || null},
          ${extra.canBook !== undefined ? extra.canBook : true},
          TRUE,
          ${extra.grantedBy || null},
          ${extra.guestPermission || null},
          ${extra.notifications || []}
        )
      `
    }

    // Company 1 memberships
    await addMembership(admin1, c1, 'admin')
    await addMembership(admin2, c1, 'admin')
    await addMembership(staff1, c1, 'staff')
    await addMembership(staff2, c1, 'staff')
    await addMembership(staff3, c1, 'staff')
    await addMembership(client1, c1, 'client', { address: '10 Maple Lane', city: 'London', postcode: 'E1 6AN', emergencyName: 'Frank Client', emergencyNumber: '+441111111111' })
    await addMembership(client2, c1, 'client', { address: '22 Oak Drive', city: 'London', postcode: 'N1 9GU', emergencyName: 'Grace Owner', emergencyNumber: '+441111111112' })
    await addMembership(client3, c1, 'client', { address: '5 Birch Road', city: 'Camden', postcode: 'NW1 8JR', emergencyName: 'Harry Pet Dad', emergencyNumber: '+441111111113' })
    await addMembership(client4, c1, 'client', { address: '88 Elm Street', city: 'Islington', postcode: 'N7 8DB', emergencyName: 'Irene Dogmother', emergencyNumber: '+441111111114' })
    await addMembership(guest1, c1, 'guest', { grantedBy: client1, guestPermission: 'read_only' })
    await addMembership(guest2, c1, 'guest', { grantedBy: client2, guestPermission: 'full' })

    // Company 2 memberships
    await addMembership(admin3, c2, 'admin')
    await addMembership(staff4, c2, 'staff')
    await addMembership(staff5, c2, 'staff')
    await addMembership(client5, c2, 'client', { address: '7 Willow Way', city: 'Manchester', postcode: 'M2 4WU', emergencyName: 'Olivia Wellness', emergencyNumber: '+441111111115' })
    await addMembership(client6, c2, 'client', { address: '33 Cedar Close', city: 'Salford', postcode: 'M5 4WT', emergencyName: 'Paul Relaxer', emergencyNumber: '+441111111116' })
    await addMembership(guest3, c2, 'guest', { grantedBy: client5, guestPermission: 'read_only' })

    // Some cross-company memberships (client1 is also a client at company 2)
    await addMembership(client1, c2, 'client', { address: '10 Maple Lane', city: 'London', postcode: 'E1 6AN' })

    // ════════════════════════════════════════════════════════════════════
    // 4. SERVICES
    // ════════════════════════════════════════════════════════════════════
    console.log('  Creating services...')

    async function createService(companyId, name, type, pricing, color, flowType, hour, endHour, opts = {}) {
      const [s] = await sql`
        INSERT INTO app.services (company_id, name, type, enabled, pricing, color, booking_flow_type, hour, end_hour, cut_off_time, resources_limit, minimum_bookings_at_once, workdays)
        VALUES (${companyId}, ${name}, ${type}, TRUE, ${pricing}, ${color}, ${flowType},
                ${hour || '08:00'}, ${endHour || '17:00'}, ${opts.cutOff || 12},
                ${opts.resourcesLimit || 10}, ${opts.minBookings || 1},
                ${opts.workdays || sql`'{1,2,3,4,5}'`})
        RETURNING id
      `
      // Add cancellation settings
      await sql`
        INSERT INTO app.service_cancellations (service_id, cancellation_enabled, cancellation_hours_before, auto_refund, rescheduling_enabled, rescheduling_hours_before)
        VALUES (${s.id}, TRUE, 24, TRUE, TRUE, 24)
      `
      return s.id
    }

    // Company 1 services (pet care)
    const svcWalk      = await createService(c1, 'Dog Walking',       'walk',     1500, '#4CAF50', 'pickup_first',   '07:00', '18:00', { resourcesLimit: 6 })
    const svcDaycare   = await createService(c1, 'Daycare',           'daycare',  3500, '#2196F3', 'drop_off_first', '07:30', '18:30', { resourcesLimit: 15 })
    const svcBoarding  = await createService(c1, 'Overnight Boarding','boarding', 5000, '#9C27B0', 'check_in_out',   '08:00', '20:00', { resourcesLimit: 20 })
    const svcGrooming  = await createService(c1, 'Grooming',          'grooming', 4000, '#FF9800', 'drop_off_first', '09:00', '17:00', { resourcesLimit: 8 })
    const svcTraining  = await createService(c1, 'Training Session',  'training', 6000, '#F44336', 'check_in_out',   '10:00', '16:00', { resourcesLimit: 4, minBookings: 1 })
    const svcPuppy     = await createService(c1, 'Puppy Socialisation','social',  2000, '#E91E63', 'drop_off_first', '10:00', '12:00', { resourcesLimit: 8, workdays: sql`'{1,3,5}'` })

    // Company 2 services (wellness)
    const svcMassage   = await createService(c2, 'Deep Tissue Massage', 'massage',  7500, '#00BCD4', 'check_in_out', '09:00', '20:00')
    const svcYoga      = await createService(c2, 'Yoga Class',          'class',    2000, '#8BC34A', 'check_in_out', '06:00', '21:00', { resourcesLimit: 20 })
    const svcPersonal  = await createService(c2, 'Personal Training',   'training', 5000, '#FF5722', 'check_in_out', '06:00', '22:00', { resourcesLimit: 1 })
    const svcFacial    = await createService(c2, 'Facial Treatment',    'facial',   6500, '#E040FB', 'check_in_out', '10:00', '18:00')

    // Service discounts for company 1
    await sql`INSERT INTO app.service_discounts (service_id, discount_type, enabled, config)
      VALUES (${svcWalk}, 'multiple_resources', TRUE, '{"tiers": [{"from": 2, "amount": 200}, {"from": 4, "amount": 400}]}'::jsonb)`
    await sql`INSERT INTO app.service_discounts (service_id, discount_type, enabled, config)
      VALUES (${svcDaycare}, 'early_booking', TRUE, '{"amount": 500, "daysBefore": 7}'::jsonb)`
    await sql`INSERT INTO app.service_discounts (service_id, discount_type, enabled, config)
      VALUES (${svcWalk}, 'multiple_bookings', TRUE, '{"tiers": [{"from": 5, "amount": 100}], "limitToWeek": true}'::jsonb)`

    // Recurring settings for walk service
    await sql`INSERT INTO app.service_recurring_settings (service_id, enabled, weekly_enabled, monthly_by_day_enabled)
      VALUES (${svcWalk}, TRUE, TRUE, TRUE)`

    // ════════════════════════════════════════════════════════════════════
    // 5. RESOURCES (pets for company 1, "self" for company 2)
    // ════════════════════════════════════════════════════════════════════
    console.log('  Creating resources...')

    async function createResource(ownerId, companyId, name, data = {}) {
      const [r] = await sql`
        INSERT INTO app.resources (owner_id, company_id, name, data)
        VALUES (${ownerId}, ${companyId}, ${name}, ${sql.json(data)})
        RETURNING id
      `
      return r.id
    }

    // Client 1 pets
    const resMax    = await createResource(client1, c1, 'Max',    { breed: 'Golden Retriever', age: 3, weight: 30, temperament: 'friendly' })
    const resBella  = await createResource(client1, c1, 'Bella',  { breed: 'Labrador', age: 5, weight: 28, temperament: 'calm' })

    // Client 2 pets
    const resCharlie = await createResource(client2, c1, 'Charlie', { breed: 'French Bulldog', age: 2, weight: 12, temperament: 'playful' })

    // Client 3 pets
    const resLuna   = await createResource(client3, c1, 'Luna',   { breed: 'Border Collie', age: 4, weight: 20, temperament: 'energetic' })
    const resDaisy  = await createResource(client3, c1, 'Daisy',  { breed: 'Cocker Spaniel', age: 6, weight: 14, temperament: 'gentle' })
    const resRocky  = await createResource(client3, c1, 'Rocky',  { breed: 'German Shepherd', age: 1, weight: 35, temperament: 'alert' })

    // Client 4 pets
    const resMilo   = await createResource(client4, c1, 'Milo',   { breed: 'Poodle', age: 7, weight: 8, temperament: 'smart' })
    const resCoco   = await createResource(client4, c1, 'Coco',   { breed: 'Shih Tzu', age: 3, weight: 6, temperament: 'affectionate' })

    // Company 2 resources (wellness — the "resource" is the client themselves)
    const resOscar  = await createResource(client5, c2, 'Oscar (self)', { type: 'person' })
    const resPenny  = await createResource(client6, c2, 'Penny (self)', { type: 'person' })
    const resFionaC2 = await createResource(client1, c2, 'Fiona (self)', { type: 'person' })

    // Resource records (vaccinations etc. for pets)
    await sql`INSERT INTO app.resource_records (resource_id, record_type, status, next_due_date, name)
      VALUES (${resMax}, 'vaccination', 'up_to_date', NOW()::date + INTERVAL '6 months', 'Rabies')`
    await sql`INSERT INTO app.resource_records (resource_id, record_type, status, next_due_date, name)
      VALUES (${resMax}, 'vaccination', 'up_to_date', NOW()::date + INTERVAL '3 months', 'Distemper')`
    await sql`INSERT INTO app.resource_records (resource_id, record_type, status, next_due_date, name)
      VALUES (${resBella}, 'vaccination', 'up_to_date', NOW()::date + INTERVAL '8 months', 'Rabies')`
    await sql`INSERT INTO app.resource_records (resource_id, record_type, status, next_due_date, name)
      VALUES (${resCharlie}, 'vaccination', 'overdue', NOW()::date - INTERVAL '1 month', 'Kennel Cough')`
    await sql`INSERT INTO app.resource_records (resource_id, record_type, status, next_due_date, name)
      VALUES (${resLuna}, 'vaccination', 'up_to_date', NOW()::date + INTERVAL '4 months', 'Rabies')`
    await sql`INSERT INTO app.resource_records (resource_id, record_type, status, next_due_date, name)
      VALUES (${resMilo}, 'vaccination', 'up_to_date', NOW()::date + INTERVAL '10 months', 'Parvovirus')`

    // ════════════════════════════════════════════════════════════════════
    // 6. CLIENT GROUPS & BOOKING GROUPS
    // ════════════════════════════════════════════════════════════════════
    console.log('  Creating groups...')

    const [cg1] = await sql`INSERT INTO app.clients_groups (company_id, name, color) VALUES (${c1}, 'VIP Clients', '#FFD700') RETURNING id`
    const [cg2] = await sql`INSERT INTO app.clients_groups (company_id, name, color) VALUES (${c1}, 'New Clients', '#87CEEB') RETURNING id`
    const [cg3] = await sql`INSERT INTO app.clients_groups (company_id, name, color) VALUES (${c1}, 'Puppy Owners', '#FF69B4') RETURNING id`

    // Assign clients to groups via membership update
    await sql`UPDATE auth.company_memberships SET group_id = ${cg1.id} WHERE user_id = ${client1} AND company_id = ${c1}`
    await sql`UPDATE auth.company_memberships SET group_id = ${cg1.id} WHERE user_id = ${client2} AND company_id = ${c1}`
    await sql`UPDATE auth.company_memberships SET group_id = ${cg2.id} WHERE user_id = ${client3} AND company_id = ${c1}`
    await sql`UPDATE auth.company_memberships SET group_id = ${cg3.id} WHERE user_id = ${client4} AND company_id = ${c1}`

    // Booking groups
    const [bg1] = await sql`INSERT INTO app.bookings_groups (company_id, name, assigned_staff, notes) VALUES (${c1}, 'Morning Walks', ${staff1}, 'All morning walk bookings') RETURNING id`
    const [bg2] = await sql`INSERT INTO app.bookings_groups (company_id, name, assigned_staff, notes) VALUES (${c1}, 'Afternoon Walks', ${staff2}, 'All afternoon walk bookings') RETURNING id`
    const [bg3] = await sql`INSERT INTO app.bookings_groups (company_id, name, assigned_staff, notes) VALUES (${c1}, 'Weekend Daycare', ${staff3}, 'Saturday daycare sessions') RETURNING id`

    // ════════════════════════════════════════════════════════════════════
    // 7. BOOKINGS & SERVICE SESSIONS
    // ════════════════════════════════════════════════════════════════════
    console.log('  Creating bookings and service sessions...')

    // Timestamp helper: days offset from today at a given hour
    function ts(daysOffset, hour = 9, minute = 0) {
      const d = new Date()
      d.setDate(d.getDate() + daysOffset)
      d.setHours(hour, minute, 0, 0)
      return d.getTime()
    }

    function isoDate(daysOffset, hour = 9, minute = 0) {
      const d = new Date()
      d.setDate(d.getDate() + daysOffset)
      d.setHours(hour, minute, 0, 0)
      return d.toISOString()
    }

    /**
     * Create a booking + one service session, optionally link resources.
     * Returns { bookingId, sessionId }.
     */
    async function createBooking({
      userId, companyId, serviceId, serviceName, servicePricing, totalPrice,
      status, paymentMethod, startTime, endTime, daysOffset, hour,
      assignedStaff, resourceIds, flowType, color, comment, addedManually, bookedBy,
      sessionStatus,
    }) {
      const timestamp = ts(daysOffset, hour || 9)

      const [booking] = await sql`
        INSERT INTO app.bookings (user_id, company_id, service_id, service_name, service_pricing, total_price, status, payment_method, start_time, end_time, added_manually, booked_by, comment)
        VALUES (${userId}, ${companyId}, ${serviceId}, ${serviceName}, ${servicePricing}, ${totalPrice},
                ${status || 'confirmed'}, ${paymentMethod || 'PAY_UPON_BOOKING'},
                ${startTime || `${String(hour || 9).padStart(2, '0')}:00`},
                ${endTime || `${String((hour || 9) + 1).padStart(2, '0')}:00`},
                ${addedManually || false}, ${bookedBy || null}, ${comment || null})
        RETURNING id
      `

      const sStatus = sessionStatus || (daysOffset < 0 ? 'completed' : daysOffset === 0 ? 'in_progress' : 'scheduled')

      const [session] = await sql`
        INSERT INTO app.service_sessions (
          booking_id, user_id, company_id, service_id, service_name, service_pricing,
          service_color, booking_flow_type, timestamp, price, status,
          start_time, end_time, payment_method, assigned_staff, comment
        )
        VALUES (
          ${booking.id}, ${userId}, ${companyId}, ${serviceId}, ${serviceName}, ${servicePricing},
          ${color || '#DDD'}, ${flowType || 'pickup_first'}, ${timestamp}, ${totalPrice},
          ${sStatus},
          ${startTime || `${String(hour || 9).padStart(2, '0')}:00`},
          ${endTime || `${String((hour || 9) + 1).padStart(2, '0')}:00`},
          ${paymentMethod || 'PAY_UPON_BOOKING'},
          ${assignedStaff || null}, ${comment || null}
        )
        RETURNING id
      `

      // Link resources
      if (resourceIds && resourceIds.length > 0) {
        for (const rid of resourceIds) {
          await sql`INSERT INTO app.session_resources (session_id, resource_id) VALUES (${session.id}, ${rid})`
        }
      }

      return { bookingId: booking.id, sessionId: session.id }
    }

    // ── PAST BOOKINGS (Company 1) — 30 to 1 days ago ────────────────
    const pastBookings = []

    // Client 1 — regular walker, 2 dogs
    for (let d = -30; d <= -1; d += 3) {
      pastBookings.push(createBooking({
        userId: client1, companyId: c1, serviceId: svcWalk, serviceName: 'Dog Walking',
        servicePricing: 1500, totalPrice: 2800, daysOffset: d, hour: 8,
        assignedStaff: staff1, resourceIds: [resMax, resBella], flowType: 'pickup_first', color: '#4CAF50',
        startTime: '08:00', endTime: '09:00',
      }))
    }

    // Client 2 — daycare, 1 dog, twice a week-ish
    for (let d = -28; d <= -1; d += 4) {
      pastBookings.push(createBooking({
        userId: client2, companyId: c1, serviceId: svcDaycare, serviceName: 'Daycare',
        servicePricing: 3500, totalPrice: 3500, daysOffset: d, hour: 7,
        assignedStaff: staff2, resourceIds: [resCharlie], flowType: 'drop_off_first', color: '#2196F3',
        startTime: '07:30', endTime: '18:00',
      }))
    }

    // Client 3 — grooming sessions
    for (let d = -21; d <= -1; d += 7) {
      pastBookings.push(createBooking({
        userId: client3, companyId: c1, serviceId: svcGrooming, serviceName: 'Grooming',
        servicePricing: 4000, totalPrice: 4000, daysOffset: d, hour: 10,
        assignedStaff: staff3, resourceIds: [resLuna], flowType: 'drop_off_first', color: '#FF9800',
        startTime: '10:00', endTime: '11:30',
      }))
    }

    // Client 4 — training sessions
    for (let d = -14; d <= -1; d += 5) {
      pastBookings.push(createBooking({
        userId: client4, companyId: c1, serviceId: svcTraining, serviceName: 'Training Session',
        servicePricing: 6000, totalPrice: 6000, daysOffset: d, hour: 14,
        assignedStaff: staff2, resourceIds: [resMilo], flowType: 'check_in_out', color: '#F44336',
        startTime: '14:00', endTime: '15:00',
      }))
    }

    // Client 3 — boarding (3-day stay, past)
    pastBookings.push(createBooking({
      userId: client3, companyId: c1, serviceId: svcBoarding, serviceName: 'Overnight Boarding',
      servicePricing: 5000, totalPrice: 15000, daysOffset: -10, hour: 16,
      assignedStaff: staff1, resourceIds: [resLuna, resDaisy, resRocky], flowType: 'check_in_out', color: '#9C27B0',
      startTime: '16:00', endTime: '10:00', comment: '3-night stay',
    }))

    // Client 1 — puppy socialisation
    pastBookings.push(createBooking({
      userId: client1, companyId: c1, serviceId: svcPuppy, serviceName: 'Puppy Socialisation',
      servicePricing: 2000, totalPrice: 2000, daysOffset: -5, hour: 10,
      assignedStaff: staff3, resourceIds: [resMax], flowType: 'drop_off_first', color: '#E91E63',
      startTime: '10:00', endTime: '12:00',
    }))

    // A cancelled past booking
    pastBookings.push(createBooking({
      userId: client4, companyId: c1, serviceId: svcWalk, serviceName: 'Dog Walking',
      servicePricing: 1500, totalPrice: 1500, daysOffset: -8, hour: 9,
      assignedStaff: staff1, resourceIds: [resCoco], flowType: 'pickup_first', color: '#4CAF50',
      status: 'cancelled', sessionStatus: 'cancelled',
      startTime: '09:00', endTime: '10:00', comment: 'Client cancelled — rain',
    }))

    // Company 2 past bookings
    for (let d = -20; d <= -1; d += 5) {
      pastBookings.push(createBooking({
        userId: client5, companyId: c2, serviceId: svcMassage, serviceName: 'Deep Tissue Massage',
        servicePricing: 7500, totalPrice: 7500, daysOffset: d, hour: 11,
        assignedStaff: staff4, resourceIds: [resOscar], flowType: 'check_in_out', color: '#00BCD4',
        startTime: '11:00', endTime: '12:00',
      }))
    }
    for (let d = -18; d <= -1; d += 6) {
      pastBookings.push(createBooking({
        userId: client6, companyId: c2, serviceId: svcYoga, serviceName: 'Yoga Class',
        servicePricing: 2000, totalPrice: 2000, daysOffset: d, hour: 7,
        assignedStaff: staff5, resourceIds: [resPenny], flowType: 'check_in_out', color: '#8BC34A',
        startTime: '07:00', endTime: '08:00',
      }))
    }

    await Promise.all(pastBookings)

    // ── TODAY'S BOOKINGS ─────────────────────────────────────────────
    const todayBookings = []

    // Morning walk — client 1
    todayBookings.push(createBooking({
      userId: client1, companyId: c1, serviceId: svcWalk, serviceName: 'Dog Walking',
      servicePricing: 1500, totalPrice: 2800, daysOffset: 0, hour: 8,
      assignedStaff: staff1, resourceIds: [resMax, resBella], flowType: 'pickup_first', color: '#4CAF50',
      startTime: '08:00', endTime: '09:00', sessionStatus: 'completed',
    }))

    // Morning walk — client 4
    todayBookings.push(createBooking({
      userId: client4, companyId: c1, serviceId: svcWalk, serviceName: 'Dog Walking',
      servicePricing: 1500, totalPrice: 2800, daysOffset: 0, hour: 8,
      assignedStaff: staff1, resourceIds: [resMilo, resCoco], flowType: 'pickup_first', color: '#4CAF50',
      startTime: '08:00', endTime: '09:00', sessionStatus: 'completed',
    }))

    // Daycare — client 2 (in progress)
    todayBookings.push(createBooking({
      userId: client2, companyId: c1, serviceId: svcDaycare, serviceName: 'Daycare',
      servicePricing: 3500, totalPrice: 3500, daysOffset: 0, hour: 7,
      assignedStaff: staff2, resourceIds: [resCharlie], flowType: 'drop_off_first', color: '#2196F3',
      startTime: '07:30', endTime: '18:00', sessionStatus: 'in_progress',
    }))

    // Grooming — client 3 (scheduled for this afternoon)
    todayBookings.push(createBooking({
      userId: client3, companyId: c1, serviceId: svcGrooming, serviceName: 'Grooming',
      servicePricing: 4000, totalPrice: 8000, daysOffset: 0, hour: 14,
      assignedStaff: staff3, resourceIds: [resLuna, resDaisy], flowType: 'drop_off_first', color: '#FF9800',
      startTime: '14:00', endTime: '15:30', sessionStatus: 'scheduled',
    }))

    // Training — client 4 (scheduled for this afternoon)
    todayBookings.push(createBooking({
      userId: client4, companyId: c1, serviceId: svcTraining, serviceName: 'Training Session',
      servicePricing: 6000, totalPrice: 6000, daysOffset: 0, hour: 16,
      assignedStaff: staff2, resourceIds: [resMilo], flowType: 'check_in_out', color: '#F44336',
      startTime: '16:00', endTime: '17:00', sessionStatus: 'scheduled',
    }))

    // Boarding check-in today — client 1 (multi-day)
    todayBookings.push(createBooking({
      userId: client1, companyId: c1, serviceId: svcBoarding, serviceName: 'Overnight Boarding',
      servicePricing: 5000, totalPrice: 10000, daysOffset: 0, hour: 17,
      assignedStaff: staff1, resourceIds: [resMax], flowType: 'check_in_out', color: '#9C27B0',
      startTime: '17:00', endTime: '10:00', sessionStatus: 'in_progress',
      comment: '2-night stay, pickup on day+2',
    }))

    // Company 2 — today
    todayBookings.push(createBooking({
      userId: client5, companyId: c2, serviceId: svcMassage, serviceName: 'Deep Tissue Massage',
      servicePricing: 7500, totalPrice: 7500, daysOffset: 0, hour: 10,
      assignedStaff: staff4, resourceIds: [resOscar], flowType: 'check_in_out', color: '#00BCD4',
      startTime: '10:00', endTime: '11:00', sessionStatus: 'in_progress',
    }))
    todayBookings.push(createBooking({
      userId: client6, companyId: c2, serviceId: svcYoga, serviceName: 'Yoga Class',
      servicePricing: 2000, totalPrice: 2000, daysOffset: 0, hour: 7,
      assignedStaff: staff5, resourceIds: [resPenny], flowType: 'check_in_out', color: '#8BC34A',
      startTime: '07:00', endTime: '08:00', sessionStatus: 'completed',
    }))
    todayBookings.push(createBooking({
      userId: client5, companyId: c2, serviceId: svcPersonal, serviceName: 'Personal Training',
      servicePricing: 5000, totalPrice: 5000, daysOffset: 0, hour: 15,
      assignedStaff: staff4, resourceIds: [resOscar], flowType: 'check_in_out', color: '#FF5722',
      startTime: '15:00', endTime: '16:00', sessionStatus: 'scheduled',
    }))
    todayBookings.push(createBooking({
      userId: client1, companyId: c2, serviceId: svcFacial, serviceName: 'Facial Treatment',
      servicePricing: 6500, totalPrice: 6500, daysOffset: 0, hour: 13,
      assignedStaff: staff5, resourceIds: [resFionaC2], flowType: 'check_in_out', color: '#E040FB',
      startTime: '13:00', endTime: '14:00', sessionStatus: 'scheduled',
    }))

    await Promise.all(todayBookings)

    // ── FUTURE BOOKINGS ──────────────────────────────────────────────
    const futureBookings = []

    // Client 1 — regular walks for the next 3 weeks
    for (let d = 1; d <= 21; d += 3) {
      futureBookings.push(createBooking({
        userId: client1, companyId: c1, serviceId: svcWalk, serviceName: 'Dog Walking',
        servicePricing: 1500, totalPrice: 2800, daysOffset: d, hour: 8,
        assignedStaff: staff1, resourceIds: [resMax, resBella], flowType: 'pickup_first', color: '#4CAF50',
        startTime: '08:00', endTime: '09:00',
      }))
    }

    // Client 2 — daycare next 2 weeks
    for (let d = 2; d <= 14; d += 4) {
      futureBookings.push(createBooking({
        userId: client2, companyId: c1, serviceId: svcDaycare, serviceName: 'Daycare',
        servicePricing: 3500, totalPrice: 3500, daysOffset: d, hour: 7,
        assignedStaff: staff2, resourceIds: [resCharlie], flowType: 'drop_off_first', color: '#2196F3',
        startTime: '07:30', endTime: '18:00',
      }))
    }

    // Client 3 — grooming in 5 days
    futureBookings.push(createBooking({
      userId: client3, companyId: c1, serviceId: svcGrooming, serviceName: 'Grooming',
      servicePricing: 4000, totalPrice: 12000, daysOffset: 5, hour: 10,
      assignedStaff: staff3, resourceIds: [resLuna, resDaisy, resRocky], flowType: 'drop_off_first', color: '#FF9800',
      startTime: '10:00', endTime: '13:00', comment: 'Full groom for all three',
    }))

    // Client 4 — training next week
    futureBookings.push(createBooking({
      userId: client4, companyId: c1, serviceId: svcTraining, serviceName: 'Training Session',
      servicePricing: 6000, totalPrice: 6000, daysOffset: 7, hour: 14,
      assignedStaff: staff2, resourceIds: [resMilo], flowType: 'check_in_out', color: '#F44336',
      startTime: '14:00', endTime: '15:00',
    }))
    futureBookings.push(createBooking({
      userId: client4, companyId: c1, serviceId: svcTraining, serviceName: 'Training Session',
      servicePricing: 6000, totalPrice: 6000, daysOffset: 14, hour: 14,
      assignedStaff: staff2, resourceIds: [resMilo], flowType: 'check_in_out', color: '#F44336',
      startTime: '14:00', endTime: '15:00',
    }))

    // Client 3 — boarding in 10 days (5-night stay)
    futureBookings.push(createBooking({
      userId: client3, companyId: c1, serviceId: svcBoarding, serviceName: 'Overnight Boarding',
      servicePricing: 5000, totalPrice: 25000, daysOffset: 10, hour: 15,
      assignedStaff: staff1, resourceIds: [resLuna, resDaisy, resRocky], flowType: 'check_in_out', color: '#9C27B0',
      startTime: '15:00', endTime: '10:00', comment: '5-night holiday boarding',
    }))

    // Puppy socialisation — client 4 in 3 days
    futureBookings.push(createBooking({
      userId: client4, companyId: c1, serviceId: svcPuppy, serviceName: 'Puppy Socialisation',
      servicePricing: 2000, totalPrice: 2000, daysOffset: 3, hour: 10,
      assignedStaff: staff3, resourceIds: [resCoco], flowType: 'drop_off_first', color: '#E91E63',
      startTime: '10:00', endTime: '12:00',
    }))

    // Client 1 — walk added manually by admin
    futureBookings.push(createBooking({
      userId: client1, companyId: c1, serviceId: svcWalk, serviceName: 'Dog Walking',
      servicePricing: 1500, totalPrice: 1500, daysOffset: 2, hour: 15,
      assignedStaff: staff2, resourceIds: [resMax], flowType: 'pickup_first', color: '#4CAF50',
      startTime: '15:00', endTime: '16:00', addedManually: true, bookedBy: admin1,
      comment: 'Extra afternoon walk requested by admin',
    }))

    // Company 2 future bookings
    for (let d = 1; d <= 14; d += 3) {
      futureBookings.push(createBooking({
        userId: client5, companyId: c2, serviceId: svcMassage, serviceName: 'Deep Tissue Massage',
        servicePricing: 7500, totalPrice: 7500, daysOffset: d, hour: 11,
        assignedStaff: staff4, resourceIds: [resOscar], flowType: 'check_in_out', color: '#00BCD4',
        startTime: '11:00', endTime: '12:00',
      }))
    }
    for (let d = 2; d <= 14; d += 4) {
      futureBookings.push(createBooking({
        userId: client6, companyId: c2, serviceId: svcYoga, serviceName: 'Yoga Class',
        servicePricing: 2000, totalPrice: 2000, daysOffset: d, hour: 7,
        assignedStaff: staff5, resourceIds: [resPenny], flowType: 'check_in_out', color: '#8BC34A',
        startTime: '07:00', endTime: '08:00',
      }))
    }
    futureBookings.push(createBooking({
      userId: client1, companyId: c2, serviceId: svcFacial, serviceName: 'Facial Treatment',
      servicePricing: 6500, totalPrice: 6500, daysOffset: 8, hour: 14,
      assignedStaff: staff5, resourceIds: [resFionaC2], flowType: 'check_in_out', color: '#E040FB',
      startTime: '14:00', endTime: '15:00',
    }))

    await Promise.all(futureBookings)

    // ════════════════════════════════════════════════════════════════════
    // 8. INVOICES
    // ════════════════════════════════════════════════════════════════════
    console.log('  Creating invoices...')

    // Paid invoice for client 1
    const [inv1] = await sql`
      INSERT INTO app.invoices (company_id, user_id, invoice_number, total, status, due_date, include_vat, tax_rate, notes)
      VALUES (${c1}, ${client1}, 'INV-2024-001', 14000, 'paid', NOW()::date - INTERVAL '7 days', TRUE, '20', 'Monthly dog walking invoice')
      RETURNING id
    `
    await sql`INSERT INTO app.invoice_items (invoice_id, description, amount) VALUES (${inv1.id}, 'Dog Walking x5 (Max & Bella)', 14000)`

    // Pending invoice for client 2
    const [inv2] = await sql`
      INSERT INTO app.invoices (company_id, user_id, invoice_number, total, status, due_date, include_vat, tax_rate)
      VALUES (${c1}, ${client2}, 'INV-2024-002', 14000, 'pending', NOW()::date + INTERVAL '7 days', TRUE, '20')
      RETURNING id
    `
    await sql`INSERT INTO app.invoice_items (invoice_id, description, amount) VALUES (${inv2.id}, 'Daycare x4 (Charlie)', 14000)`

    // Draft invoice for client 3
    const [inv3] = await sql`
      INSERT INTO app.invoices (company_id, user_id, invoice_number, total, status, due_date, notes)
      VALUES (${c1}, ${client3}, 'INV-2024-003', 19000, 'draft', NOW()::date + INTERVAL '14 days', 'Boarding + grooming')
      RETURNING id
    `
    await sql`INSERT INTO app.invoice_items (invoice_id, description, amount) VALUES (${inv3.id}, 'Overnight Boarding (3 dogs)', 15000)`
    await sql`INSERT INTO app.invoice_items (invoice_id, description, amount) VALUES (${inv3.id}, 'Grooming (Luna)', 4000)`

    // Company 2 invoice
    const [inv4] = await sql`
      INSERT INTO app.invoices (company_id, user_id, invoice_number, total, status, due_date)
      VALUES (${c2}, ${client5}, 'SR-2024-001', 30000, 'paid', NOW()::date - INTERVAL '3 days')
      RETURNING id
    `
    await sql`INSERT INTO app.invoice_items (invoice_id, description, amount) VALUES (${inv4.id}, 'Deep Tissue Massage x4', 30000)`

    // Overdue invoice
    const [inv5] = await sql`
      INSERT INTO app.invoices (company_id, user_id, invoice_number, total, status, due_date, notes)
      VALUES (${c1}, ${client4}, 'INV-2024-004', 12000, 'overdue', NOW()::date - INTERVAL '14 days', 'Training sessions — overdue')
      RETURNING id
    `
    await sql`INSERT INTO app.invoice_items (invoice_id, description, amount) VALUES (${inv5.id}, 'Training Session x2 (Milo)', 12000)`

    // ════════════════════════════════════════════════════════════════════
    // 9. BOOKING MANDATES (recurring bookings)
    // ════════════════════════════════════════════════════════════════════
    console.log('  Creating booking mandates...')

    await sql`
      INSERT INTO app.booking_mandates (company_id, user_id, service_id, resource_ids, schedule_type, schedule_config, start_date, end_date, payment_method, enabled)
      VALUES (${c1}, ${client1}, ${svcWalk}, ARRAY[${resMax}::uuid, ${resBella}::uuid], 'weekly',
              '{"daysOfWeek": [1, 3, 5]}'::jsonb,
              NOW()::date, NOW()::date + INTERVAL '3 months', 'PAY_UPON_BOOKING', TRUE)
    `
    await sql`
      INSERT INTO app.booking_mandates (company_id, user_id, service_id, resource_ids, schedule_type, schedule_config, start_date, end_date, payment_method, enabled)
      VALUES (${c1}, ${client2}, ${svcDaycare}, ARRAY[${resCharlie}::uuid], 'weekly',
              '{"daysOfWeek": [2, 4]}'::jsonb,
              NOW()::date, NOW()::date + INTERVAL '2 months', 'PAY_UPON_BOOKING', TRUE)
    `
    await sql`
      INSERT INTO app.booking_mandates (company_id, user_id, service_id, resource_ids, schedule_type, schedule_config, start_date, payment_method, enabled)
      VALUES (${c2}, ${client5}, ${svcMassage}, ARRAY[${resOscar}::uuid], 'weekly',
              '{"daysOfWeek": [3]}'::jsonb,
              NOW()::date, 'PAY_UPON_BOOKING', TRUE)
    `

    // ════════════════════════════════════════════════════════════════════
    // 10. CHAT MESSAGES (a few conversations)
    // ════════════════════════════════════════════════════════════════════
    console.log('  Creating chat messages...')

    // Client 1 <-> Admin 1 (company 1)
    await sql`INSERT INTO app.chat_messages (company_id, from_user_id, to_user_id, message, created_at)
      VALUES (${c1}, ${client1}, ${admin1}, 'Hi, can I book an extra walk for Max tomorrow?', NOW() - INTERVAL '2 days')`
    await sql`INSERT INTO app.chat_messages (company_id, from_user_id, to_user_id, message, created_at)
      VALUES (${c1}, ${admin1}, ${client1}, 'Of course! I''ve added it to the schedule. Charlie will pick him up at 3pm.', NOW() - INTERVAL '2 days' + INTERVAL '5 minutes')`
    await sql`INSERT INTO app.chat_messages (company_id, from_user_id, to_user_id, message, created_at)
      VALUES (${c1}, ${client1}, ${admin1}, 'Perfect, thank you!', NOW() - INTERVAL '2 days' + INTERVAL '10 minutes')`

    // Client 3 <-> Staff 3 (company 1)
    await sql`INSERT INTO app.chat_messages (company_id, from_user_id, to_user_id, message, created_at)
      VALUES (${c1}, ${client3}, ${staff3}, 'Luna needs a shorter cut this time please', NOW() - INTERVAL '1 day')`
    await sql`INSERT INTO app.chat_messages (company_id, from_user_id, to_user_id, message, created_at)
      VALUES (${c1}, ${staff3}, ${client3}, 'No problem! I''ll make a note for the appointment.', NOW() - INTERVAL '1 day' + INTERVAL '15 minutes')`

    // Support chat
    await sql`INSERT INTO app.chat_support_messages (company_id, from_user_id, message, is_from_support, created_at)
      VALUES (${c1}, ${client4}, 'I need to change my emergency contact details', FALSE, NOW() - INTERVAL '3 days')`
    await sql`INSERT INTO app.chat_support_messages (company_id, from_user_id, message, is_from_support, created_at)
      VALUES (${c1}, ${admin1}, 'Sure, you can update them in your profile settings, or I can do it for you. What are the new details?', TRUE, NOW() - INTERVAL '3 days' + INTERVAL '30 minutes')`

    // ════════════════════════════════════════════════════════════════════
    // 11. AUDIT LOG ENTRIES
    // ════════════════════════════════════════════════════════════════════
    console.log('  Creating audit log entries...')

    await sql`INSERT INTO events.audit_log (actor_id, action, target_type, target_id, details, created_at)
      VALUES (${admin1}, 'company.updated', 'company', ${c1}, '{"field": "chat_enabled", "old": false, "new": true}'::jsonb, NOW() - INTERVAL '15 days')`
    await sql`INSERT INTO events.audit_log (actor_id, action, target_type, target_id, details, created_at)
      VALUES (${admin1}, 'user.created', 'user', ${staff1}, '{"role": "staff"}'::jsonb, NOW() - INTERVAL '30 days')`
    await sql`INSERT INTO events.audit_log (actor_id, action, target_type, target_id, details, created_at)
      VALUES (${admin1}, 'user.created', 'user', ${client1}, '{"role": "client"}'::jsonb, NOW() - INTERVAL '28 days')`
    await sql`INSERT INTO events.audit_log (actor_id, action, target_type, target_id, details, created_at)
      VALUES (${admin1}, 'service.created', 'service', ${svcWalk}, '{"name": "Dog Walking"}'::jsonb, NOW() - INTERVAL '30 days')`
    await sql`INSERT INTO events.audit_log (actor_id, action, target_type, target_id, details, created_at)
      VALUES (${admin1}, 'booking.cancelled', 'booking', null, '{"reason": "rain"}'::jsonb, NOW() - INTERVAL '8 days')`
    await sql`INSERT INTO events.audit_log (actor_id, action, target_type, target_id, details, created_at)
      VALUES (${admin3}, 'company.created', 'company', ${c2}, '{"name": "Sunrise Wellness Studio"}'::jsonb, NOW() - INTERVAL '25 days')`
    await sql`INSERT INTO events.audit_log (actor_id, action, target_type, target_id, details, created_at)
      VALUES (${admin3}, 'invoice.paid', 'invoice', ${inv4.id}, '{"amount": 30000}'::jsonb, NOW() - INTERVAL '3 days')`

    // ════════════════════════════════════════════════════════════════════
    // 12. COMPANY SETTINGS
    // ════════════════════════════════════════════════════════════════════
    console.log('  Creating company settings...')

    await sql`INSERT INTO app.company_settings (company_id, key, value) VALUES (${c1}, 'timezone', '"Europe/London"'::jsonb)`
    await sql`INSERT INTO app.company_settings (company_id, key, value) VALUES (${c1}, 'currency', '"GBP"'::jsonb)`
    await sql`INSERT INTO app.company_settings (company_id, key, value) VALUES (${c1}, 'locale', '"en-GB"'::jsonb)`
    await sql`INSERT INTO app.company_settings (company_id, key, value) VALUES (${c1}, 'booking_confirmation_email', 'true'::jsonb)`
    await sql`INSERT INTO app.company_settings (company_id, key, value) VALUES (${c2}, 'timezone', '"Europe/London"'::jsonb)`
    await sql`INSERT INTO app.company_settings (company_id, key, value) VALUES (${c2}, 'currency', '"GBP"'::jsonb)`
    await sql`INSERT INTO app.company_settings (company_id, key, value) VALUES (${c2}, 'locale', '"en-GB"'::jsonb)`

    // ════════════════════════════════════════════════════════════════════
    // 13. ROUTES (company 1 — pickup_first services)
    // ════════════════════════════════════════════════════════════════════
    console.log('  Creating routes...')

    const [route1] = await sql`
      INSERT INTO app.routes (company_id, name, date, assigned_staff)
      VALUES (${c1}, 'Morning Walk Route', NOW()::date, ${staff1})
      RETURNING id
    `
    // We don't have real session IDs from today's walks easily here,
    // but we can create route stops with placeholder session references
    // (the schema has no FK to partitioned service_sessions)

    // ════════════════════════════════════════════════════════════════════
    // DONE
    // ════════════════════════════════════════════════════════════════════

    console.log('\n🌱 Seed complete!\n')
    console.log('  Companies:  2 (Happy Paws Pet Care, Sunrise Wellness Studio)')
    console.log('  Users:      17 (+ root super admin)')
    console.log('  Roles:      3 admins, 5 staff, 6 clients (1 cross-company), 3 guests')
    console.log('  Services:   10 (6 pet care + 4 wellness)')
    console.log('  Resources:  11 (8 pets + 3 person)')
    console.log('  Bookings:   ~70+ (past, today, future)')
    console.log('  Invoices:   5')
    console.log('  Mandates:   3 (recurring)')
    console.log('')
    console.log('  All users password: devpassword123')
    console.log('  Super admin:        root@localhost / ChangeMe100%')
    console.log('')

  } catch (err) {
    console.error('\n❌ Seed failed:', err.message)
    console.error(err)
    process.exitCode = 1
  } finally {
    await sql.end()
  }
}

seed()
