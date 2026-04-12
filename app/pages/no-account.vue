<template>
  <div class="min-h-[80vh] flex items-center justify-center p-4">
    <div class="card bg-base-100 shadow-xl max-w-md w-full">
      <div class="card-body items-center text-center">
        <Icon name="heroicons:user-minus" class="w-16 h-16 text-warning mb-2" />
        <h1 class="card-title text-2xl">{{ $t('noAccount.title') }}</h1>
        <p class="text-base-content/70">
          {{ $t('noAccount.description') }}
        </p>
        <div class="card-actions mt-4 flex-col sm:flex-row gap-2">
          <NuxtLink to="/sign-up" class="btn btn-primary">
            {{ $t('noAccount.signUp') }}
          </NuxtLink>
          <NuxtLink to="/sign-in" class="btn btn-outline">
            {{ $t('noAccount.signIn') }}
          </NuxtLink>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
definePageMeta({
  layout: 'public',
})
</script>
