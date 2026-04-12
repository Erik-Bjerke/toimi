<template>
  <div class="card card-border bg-base-100 shadow-sm">
    <div class="card-body">
      <h3 class="card-title text-base">{{ $t('payment.checkout') }}</h3>

      <!-- Success alert -->
      <div v-if="status === 'success'" class="alert alert-success text-sm">
        <Icon name="lucide:check-circle" class="w-4 h-4" />
        <span>{{ $t('payment.paymentSuccess') }}</span>
      </div>

      <!-- Error alert -->
      <div v-if="status === 'error'" class="alert alert-error text-sm">
        <Icon name="lucide:alert-circle" class="w-4 h-4" />
        <span>{{ errorMessage }}</span>
      </div>

      <template v-if="status !== 'success'">
        <!-- Order summary -->
        <div class="bg-base-200 rounded-lg p-4">
          <div class="flex justify-between items-center">
            <span class="text-sm text-base-content/70">{{ $t('common.total') }}</span>
            <span class="text-lg font-bold">
              {{ formattedAmount }}
            </span>
          </div>
        </div>

        <!-- Card input fields — gateway's tokenization library mounts here -->
        <div class="flex flex-col gap-3">
          <label class="label">
            <span class="text-sm">{{ $t('payment.cardDetails') }}</span>
          </label>
          <div
            id="checkout-card-number"
            class="input flex items-center min-h-[2.5rem] px-3"
          />
          <div class="grid grid-cols-2 gap-3">
            <div
              id="checkout-card-expiry"
              class="input flex items-center min-h-[2.5rem] px-3"
            />
            <div
              id="checkout-card-cvc"
              class="input flex items-center min-h-[2.5rem] px-3"
            />
          </div>
        </div>

        <!-- Confirm button -->
        <div class="card-actions justify-end mt-2">
          <button
            class="btn btn-primary"
            :disabled="confirming"
            @click="handleConfirm"
          >
            <span v-if="confirming" class="loading loading-spinner loading-xs" />
            {{ $t('payment.confirmPayment') }}
          </button>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup>
/**
 * CheckoutForm — payment confirmation with order summary and card input.
 *
 * Card details are collected via the gateway's client-side tokenization library
 * (mounted into the #checkout-card-* divs as secure iframes). On submit, the
 * library produces a cardToken which is sent to the server to create the payment.
 * No provider-hosted payment pages or embedded widgets are used.
 *
 * The parent component is responsible for initializing the gateway's JS library
 * and mounting the card input fields into the placeholder divs.
 *
 * Validates: Requirements 14.4, 14.6
 */
const props = defineProps({
  /** Amount in smallest currency unit (e.g. cents) */
  amount: { type: Number, required: true },
  /** Currency code (e.g. 'eur', 'gbp') */
  currency: { type: String, required: true },
})

const emit = defineEmits(['success', 'error', 'tokenize'])

const confirming = ref(false)
const status = ref('idle')
const errorMessage = ref('')

const formattedAmount = computed(() => {
  const value = props.amount / 100
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: props.currency.toUpperCase(),
    }).format(value)
  } catch {
    return `${value.toFixed(2)} ${props.currency.toUpperCase()}`
  }
})

/**
 * Handle payment confirmation.
 * Emits 'tokenize' so the parent can call the gateway's tokenization method
 * and then pass the result back via confirmWithToken().
 */
async function handleConfirm() {
  confirming.value = true
  status.value = 'idle'
  errorMessage.value = ''

  // Ask parent to tokenize card details via the gateway's client-side library
  emit('tokenize', { confirm: confirmWithToken, cancel: cancelConfirm })
}

/**
 * Called by parent after tokenization succeeds.
 * @param {{ id: string, clientSecret: string, status: string }} result - Server response
 */
function confirmWithToken(result) {
  confirming.value = false

  if (result.status === 'succeeded') {
    status.value = 'success'
    emit('success', result)
  } else if (result.status === 'requires_action' && result.clientSecret) {
    // 3DS redirect needed — parent handles the redirect
    emit('success', result)
  } else {
    status.value = 'success'
    emit('success', result)
  }
}

/**
 * Called by parent if tokenization fails.
 * @param {string} message
 */
function cancelConfirm(message) {
  confirming.value = false
  errorMessage.value = message || 'Payment failed'
  status.value = 'error'
  emit('error', errorMessage.value)
}
</script>
