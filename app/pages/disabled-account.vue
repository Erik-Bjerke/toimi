<template>
  <div class="min-h-[80vh] flex items-center justify-center p-4">
    <div class="card bg-base-100 shadow-xl max-w-md w-full">
      <div class="card-body items-center text-center">
        <Icon name="heroicons:no-symbol" class="w-16 h-16 text-error mb-2" />
        <h1 class="card-title text-2xl">{{ $t('disabledAccount.title') }}</h1>
        <p class="text-base-content/70">
          {{ $t('disabledAccount.description') }}
        </p>
        <div class="card-actions mt-4">
          <NuxtLink to="/contact" class="btn btn-primary">
            {{ $t('disabledAccount.contactSupport') }}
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
