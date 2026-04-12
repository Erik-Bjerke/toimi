<template>
  <div class="card card-bordered bg-base-100 shadow-sm">
    <div class="card-body">
      <h3 class="card-title text-base">{{ $t('payment.addCard') }}</h3>

      <!-- Error alert -->
      <div v-if="error" class="alert alert-error text-sm">
        <Icon name="lucide:alert-circle" class="w-4 h-4" />
        <span>{{ error }}</span>
      </div>

      <!-- Stripe Elements placeholder -->
      <div class="form-control">
        <label class="label">
          <span class="label-text">{{ $t('payment.cardDetails') }}</span>
        </label>
        <div
          id="card-element"
          class="input input-bordered flex items-center min-h-[2.5rem] px-3"
        >
          <!-- Stripe Elements mounts here -->
        </div>
      </div>

      <div class="card-actions justify-end mt-2">
        <button
          class="btn btn-primary btn-sm"
          :disabled="loading"
          @click="handleSave"
        >
          <span v-if="loading" class="loading loading-spinner loading-xs" />
          {{ $t('payment.saveCard') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * PaymentCardForm — DaisyUI card form with placeholder for Stripe Elements card input.
 * Calls usePayment().saveCard() to get a setup intent client secret.
 *
 * Validates: Requirements 14.6, 25.5
 */
const emit = defineEmits(['saved', 'error'])

const { saveCard, loading } = usePayment()
const error = ref(null)

async function handleSave() {
  error.value = null
  try {
    const clientSecret = await saveCard()
    emit('saved', clientSecret)
  } catch (err) {
    error.value = err?.data?.message || err?.message || 'Failed to save card'
    emit('error', error.value)
  }
}
</script>
