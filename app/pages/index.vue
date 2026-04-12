<template>
  <div class="min-h-[80vh] flex items-center justify-center p-6">
    <div class="max-w-md w-full text-center">
      <div class="mb-8">
        <div class="w-16 h-16 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto mb-4">
          <Icon name="heroicons:calendar-days" class="w-8 h-8" />
        </div>
        <h1 class="text-3xl font-bold tracking-tight mb-2">
          {{ $t('index.welcome.title') }}
        </h1>
        <p class="text-base-content/50 text-sm leading-relaxed">
          {{ $t('index.welcome.subtitle') }}
        </p>
      </div>

      <!-- Feature highlights -->
      <div class="grid gap-2 mb-8 text-left">
        <div class="flex items-center gap-3 bg-base-100 rounded-xl p-3.5 shadow-sm border border-base-200">
          <div class="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Icon name="heroicons:calendar-days" class="w-4.5 h-4.5" />
          </div>
          <span class="text-sm text-base-content/70">{{ $t('index.welcome.features.bookings') }}</span>
        </div>
        <div class="flex items-center gap-3 bg-base-100 rounded-xl p-3.5 shadow-sm border border-base-200">
          <div class="w-9 h-9 rounded-lg bg-secondary/10 text-secondary flex items-center justify-center shrink-0">
            <Icon name="heroicons:users" class="w-4.5 h-4.5" />
          </div>
          <span class="text-sm text-base-content/70">{{ $t('index.welcome.features.clients') }}</span>
        </div>
        <div class="flex items-center gap-3 bg-base-100 rounded-xl p-3.5 shadow-sm border border-base-200">
          <div class="w-9 h-9 rounded-lg bg-accent/10 text-accent flex items-center justify-center shrink-0">
            <Icon name="heroicons:document-text" class="w-4.5 h-4.5" />
          </div>
          <span class="text-sm text-base-content/70">{{ $t('index.welcome.features.invoicing') }}</span>
        </div>
      </div>

      <!-- CTA buttons -->
      <div class="flex flex-col gap-2.5">
        <NuxtLink to="/sign-in" class="btn btn-primary w-full">
          {{ $t('index.welcome.signIn') }}
        </NuxtLink>
        <NuxtLink to="/sign-up" class="btn btn-ghost w-full">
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
