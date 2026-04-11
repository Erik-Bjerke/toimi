<template>
  <div class="card bg-base-100 border border-base-300">
    <div class="card-body p-4 gap-3">
      <h3 class="card-title text-sm">Bulk Mark as Paid</h3>

      <div v-if="!sessions?.length" class="text-sm text-base-content/60">
        No sessions to mark as paid.
      </div>

      <template v-else>
        <!-- Select all -->
        <label class="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            class="checkbox checkbox-sm"
            :checked="allSelected"
            @change="toggleAll"
          />
          <span class="text-sm">Select all ({{ sessions.length }})</span>
        </label>

        <!-- Session list -->
        <div class="max-h-60 overflow-y-auto space-y-1">
          <label
            v-for="s in sessions"
            :key="s.id"
            class="flex items-center gap-2 p-2 rounded hover:bg-base-200 cursor-pointer"
          >
            <input
              type="checkbox"
              class="checkbox checkbox-xs"
              :checked="selected.has(s.id)"
              @change="toggleSession(s.id)"
            />
            <span class="text-xs flex-1 truncate">
              {{ s.service_name }} — {{ s.start_time || s.date || 'N/A' }}
            </span>
            <span v-if="s.price != null" class="text-xs text-base-content/60">
              {{ formatPrice(s.price) }}
            </span>
          </label>
        </div>

        <!-- Payment method -->
        <div class="form-control">
          <label class="label"><span class="label-text text-sm">Payment Method</span></label>
          <select v-model="paymentMethod" class="select select-bordered select-sm w-full">
            <option value="cash">Cash</option>
            <option value="card">Card</option>
            <option value="bank_transfer">Bank Transfer</option>
            <option value="other">Other</option>
          </select>
        </div>

        <!-- Error -->
        <p v-if="error" class="text-error text-sm">{{ error }}</p>

        <!-- Action -->
        <div class="card-actions justify-end">
          <button
            class="btn btn-primary btn-sm"
            :disabled="!selected.size || submitting"
            @click="markPaid"
          >
            <span v-if="submitting" class="loading loading-spinner loading-xs" />
            Mark {{ selected.size }} as Paid
          </button>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup>
/**
 * BulkPayments — select multiple sessions and mark as paid.
 * Uses $fetch directly for the mark-as-paid endpoint.
 *
 * Validates: Requirements 11.15
 */
const props = defineProps({
  /** Array of session objects */
  sessions: { type: Array, default: () => [] },
})

const emit = defineEmits(['paid'])

const selected = ref(new Set())
const paymentMethod = ref('cash')
const submitting = ref(false)
const error = ref('')

const allSelected = computed(() =>
  props.sessions.length > 0 && selected.value.size === props.sessions.length
)

function toggleAll() {
  if (allSelected.value) {
    selected.value = new Set()
  } else {
    selected.value = new Set(props.sessions.map((s) => s.id))
  }
}

function toggleSession(id) {
  const next = new Set(selected.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  selected.value = next
}

function formatPrice(cents) {
  if (cents == null) return ''
  return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'GBP' }).format(cents / 100)
}

async function markPaid() {
  if (!selected.value.size) return
  error.value = ''
  submitting.value = true
  try {
    const sessionIds = [...selected.value]
    await $fetch('/api/session/bulk-mark-paid', {
      method: 'POST',
      body: { sessionIds, paymentMethod: paymentMethod.value },
    })
    emit('paid', sessionIds)
    selected.value = new Set()
  } catch (err) {
    error.value = err?.data?.message || err?.message || 'Failed to mark as paid.'
  } finally {
    submitting.value = false
  }
}
</script>
