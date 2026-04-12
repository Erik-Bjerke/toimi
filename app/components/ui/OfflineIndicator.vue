<template>
  <Transition name="slide-down">
    <div
      v-if="showOffline"
      role="alert"
      class="alert alert-warning fixed top-0 left-0 right-0 z-50 rounded-none justify-center gap-2 text-sm"
    >
      <Icon name="heroicons:wifi" class="w-5 h-5" />
      <span>{{ $t('ui.offline') }}</span>
    </div>
  </Transition>
</template>

<script setup>
/**
 * OfflineIndicator — detects network status changes and shows a warning banner when offline.
 * Uses navigator.onLine and online/offline events.
 * Validates: Requirement 26.3
 */
const { t } = useI18n()
const isOnline = ref(true)
const showOffline = ref(false)

function handleOnline() {
  isOnline.value = true
  showOffline.value = false
}

function handleOffline() {
  isOnline.value = false
  showOffline.value = true
}

onMounted(() => {
  isOnline.value = navigator.onLine
  showOffline.value = !navigator.onLine

  window.addEventListener('online', handleOnline)
  window.addEventListener('offline', handleOffline)
})

onUnmounted(() => {
  window.removeEventListener('online', handleOnline)
  window.removeEventListener('offline', handleOffline)
})
</script>

<style scoped>
.slide-down-enter-active,
.slide-down-leave-active {
  transition: transform 0.3s ease, opacity 0.3s ease;
}
.slide-down-enter-from,
.slide-down-leave-to {
  transform: translateY(-100%);
  opacity: 0;
}
</style>
