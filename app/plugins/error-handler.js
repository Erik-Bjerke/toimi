export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.config.errorHandler = (error, instance, info) => {
    console.error('Global error:', error, info)
  }

  nuxtApp.hook('vue:error', (error, instance, info) => {
    console.error('Vue error:', error, info)
  })

  nuxtApp.hook('app:error', (error) => {
    if (error?.statusCode === 401) {
      navigateTo('/sign-in')
    }
  })
})
