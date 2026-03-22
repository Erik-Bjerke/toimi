// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },

  modules: [
    '@nuxt/icon',
    '@nuxt/fonts',
    'nuxt-i18n-micro',
    '@nuxtjs/tailwindcss'
  ],
  i18n: {
    translationDir: 'locales',
    defaultLocale: 'en-GB',
    meta: false,
    strategy: 'no_prefix',
    autoDetectLanguage: true,
    redirects: false,
    locales: [
      {
        code: 'en-GB',
        iso: 'en-GB',
        name: 'English (UK)',
        dir: 'ltr'
      },
      // {
      //   code: 'es-ES',
      //   iso: 'es-ES',
      //   name: 'Español (España)',
      //  dir: 'ltr'
      // },
    ]
  },
  nitro: {
    prerender: {
      routes: ['/']
    }
  },
  ssr: true // This is needed for proper pre-render without losing SEO benefits
})