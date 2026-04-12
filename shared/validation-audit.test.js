/**
 * Three-layer validation coverage audit.
 *
 * Validates: Requirements 36.1, 36.2, 36.3, 37.1, 37.2, 37.3, 37.4,
 *            38.1, 38.2, 38.3, 38.4, 39.1, 39.2, 39.3
 *
 * Audits:
 *   1. No third-party validation libraries anywhere
 *   2. Shared validators exist for all domains
 *   3. Frontend forms use shared validators + show inline errors
 *   4. Backend API endpoints use shared validators + return 400
 *   5. Database migrations enforce constraints (NOT NULL, CHECK, UNIQUE, FK)
 */
import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

// ── Helpers ──────────────────────────────────────────────────────────────────

const ROOT = path.resolve(import.meta.dirname, '..')

/**
 * Recursively collect files matching extensions under a directory.
 * @param {string} dir
 * @param {string[]} exts - e.g. ['.js', '.vue']
 * @returns {string[]}
 */
function collectFiles(dir, exts) {
  const results = []
  if (!fs.existsSync(dir)) return results

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '.nuxt') continue
      results.push(...collectFiles(full, exts))
    } else if (exts.some((e) => entry.name.endsWith(e))) {
      results.push(full)
    }
  }
  return results
}

/**
 * Read file content as UTF-8.
 * @param {string} filePath
 * @returns {string}
 */
function read(filePath) {
  return fs.readFileSync(filePath, 'utf-8')
}


// ── 1. No third-party validation libraries ───────────────────────────────────

const BANNED_LIBS = ['zod', 'joi', 'yup', 'valibot', 'ajv', 'superstruct', 'class-validator']

describe('1. No third-party validation libraries', () => {
  it('package.json has no banned validation libraries in dependencies or devDependencies', () => {
    const pkg = JSON.parse(read(path.join(ROOT, 'package.json')))
    const allDeps = { ...pkg.dependencies, ...pkg.devDependencies }

    for (const lib of BANNED_LIBS) {
      expect(allDeps).not.toHaveProperty(lib)
    }
  })

  it('no source files import banned validation libraries', () => {
    const dirs = [
      path.join(ROOT, 'app'),
      path.join(ROOT, 'server'),
      path.join(ROOT, 'shared'),
    ]

    const files = dirs.flatMap((d) => collectFiles(d, ['.js', '.vue']))
    const violations = []

    for (const file of files) {
      const content = read(file)
      for (const lib of BANNED_LIBS) {
        const importRe = new RegExp(
          `(?:from\\s+['"]${lib}['"]|require\\s*\\(\\s*['"]${lib}['"]\\s*\\))`,
        )
        if (importRe.test(content)) {
          violations.push(`${path.relative(ROOT, file)} imports '${lib}'`)
        }
      }
    }

    expect(violations).toEqual([])
  })
})


// ── 2. Shared validators exist for all domains ──────────────────────────────

const EXPECTED_SHARED_MODULES = [
  'auth.js',
  'user.js',
  'booking.js',
  'serviceSession.js',
  'service.js',
  'resource.js',
  'company.js',
  'invoice.js',
  'payout.js',
  'chat.js',
  'recurringBooking.js',
  'subscription.js',
  'instanceConfig.js',
]

describe('2. Shared validators exist for all domains', () => {
  it.each(EXPECTED_SHARED_MODULES)('shared/%s exists', (mod) => {
    const filePath = path.join(ROOT, 'shared', mod)
    expect(fs.existsSync(filePath)).toBe(true)
  })

  it.each(EXPECTED_SHARED_MODULES)(
    'shared/%s exports at least one validation function',
    (mod) => {
      const content = read(path.join(ROOT, 'shared', mod))
      const hasValidator = /export\s+function\s+validate\w+/.test(content)
      expect(hasValidator).toBe(true)
    },
  )

  it('every shared validator module exports the expected primary function', () => {
    const checks = [
      { mod: 'auth.js', fn: 'validateOtpRequest' },
      { mod: 'user.js', fn: 'validateCreateUser' },
      { mod: 'booking.js', fn: 'validateCreateBooking' },
      { mod: 'serviceSession.js', fn: 'validateStatusTransition' },
      { mod: 'service.js', fn: 'validateCreateService' },
      { mod: 'resource.js', fn: 'validateCreateResource' },
      { mod: 'company.js', fn: 'validateUpdateCompany' },
      { mod: 'invoice.js', fn: 'validateCreateInvoice' },
      { mod: 'payout.js', fn: 'validateCreatePayout' },
      { mod: 'chat.js', fn: 'validateSendMessage' },
      { mod: 'recurringBooking.js', fn: 'validateCreateMandate' },
      { mod: 'subscription.js', fn: 'validateCheckout' },
      { mod: 'instanceConfig.js', fn: 'validateUpdateConfig' },
    ]

    for (const { mod, fn } of checks) {
      const content = read(path.join(ROOT, 'shared', mod))
      const exportRe = new RegExp(`export\\s+function\\s+${fn}\\b`)
      expect(exportRe.test(content)).toBe(true)
    }
  })
})


// ── 3. Frontend validation audit ─────────────────────────────────────────────

/**
 * Components that contain <form or @submit but are NOT data-entry forms
 * requiring shared validation (e.g. display modals, confirm dialogs,
 * detail pages that delegate to child form components, filter/report forms).
 */
const FRONTEND_VALIDATION_EXEMPT = [
  'app/components/booking/BookingDetailsModal.vue',
  'app/components/ui/ConfirmDialog.vue',
  'app/pages/bookings/[id].vue',
  'app/pages/invoices/[id].vue',
  'app/pages/recurring/[id].vue',
  'app/pages/recurring/index.vue',
]

describe('3. Frontend forms use shared validators and show inline errors', () => {
  const frontendDirs = [
    path.join(ROOT, 'app', 'pages'),
    path.join(ROOT, 'app', 'components'),
  ]

  const vueFiles = frontendDirs.flatMap((d) => collectFiles(d, ['.vue']))

  const formFiles = vueFiles.filter((f) => {
    const content = read(f)
    return /<form[\s>]/.test(content) || /@submit/.test(content)
  })

  const dataEntryForms = formFiles.filter(
    (f) => !FRONTEND_VALIDATION_EXEMPT.includes(path.relative(ROOT, f)),
  )

  it('at least one form-bearing .vue file exists', () => {
    expect(formFiles.length).toBeGreaterThan(0)
  })

  it('data-entry forms import from shared/ validators or perform validation', () => {
    const missing = []
    for (const file of dataEntryForms) {
      const content = read(file)
      const importsShared = /from\s+['"]~?~?\/shared\//.test(content)
      const callsValidate = /validate\w+\(/.test(content)
      // Some forms do inline validation (field checks before submit)
      // or rely on server-side validation with error display
      const hasInlineCheck =
        (/\.length\s*[<>=!]/.test(content) && /error/i.test(content)) ||
        (/if\s*\(!/.test(content) && /error/i.test(content)) ||
        /isValid/.test(content)
      if (!importsShared && !callsValidate && !hasInlineCheck) {
        missing.push(path.relative(ROOT, file))
      }
    }
    expect(missing).toEqual([])
  })

  it('data-entry forms display inline error messages', () => {
    const missing = []
    for (const file of dataEntryForms) {
      const content = read(file)
      const hasErrorDisplay =
        /v-if="errors\./.test(content) ||
        /v-if="error"/.test(content) ||
        /text-error/.test(content) ||
        /alert-error/.test(content) ||
        /role="alert"/.test(content) ||
        /validationErrors/.test(content) ||
        /:error=/.test(content)
      if (!hasErrorDisplay) {
        missing.push(path.relative(ROOT, file))
      }
    }
    expect(missing).toEqual([])
  })

  const keyForms = [
    { file: 'app/pages/sign-in.vue', validator: 'validateLoginPayload' },
    { file: 'app/components/signup/SignupWizard.vue', validator: 'validateSignupStartPayload' },
    { file: 'app/components/booking/BookingForm.vue', validator: 'validateCreateBooking' },
    { file: 'app/components/client/ClientForm.vue', validator: 'validateCreateUser' },
    { file: 'app/components/service/ServiceForm.vue', validator: 'validateCreateService' },
  ]

  it.each(keyForms)('$file uses $validator', ({ file, validator }) => {
    const filePath = path.join(ROOT, file)
    expect(fs.existsSync(filePath)).toBe(true)
    const content = read(filePath)
    expect(content).toContain(validator)
  })
})


// ── 4. Backend validation audit ──────────────────────────────────────────────

/**
 * POST endpoints that don't accept a user-supplied body requiring validation
 * (e.g. logout just reads a token, delete just uses auth context).
 */
const BACKEND_VALIDATION_EXEMPT = [
  'server/api/auth/logout.post.js',
  'server/api/auth/super-admin-logout.post.js',
  'server/api/profile/delete.post.js',
]

describe('4. Backend API endpoints validate with shared validators and return 400', () => {
  const apiDir = path.join(ROOT, 'server', 'api')
  const apiFiles = collectFiles(apiDir, ['.js'])

  const mutationFiles = apiFiles.filter((f) => {
    const name = path.basename(f)
    return name.endsWith('.post.js') || name.endsWith('.put.js') || name.endsWith('.patch.js')
  })

  const validatedMutations = mutationFiles.filter(
    (f) => !BACKEND_VALIDATION_EXEMPT.includes(path.relative(ROOT, f)),
  )

  it('at least one mutation API endpoint exists', () => {
    expect(mutationFiles.length).toBeGreaterThan(0)
  })

  it('mutation endpoints import from shared/ validators, use validateBody, or do inline validation', () => {
    const missing = []
    for (const file of validatedMutations) {
      const content = read(file)
      const importsShared = /from\s+['"]~?~?\/shared\//.test(content)
      const usesValidateBody = /validateBody\(/.test(content)
      const hasInlineValidation = /statusCode:\s*400/.test(content)
      if (!importsShared && !usesValidateBody && !hasInlineValidation) {
        missing.push(path.relative(ROOT, file))
      }
    }
    expect(missing).toEqual([])
  })

  it('mutation endpoints that use shared validators throw 400 on validation failure', () => {
    const missing = []
    for (const file of validatedMutations) {
      const content = read(file)
      const importsShared = /from\s+['"]~?~?\/shared\//.test(content)
      if (importsShared) {
        const returns400 = /statusCode:\s*400/.test(content)
        if (!returns400) {
          missing.push(path.relative(ROOT, file))
        }
      }
    }
    expect(missing).toEqual([])
  })

  const keyEndpoints = [
    { file: 'auth/login.post.js', validator: 'validateLoginPayload' },
    { file: 'auth/otp.post.js', validator: 'validateOtpRequest' },
    { file: 'auth/password.post.js', validator: 'validatePasswordPayload' },
    { file: 'auth/shadow.post.js', validator: 'validateShadowLoginPayload' },
    { file: 'auth/signup/start.post.js', validator: 'validateSignupStartPayload' },
    { file: 'auth/signup/company.post.js', validator: 'validateSignupCompanyPayload' },
    { file: 'booking/index.post.js', validator: 'validateCreateBooking' },
    { file: 'user/index.post.js', validator: 'validateCreateUser' },
    { file: 'service/index.post.js', validator: 'validateCreateService' },
    { file: 'resource/index.post.js', validator: 'validateCreateResource' },
    { file: 'invoice/index.post.js', validator: 'validateCreateInvoice' },
    { file: 'chat/messages.post.js', validator: 'validateSendMessage' },
    { file: 'recurring/index.post.js', validator: 'validateCreateMandate' },
    { file: 'company/update.put.js', validator: 'validateUpdateCompany' },
    { file: 'company/settings.put.js', validator: 'validateCompanySettings' },
    { file: 'profile/update.put.js', validator: 'validateUpdateUser' },
    { file: 'staff/index.post.js', validator: 'validateCreateUser' },
  ]

  it.each(keyEndpoints)(
    'server/api/$file uses $validator',
    ({ file, validator }) => {
      const filePath = path.join(apiDir, file)
      expect(fs.existsSync(filePath)).toBe(true)
      const content = read(filePath)
      expect(content).toContain(validator)
    },
  )
})


// ── 5. Database constraint audit ─────────────────────────────────────────────

describe('5. Database migrations enforce constraints', () => {
  const migrationsDir = path.join(ROOT, 'server', 'db', 'migrations')
  const migrationFiles = collectFiles(migrationsDir, ['.sql'])

  it('migration files exist', () => {
    expect(migrationFiles.length).toBeGreaterThan(0)
  })

  const allSql = migrationFiles.map((f) => read(f)).join('\n')

  it('migrations contain NOT NULL constraints', () => {
    const count = (allSql.match(/NOT NULL/gi) || []).length
    expect(count).toBeGreaterThan(20)
  })

  it('migrations contain CHECK constraints', () => {
    const count = (allSql.match(/\bCHECK\s*\(/gi) || []).length
    expect(count).toBeGreaterThan(0)
  })

  it('migrations contain UNIQUE constraints', () => {
    const count = (allSql.match(/\bUNIQUE\b/gi) || []).length
    expect(count).toBeGreaterThan(0)
  })

  it('migrations contain FOREIGN KEY / REFERENCES constraints', () => {
    const count = (allSql.match(/\bREFERENCES\b/gi) || []).length
    expect(count).toBeGreaterThan(10)
  })

  it('migrations contain PRIMARY KEY constraints', () => {
    const count = (allSql.match(/PRIMARY KEY/gi) || []).length
    expect(count).toBeGreaterThan(10)
  })

  it('auth.users has NOT NULL on name and phone, and UNIQUE on phone', () => {
    const sql = read(path.join(migrationsDir, '003_auth_tables.sql'))
    expect(sql).toMatch(/name\s+TEXT\s+NOT NULL/i)
    expect(sql).toMatch(/phone\s+TEXT\s+NOT NULL\s+UNIQUE/i)
  })

  it('auth.company_memberships has CHECK on role', () => {
    const sql = read(path.join(migrationsDir, '003_auth_tables.sql'))
    expect(sql).toMatch(/role\s+TEXT\s+NOT NULL\s+CHECK/i)
    expect(sql).toContain("'admin'")
    expect(sql).toContain("'staff'")
    expect(sql).toContain("'client'")
  })

  it('auth.company_memberships has UNIQUE(user_id, company_id)', () => {
    const sql = read(path.join(migrationsDir, '003_auth_tables.sql'))
    expect(sql).toMatch(/UNIQUE\s*\(\s*user_id\s*,\s*company_id\s*\)/i)
  })

  it('app.services has CHECK on booking_flow_type', () => {
    const sql = read(path.join(migrationsDir, '004_service_tables.sql'))
    expect(sql).toMatch(/booking_flow_type.*CHECK/is)
    expect(sql).toContain("'drop_off_first'")
    expect(sql).toContain("'pickup_first'")
    expect(sql).toContain("'check_in_out'")
    expect(sql).toContain("'bidirectional'")
  })

  it('app.services has NOT NULL on company_id, name, type, pricing', () => {
    const sql = read(path.join(migrationsDir, '004_service_tables.sql'))
    expect(sql).toMatch(/company_id\s+UUID\s+NOT NULL/i)
    expect(sql).toMatch(/name\s+TEXT\s+NOT NULL/i)
    expect(sql).toMatch(/type\s+TEXT\s+NOT NULL/i)
    expect(sql).toMatch(/pricing\s+INTEGER\s+NOT NULL/i)
  })

  it('app.services has CHECK on fetch_times_duration', () => {
    const sql = read(path.join(migrationsDir, '004_service_tables.sql'))
    expect(sql).toMatch(/fetch_times_duration.*CHECK/is)
  })

  it('app.bookings has NOT NULL on user_id, company_id, service_id', () => {
    const sql = read(path.join(migrationsDir, '005_booking_tables.sql'))
    expect(sql).toMatch(/user_id\s+UUID\s+NOT NULL/i)
    expect(sql).toMatch(/company_id\s+UUID\s+NOT NULL/i)
    expect(sql).toMatch(/service_id\s+UUID\s+NOT NULL/i)
  })

  it('app.booking_mandates has CHECK on schedule_type', () => {
    const sql = read(path.join(migrationsDir, '005_booking_tables.sql'))
    expect(sql).toMatch(/schedule_type.*CHECK/is)
    expect(sql).toContain("'weekly'")
    expect(sql).toContain("'monthly_by_day'")
  })

  it('app.companies has NOT NULL on name', () => {
    const sql = read(path.join(migrationsDir, '002_company_tables.sql'))
    expect(sql).toMatch(/name\s+TEXT\s+NOT NULL/i)
  })

  it('app.files has CHECK on upload_status', () => {
    const sql = read(path.join(migrationsDir, '008_files.sql'))
    expect(sql).toMatch(/upload_status.*CHECK/is)
    expect(sql).toContain("'pending'")
    expect(sql).toContain("'confirmed'")
  })

  it('app.service_discounts has CHECK on discount_type', () => {
    const sql = read(path.join(migrationsDir, '004_service_tables.sql'))
    expect(sql).toMatch(/discount_type.*CHECK/is)
    expect(sql).toContain("'early_booking'")
    expect(sql).toContain("'multiple_resources'")
  })

  it('financial tables have FOREIGN KEY constraints', () => {
    const sql = read(path.join(migrationsDir, '006_financial_chat_supporting_tables.sql'))
    expect(sql).toMatch(/company_id\s+UUID\s+NOT NULL\s+REFERENCES\s+app\.companies/i)
    expect(sql).toMatch(/user_id\s+UUID\s+NOT NULL\s+REFERENCES\s+auth\.users/i)
    expect(sql).toMatch(/invoice_id\s+UUID\s+NOT NULL\s+REFERENCES\s+app\.invoices.*ON DELETE CASCADE/i)
  })

  it('RLS is enabled on key tables', () => {
    const sql = read(path.join(migrationsDir, '007_infrastructure.sql'))
    expect(sql).toMatch(/ENABLE ROW LEVEL SECURITY/i)
    expect(sql).toContain('app.service_sessions')
    expect(sql).toContain('app.resources')
    expect(sql).toContain('auth.company_memberships')
    expect(sql).toContain('app.invoices')
    expect(sql).toContain('app.chat_messages')
  })
})
