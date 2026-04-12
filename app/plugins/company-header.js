/**
 * Nuxt plugin that attaches the `x-company-id` header to every internal
 * $fetch / useFetch request so the server auth middleware can resolve
 * the active company membership.
 */
export default defineNuxtPlugin(() => {
  const activeMembership = useState('active-membership')

  globalThis.$fetch = globalThis.$fetch.create({
    onRequest({ options }) {
      const companyId = activeMembership.value?.company_id
      if (!companyId) return

      const headers = new Headers(options.headers || {})
      headers.set('x-company-id', companyId)
      options.headers = headers
    },
  })
})
