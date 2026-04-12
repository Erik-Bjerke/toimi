<template>
  <Transition name="fade-up">
    <button
      v-if="visible"
      class="btn btn-circle btn-primary btn-sm fixed bottom-20 lg:bottom-6 right-4 z-30 shadow-lg"
      :aria-label="$t('ui.goToTop')"
      @click="scrollToTop"
    >
      <Icon name="heroicons:arrow-up" class="w-4 h-4" />
    </button>
  </Transition>
</template>

<script setup>
/**
 * GoToTop — floating button that appears when scrolled down, scrolls to top on click.
 */
const visible = ref(false)
const THRESHOLD = 300

function onScroll() {
  visible.value = window.scrollY > THRESHOLD
}

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

onMounted(() => {
  window.addEventListener('scroll', onScroll, { passive: true })
  onScroll()
})

onUnmounted(() => {
  window.removeEventListener('scroll', onScroll)
})
</script>

<style scoped>
.fade-up-enter-active,
.fade-up-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}
.fade-up-enter-from,
.fade-up-leave-to {
  opacity: 0;
  transform: translateY(8px);
}
</style>
