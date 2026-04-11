<template>
  <div>
    <label class="label">
      <span class="label-text">{{ label }}</span>
    </label>
    <div class="relative">
      <input
        ref="inputRef"
        :type="visible ? 'text' : 'password'"
        class="input input-bordered w-full pr-12"
        :class="{ 'input-error': error }"
        :placeholder="placeholder"
        :value="modelValue"
        :disabled="disabled"
        autocomplete="current-password"
        @input="emit('update:modelValue', $event.target.value)"
        @keydown.enter="emit('submit')"
      />
      <button
        type="button"
        class="btn btn-ghost btn-sm absolute right-1 top-1/2 -translate-y-1/2"
        :aria-label="visible ? 'Hide password' : 'Show password'"
        tabindex="-1"
        @click="visible = !visible"
      >
        <Icon :name="visible ? 'heroicons:eye-slash' : 'heroicons:eye'" class="w-5 h-5" />
      </button>
    </div>
    <label v-if="error" class="label">
      <span class="label-text-alt text-error">{{ error }}</span>
    </label>
  </div>
</template>

<script setup>
defineProps({
  modelValue: { type: String, default: '' },
  label: { type: String, default: 'Password' },
  placeholder: { type: String, default: 'Enter your password' },
  error: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
})

const emit = defineEmits(['update:modelValue', 'submit'])

const visible = ref(false)
const inputRef = ref(null)

/** Focus the input */
function focus() {
  inputRef.value?.focus()
}

defineExpose({ focus })
</script>
