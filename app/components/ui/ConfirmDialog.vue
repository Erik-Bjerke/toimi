<template>
  <dialog ref="dialogRef" class="modal" @close="handleCancel">
    <div class="modal-box">
      <h3 class="text-lg font-bold">
        {{ title || $t('ui.confirmDialog.defaultTitle') }}
      </h3>
      <p class="py-4 text-base-content/70">
        {{ message || $t('ui.confirmDialog.defaultMessage') }}
      </p>
      <div class="modal-action">
        <button class="btn" @click="handleCancel">
          {{ cancelText || $t('ui.confirmDialog.defaultCancel') }}
        </button>
        <button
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

function open() {
  dialogRef.value?.showModal()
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

defineExpose({ open, close })
</script>
