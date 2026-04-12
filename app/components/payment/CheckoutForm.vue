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

        <!-- Stripe Elements placeholder -->
        <div class="flex flex-col">
          <label class="label">
            <span class="text-sm">{{ $t('payment.cardDetails') }}</span>
          </label>
          <div
            id="checkout-card-element"
            class="input flex items-center min-h-[2.5rem] px-3"
          >
            <!-- Stripe Elements payment form mounts here -->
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
 * CheckoutForm — payment confirmation with order summary and Stripe Elements placeholder.
 * Props receive amount, currency, and clientSecret from a payment intent.
 *
 * Validates: Requirements 14.6
 */
const props = defineProps({
  /** Amount in smallest currency unit (e.g. cents) */
  amount: { type: Number, required: true },
  /** Currency code (e.g. 'eur', 'gbp') */
  currency: { type: String, required: true },
  /** Client secret from payment intent */
  clientSecret: { type: String, required: true },
})

const emit = defineEmits(['success', 'error'])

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

async function handleConfirm() {
  confirming.value = true
  status.value = 'idle'
  errorMessage.value = ''

  try {
    // In production, this would call the payment gateway's client-side SDK
    // to confirm the payment (e.g., stripe.confirmCardPayment(clientSecret)).
    // For now, emit success for integration.
    emit('success', { clientSecret: props.clientSecret })
    status.value = 'success'
  } catch (err) {
    errorMessage.value = err?.message || 'Payment failed'
    status.value = 'error'
    emit('error', errorMessage.value)
  } finally {
    confirming.value = false
  }
}
</script>
