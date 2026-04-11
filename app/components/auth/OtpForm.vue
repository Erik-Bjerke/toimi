<template>
  <div>
    <label class="label">
      <span class="label-text">{{ label }}</span>
    </label>
    <div class="flex gap-2 justify-center">
      <input
        v-for="(_, i) in digits"
        :key="i"
        :ref="el => { if (el) inputRefs[i] = el }"
        type="text"
        inputmode="numeric"
        autocomplete="one-time-code"
        maxlength="1"
        class="input input-bordered w-12 h-14 text-center text-xl font-mono"
        :class="{ 'input-error': error }"
        :value="digits[i]"
        :disabled="disabled"
        @input="onInput(i, $event)"
        @keydown="onKeydown(i, $event)"
        @paste="onPaste"
      />
    </div>
    <label v-if="error" class="label">
      <span class="label-text-alt text-error">{{ error }}</span>
    </label>
  </div>
</template>

<script setup>
const props = defineProps({
  modelValue: { type: String, default: '' },
  length: { type: Number, default: 6 },
  label: { type: String, default: 'Enter OTP code' },
  error: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
})

const emit = defineEmits(['update:modelValue', 'complete'])

const inputRefs = ref([])
const digits = ref(Array.from({ length: props.length }, (_, i) => props.modelValue[i] || ''))

watch(() => props.modelValue, (val) => {
  digits.value = Array.from({ length: props.length }, (_, i) => val[i] || '')
})

function emitValue() {
  const code = digits.value.join('')
  emit('update:modelValue', code)
  if (code.length === props.length && digits.value.every(d => d !== '')) {
    emit('complete', code)
  }
}

function onInput(index, event) {
  const char = event.data
  if (char && /^\d$/.test(char)) {
    digits.value[index] = char
    emitValue()
    // Auto-focus next input
    if (index < props.length - 1) {
      inputRefs.value[index + 1]?.focus()
    }
  } else {
    // Reject non-digit input
    event.target.value = digits.value[index]
  }
}

function onKeydown(index, event) {
  if (event.key === 'Backspace') {
    event.preventDefault()
    if (digits.value[index]) {
      digits.value[index] = ''
      emitValue()
    } else if (index > 0) {
      digits.value[index - 1] = ''
      emitValue()
      inputRefs.value[index - 1]?.focus()
    }
  } else if (event.key === 'ArrowLeft' && index > 0) {
    inputRefs.value[index - 1]?.focus()
  } else if (event.key === 'ArrowRight' && index < props.length - 1) {
    inputRefs.value[index + 1]?.focus()
  }
}

function onPaste(event) {
  event.preventDefault()
  const pasted = (event.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, props.length)
  for (let i = 0; i < props.length; i++) {
    digits.value[i] = pasted[i] || ''
  }
  emitValue()
  // Focus last filled or first empty
  const focusIndex = Math.min(pasted.length, props.length - 1)
  inputRefs.value[focusIndex]?.focus()
}

/** Focus the first input */
function focus() {
  inputRefs.value[0]?.focus()
}

defineExpose({ focus })
</script>
