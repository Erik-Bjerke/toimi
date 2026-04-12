<template>
  <dialog
    ref="dialogRef"
    class="modal"
    role="dialog"
    aria-modal="true"
    :aria-labelledby="titleId"
    :aria-describedby="messageId"
    @close="handleCancel"
    @keydown="trapFocus"
  >
    <div class="modal-box">
      <h3 :id="titleId" class="text-lg font-bold">
        {{ title || $t('ui.confirmDialog.defaultTitle') }}
      </h3>
      <p :id="messageId" class="py-4 text-base-content/70">
        {{ message || $t('ui.confirmDialog.defaultMessage') }}
      </p>
      <div class="modal-action">
        <button ref="cancelBtnRef" class="btn" @click="handleCancel">
          {{ cancelText || $t('ui.confirmDialog.defaultCancel') }}
        </button>
        <button
          ref="confirmBtnRef"
          class="btn"
          :class="confirmClass || 'btn-primary'"
          @click="handleConfirm"
        >
          {{ confirmText || $t('ui.confirmDialog.defaultConfirm') }}
        </button>
      </div>
    </div>
    <form method="dialog" class="modal-backdrop">
      <button>close</button>
    </form>
  </dialog>
</template>

<script setup>
/**
 * ConfirmDialog — reusable confirmation modal using DaisyUI modal.
 * Props: title, message, confirmText, cancelText, confirmClass
 * Emits: confirm, cancel
 * Expose: open(), close()
 * Accessibility: role="dialog", aria-modal, focus trap, aria-labelledby/describedby
 */
const props = defineProps({
  title: { type: String, default: '' },
  message: { type: String, default: '' },
  confirmText: { type: String, default: '' },
  cancelText: { type: String, default: '' },
  confirmClass: { type: String, default: '' },
})

const emit = defineEmits(['confirm', 'cancel'])
const dialogRef = ref(null)
const cancelBtnRef = ref(null)
const confirmBtnRef = ref(null)

const titleId = useId()
const messageId = useId()

function open() {
  dialogRef.value?.showModal()
  // Focus the cancel button when dialog opens
  nextTick(() => cancelBtnRef.value?.focus())
}

function close() {
  dialogRef.value?.close()
}

function handleConfirm() {
  emit('confirm')
  close()
}

function handleCancel() {
  emit('cancel')
  close()
}

/**
 * Trap focus within the dialog when open.
 * @param {KeyboardEvent} e
 */
function trapFocus(e) {
  if (e.key !== 'Tab') return
  const focusable = dialogRef.value?.querySelectorAll(
    'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
  )
  if (!focusable || focusable.length === 0) return

  const first = focusable[0]
  const last = focusable[focusable.length - 1]

  if (e.shiftKey) {
    if (document.activeElement === first) {
      e.preventDefault()
      last.focus()
    }
  } else {
    if (document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }
}

defineExpose({ open, close })
</script>
