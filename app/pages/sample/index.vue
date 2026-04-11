<template>
  <div class="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
    <div class="container mx-auto px-4 py-16">
      <div class="max-w-4xl mx-auto text-center">
        <!-- Hero Section -->
        <div class="mb-12 animate-fade-in">
          <h1 class="text-5xl md:text-7xl font-bold text-gray-900 dark:text-white mb-6">
            {{ $t('sample.welcome.title') }}
          </h1>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
definePageMeta({
  layout: 'default'
})
</script>
