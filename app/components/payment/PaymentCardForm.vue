<template>
  <div class="card card-border bg-base-100 shadow-sm">
    <div class="card-body">
      <h3 class="card-title text-base">{{ $t('payment.addCard') }}</h3>

      <!-- Error alert -->
      <div v-if="error" class="alert alert-error text-sm">
        <Icon name="lucide:alert-circle" class="w-4 h-4" />
        <span>{{ error }}</span>
      </div>

      <!-- Card input fields — gateway's tokenization library mounts here -->
      <div class="flex flex-col gap-3">
        <label class="label">
          <span class="text-sm">{{ $t('payment.cardDetails') }}</span>
        </label>
        <div
          id="card-number"
          class="input flex items-center min-h-[2.5rem] px-3"
        />
        <div class="grid grid-cols-2 gap-3">
          <div
            id="card-expiry"
            class="input flex items-center min-h-[2.5rem] px-3"
          />
          <div
            id="card-cvc"
            class="input flex items-center min-h-[2.5rem] px-3"
          />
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
 * PaymentCardForm — card save form with gateway-agnostic card input fields.
 *
 * Card details are collected via the gateway's client-side tokenization library
 * (mounted into the #card-* divs as secure iframes). On submit, the parent
 * tokenizes the card and passes the token to this component's save flow.
 * No provider-hosted payment pages or embedded widgets are used.
 *
 * The parent component is responsible for initializing the gateway's JS library
 * and mounting the card input fields into the placeholder divs.
 *
 * Validates: Requirements 14.4, 14.6, 25.5
 */
const emit = defineEmits(['saved', 'error', 'tokenize'])

const { loading } = usePayment()
const error = ref(null)

/**
 * Handle save button click.
 * Emits 'tokenize' so the parent can call the gateway's tokenization method
 * and then pass the result back via saveWithToken().
 */
function handleSave() {
  error.value = null
  emit('tokenize', { save: saveWithToken, cancel: cancelSave })
}

/**
 * Called by parent after tokenization succeeds.
 * Sends the token to the server to create a setup intent.
 * @param {string} cardToken - Token from client-side tokenization
 */
async function saveWithToken(cardToken) {
  error.value = null
  try {
    const { saveCard } = usePayment()
    const result = await saveCard(cardToken)
    emit('saved', result)
  } catch (err) {
    error.value = err?.data?.message || err?.message || 'Failed to save card'
    emit('error', error.value)
  }
}

/**
 * Called by parent if tokenization fails.
 * @param {string} message
 */
function cancelSave(message) {
  error.value = message || 'Failed to tokenize card'
  emit('error', error.value)
}
</script>
