/**
 * Capacitor compatibility audit tests.
 *
 * Verifies the Nuxt app is structured as a pure client-side SPA
 * compatible with Capacitor for future native mobile builds.
 *
 * Validates: Requirements 1.5, 1.13, 1.14, 19.4, 26.1, 26.5, 26.6
 */
import { describe, it, expect } from 'vitest'
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..')

/**
 * Recursively collect files matching a pattern.
 * @param {string} dir
 * @param {RegExp} pattern
 * @returns {string[]}
 */
function collectFiles(dir, pattern) {
  const results = []
  if (!existsSync(dir)) return results
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (entry === 'node_modules' || entry === '.nuxt' || entry === '.output') continue
    const stat = statSync(full)
    if (stat.isDirectory()) {
      results.push(...collectFiles(full, pattern))
    } else if (pattern.test(entry)) {
      results.push(full)
    }
  }
  return results
}

// ─── 1. nuxt.config.ts audit ───────────────────────────────────────────────

describe('nuxt.config.ts — SPA enforcement', () => {
  const configPath = join(ROOT, 'nuxt.config.ts')
  const configContent = readFileSync(configPath, 'utf-8')

  it('has ssr: false set', () => {
    // Match `ssr: false` (possibly with quotes around false)
    expect(configContent).toMatch(/ssr\s*:\s*false/)
  })

  it('does not set ssr to true or hybrid', () => {
    // Ensure no `ssr: true` or `ssr: 'hybrid'` or `ssr: "hybrid"`
    expect(configContent).not.toMatch(/ssr\s*:\s*true/)
    expect(configContent).not.toMatch(/ssr\s*:\s*['"]hybrid['"]/)
  })

  it('does not configure nitro.prerender.routes', () => {
    expect(configContent).not.toMatch(/prerender\s*:\s*\{/)
    expect(configContent).not.toMatch(/prerender\s*:/)
  })

  it('does not configure routeRules with prerender or ssr options', () => {
    expect(configContent).not.toMatch(/routeRules\s*:/)
  })
})

// ─── 2. Composables — $fetch / useFetch usage ──────────────────────────────

describe('Composables — API communication uses $fetch or useFetch', () => {
  const composablesDir = join(ROOT, 'app', 'composables')
  const composableFiles = collectFiles(composablesDir, /\.js$/)
    .filter((f) => !f.endsWith('.test.js') && !f.endsWith('.spec.js'))

  it('found composable files to audit', () => {
    expect(composableFiles.length).toBeGreaterThan(0)
  })

  it.each(
    composableFiles.map((f) => [f.replace(ROOT + '/', ''), f])
  )('%s does not use hardcoded fetch URLs', (_label, filePath) => {
    const content = readFileSync(filePath, 'utf-8')

    // Skip files that don't make API calls
    if (!content.includes('fetch') && !content.includes('$fetch') && !content.includes('useFetch')) {
      return
    }

    // Look for bare `fetch(` calls with hardcoded http(s) URLs — these bypass Nuxt's
    // configurable base URL and would break in Capacitor.
    // Allow: $fetch, useFetch, fetch(uploadUrl) (presigned URL pattern in useFiles)
    const lines = content.split('\n')
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      // Skip comments
      if (line.trim().startsWith('//') || line.trim().startsWith('*')) continue

      // Flag: bare fetch() with hardcoded absolute URL
      if (/\bfetch\s*\(\s*['"`]https?:\/\//.test(line)) {
        // This is a hardcoded URL in a fetch call — not Capacitor-compatible
        expect.fail(
          `Line ${i + 1}: Uses fetch() with hardcoded URL. Use $fetch with relative paths instead.`
        )
      }
    }
  })

  it.each(
    composableFiles.map((f) => [f.replace(ROOT + '/', ''), f])
  )('%s uses $fetch or useFetch for API calls (not bare fetch with /api/)', (_label, filePath) => {
    const content = readFileSync(filePath, 'utf-8')
    const lines = content.split('\n')

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      if (line.trim().startsWith('//') || line.trim().startsWith('*')) continue

      // Flag: bare `fetch('/api/...)` instead of `$fetch('/api/...')`
      // Negative lookbehind for $ to exclude $fetch
      if (/(?<!\$)\bfetch\s*\(\s*['"`]\/api\//.test(line)) {
        expect.fail(
          `Line ${i + 1}: Uses bare fetch() for /api/ call. Use $fetch for Capacitor-compatible base URL support.`
        )
      }
    }
  })
})

// ─── 3. PWA plugin — feature detection ─────────────────────────────────────

describe('PWA plugin — feature detection and SSR independence', () => {
  const pwaPath = join(ROOT, 'app', 'plugins', 'pwa.client.js')
  const pwaContent = readFileSync(pwaPath, 'utf-8')

  it('uses feature detection for serviceWorker', () => {
    expect(pwaContent).toMatch(/['"]serviceWorker['"]\s+in\s+navigator/)
  })

  it('is a client-only plugin (.client.js suffix)', () => {
    expect(pwaPath).toMatch(/\.client\.js$/)
  })

  it('does not reference server-side APIs', () => {
    expect(pwaContent).not.toMatch(/useRequestHeaders/)
    expect(pwaContent).not.toMatch(/useRequestEvent/)
    expect(pwaContent).not.toMatch(/useRequestURL/)
  })
})

// ─── 4. manifest.json — required PWA fields ────────────────────────────────

describe('manifest.json — required PWA fields', () => {
  const manifestPath = join(ROOT, 'public', 'manifest.json')
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8'))

  it('has name field', () => {
    expect(manifest).toHaveProperty('name')
    expect(typeof manifest.name).toBe('string')
    expect(manifest.name.length).toBeGreaterThan(0)
  })

  it('has icons array with at least one entry', () => {
    expect(manifest).toHaveProperty('icons')
    expect(Array.isArray(manifest.icons)).toBe(true)
    expect(manifest.icons.length).toBeGreaterThan(0)
  })

  it('has start_url field', () => {
    expect(manifest).toHaveProperty('start_url')
    expect(typeof manifest.start_url).toBe('string')
  })

  it('has display field set to standalone or fullscreen', () => {
    expect(manifest).toHaveProperty('display')
    expect(['standalone', 'fullscreen']).toContain(manifest.display)
  })

  it('does not reference SSR-dependent paths', () => {
    const raw = JSON.stringify(manifest)
    expect(raw).not.toMatch(/\/_nuxt\//)
    expect(raw).not.toMatch(/\/server\//)
  })
})

// ─── 5. Vue files — no server-only APIs ─────────────────────────────────────

describe('Vue files — no server-only APIs that break Capacitor', () => {
  const appDir = join(ROOT, 'app')
  const vueFiles = collectFiles(appDir, /\.vue$/)

  it('found Vue files to audit', () => {
    expect(vueFiles.length).toBeGreaterThan(0)
  })

  const serverOnlyAPIs = [
    'useRequestHeaders',
    'useRequestEvent',
    'useRequestURL',
    'useRequestFetch',
    'setResponseStatus',
    'setResponseHeader',
    'getRequestHeader',
  ]

  it.each(
    vueFiles.map((f) => [f.replace(ROOT + '/', ''), f])
  )('%s does not use server-only Nuxt APIs', (_label, filePath) => {
    const content = readFileSync(filePath, 'utf-8')
    for (const api of serverOnlyAPIs) {
      if (content.includes(api)) {
        expect.fail(
          `Uses server-only API "${api}" which is unavailable in Capacitor SPA mode.`
        )
      }
    }
  })
})

// ─── 6. Vue pages — no SSR-enabling definePageMeta ──────────────────────────

describe('Vue pages — no SSR-enabling page meta', () => {
  const pagesDir = join(ROOT, 'app', 'pages')
  const pageFiles = collectFiles(pagesDir, /\.vue$/)

  it('found page files to audit', () => {
    expect(pageFiles.length).toBeGreaterThan(0)
  })

  it.each(
    pageFiles.map((f) => [f.replace(ROOT + '/', ''), f])
  )('%s does not enable SSR via definePageMeta', (_label, filePath) => {
    const content = readFileSync(filePath, 'utf-8')

    // Check for definePageMeta with ssr: true
    if (/definePageMeta\s*\(\s*\{[^}]*ssr\s*:\s*true/.test(content)) {
      expect.fail('Uses definePageMeta({ ssr: true }) which conflicts with SPA mode.')
    }

    // Check for definePageMeta with prerender: true
    if (/definePageMeta\s*\(\s*\{[^}]*prerender\s*:\s*true/.test(content)) {
      expect.fail('Uses definePageMeta({ prerender: true }) which conflicts with SPA mode.')
    }
  })
})

// ─── 7. Push notifications — Capacitor compatibility ────────────────────────

describe('Push notifications — Capacitor compatibility', () => {
  const notifPath = join(ROOT, 'app', 'composables', 'useNotifications.js')
  const notifContent = readFileSync(notifPath, 'utf-8')

  it('checks for Capacitor PushNotifications plugin', () => {
    expect(notifContent).toMatch(/Capacitor/)
    expect(notifContent).toMatch(/PushNotifications/)
  })

  it('uses feature detection before accessing web Push API', () => {
    // Should check for serviceWorker and PushManager before using them
    expect(notifContent).toMatch(/['"]serviceWorker['"]\s+in\s+navigator/)
    expect(notifContent).toMatch(/PushManager/)
  })

  it('registers Capacitor push notification listeners', () => {
    expect(notifContent).toMatch(/addListener\s*\(\s*['"]registration['"]/)
    expect(notifContent).toMatch(/addListener\s*\(\s*['"]pushNotificationReceived['"]/)
    expect(notifContent).toMatch(/addListener\s*\(\s*['"]pushNotificationActionPerformed['"]/)
  })

  it('uses $fetch for push token registration (not bare fetch)', () => {
    const lines = notifContent.split('\n')
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      if (line.trim().startsWith('//') || line.trim().startsWith('*')) continue
      if (/(?<!\$)\bfetch\s*\(\s*['"`]\/api\/push/.test(line)) {
        expect.fail(
          `Line ${i + 1}: Uses bare fetch() for push API. Use $fetch for Capacitor compatibility.`
        )
      }
    }
  })

  it('handles Capacitor registration errors', () => {
    expect(notifContent).toMatch(/addListener\s*\(\s*['"]registrationError['"]/)
  })
})
