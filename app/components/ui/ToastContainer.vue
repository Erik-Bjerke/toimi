<template>
  <Teleport to="body">
    <div
      class="fixed top-[calc(4rem+env(safe-area-inset-top,0px))] right-4 z-[100] flex flex-col gap-2 w-80 max-w-[calc(100vw-2rem)] pointer-events-none"
      aria-live="polite"
      aria-atomic="false"
    >
      <TransitionGroup name="toast">
        <div
          v-for="toast in toasts"
          :key="toast.id"
          class="alert shadow-lg pointer-events-auto"
          :class="alertClass(toast.type)"
          role="alert"
        >
          <Icon :name="iconName(toast.type)" class="w-5 h-5 shrink-0" />
          <span class="text-sm leading-snug">{{ toast.message }}</span>
          <button
            class="btn btn-ghost btn-xs btn-circle ml-auto"
            aria-label="Dismiss"
            @click="dismiss(toast.id)"
          >
            <Icon name="heroicons:x-mark" class="w-3.5 h-3.5" />
          </button>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<script setup>
const { toasts, dismiss } = useToast()

function alertClass(type) {
  const map = {
    success: 'alert-success',
    error: 'alert-error',
    warning: 'alert-warning',
    info: 'alert-info',
  }
  return map[type] || 'alert-info'
}

function iconName(type) {
  const map = {
    success: 'heroicons:check-circle',
    error: 'heroicons:exclamation-circle',
    warning: 'heroicons:exclamation-triangle',
    info: 'heroicons:information-circle',
  }
  return map[type] || 'heroicons:information-circle'
}
</script>

<style scoped>
.toast-enter-active {
  transition: all 0.3s ease-out;
}
.toast-leave-active {
  transition: all 0.2s ease-in;
}
.toast-enter-from {
  opacity: 0;
  transform: translateX(1rem);
}
.toast-leave-to {
  opacity: 0;
  transform: translateX(1rem) scale(0.95);
}
.toast-move {
  transition: transform 0.2s ease;
}
</style>
