// https://nuxt.com/docs/api/configuration/nuxt-config
import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },

  future: {
    compatibilityVersion: 4
  },

  modules: [
    '@nuxt/icon',
    '@nuxt/fonts',
    '@nuxtjs/i18n',
    '@vueuse/nuxt',
    '@nuxt/image',
    '@vite-pwa/nuxt'
  ],

  css: ['~/assets/css/main.css'],

  vite: {
    plugins: [
      tailwindcss(),
      {
        name: 'suppress-sourcemap-warnings',
        apply: 'build',
        config(config) {
          if (!config.build) config.build = {}
          if (!config.build.rollupOptions) config.build.rollupOptions = {}
          const existingOnwarn = config.build.rollupOptions.onwarn
          config.build.rollupOptions.onwarn = (warning, defaultHandler) => {
            if (warning.message?.includes('Sourcemap is likely to be incorrect')) return
            if (existingOnwarn) return existingOnwarn(warning, defaultHandler)
            defaultHandler(warning)
          }
        },
      },
    ],
    css: {
      devSourcemap: true,
    },
  },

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
      {
        code: 'es-ES',
        language: 'es-ES',
        name: 'Español (España)',
        dir: 'ltr',
        file: 'es-ES.json'
      },
    ]
  },

  nitro: {
    rollupConfig: {
      // Payment gateway SDKs are loaded dynamically at runtime by gateway modules.
      // They must not be bundled by Rollup — keep them as external dependencies.
      external: ['stripe', '@mollie/api-client', 'nodemailer'],
    },
  },

  image: {
    quality: 80,
    format: ['webp', 'avif'],
    screens: {
      xs: 320,
      sm: 640,
      md: 768,
      lg: 1024,
      xl: 1280,
    },
  },

  ssr: false
})
