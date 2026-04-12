<template>
  <div class="min-h-[80vh] flex items-center justify-center p-4">
    <div class="max-w-lg w-full text-center">
      <h1 class="text-4xl sm:text-5xl font-bold mb-4">
        {{ $t('index.welcome.title') }}
      </h1>
      <p class="text-base-content/60 text-lg mb-8">
        {{ $t('index.welcome.subtitle') }}
      </p>

      <!-- Feature highlights -->
      <div class="grid gap-3 mb-8 text-left">
        <div class="flex items-center gap-3 bg-base-200 rounded-lg p-3">
          <Icon name="heroicons:calendar-days" class="w-6 h-6 text-primary shrink-0" />
          <span class="text-sm">{{ $t('index.welcome.features.bookings') }}</span>
        </div>
        <div class="flex items-center gap-3 bg-base-200 rounded-lg p-3">
          <Icon name="heroicons:users" class="w-6 h-6 text-primary shrink-0" />
          <span class="text-sm">{{ $t('index.welcome.features.clients') }}</span>
        </div>
        <div class="flex items-center gap-3 bg-base-200 rounded-lg p-3">
          <Icon name="heroicons:document-text" class="w-6 h-6 text-primary shrink-0" />
          <span class="text-sm">{{ $t('index.welcome.features.invoicing') }}</span>
        </div>
      </div>

      <!-- CTA buttons -->
      <div class="flex flex-col sm:flex-row gap-3 justify-center">
        <NuxtLink to="/sign-in" class="btn btn-primary">
          {{ $t('index.welcome.signIn') }}
        </NuxtLink>
        <NuxtLink to="/sign-up" class="btn btn-outline">
          {{ $t('index.welcome.signUp') }}
        </NuxtLink>
      </div>
    </div>
  </div>
</template>

<script setup>
definePageMeta({
  layout: 'public',
  middleware: defineNuxtRouteMiddleware(async () => {
    const { isAuthenticated, init, initialized } = useAuth()

    if (!initialized.value) {
      await init()
    }

    if (isAuthenticated.value) {
      return navigateTo('/bookings')
    }
  }),
})
</script>
