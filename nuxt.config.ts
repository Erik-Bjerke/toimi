// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },

  modules: [
    '@nuxt/icon',
    '@nuxt/fonts',
    '@nuxtjs/i18n',
    '@nuxtjs/tailwindcss'
  ],
  i18n: {
    defaultLocale: 'en-GB',
    strategy: 'no_prefix',
    detectBrowserLanguage: {
      useCookie: true,
      cookieKey: 'i18n_redirected',
      redirectOn: 'root'
    },
    locales: [
      {
        code: 'en-GB',
        language: 'en-GB',
        name: 'English (UK)',
        dir: 'ltr',
        file: 'en-GB.json'
      },
      // {
      //   code: 'es-ES',
      //   language: 'es-ES',
      //   name: 'Español (España)',
      //   dir: 'ltr',
      //   file: 'es-ES.json'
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