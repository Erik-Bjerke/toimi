<template>
  <div v-if="shouldShow" class="card bg-base-100 border border-base-300 shadow-sm">
    <div class="card-body p-4 gap-3">
      <div class="flex items-center justify-between">
        <h3 class="card-title text-sm">Drop-off Receipt</h3>
        <span class="badge badge-outline badge-sm font-mono">{{ receipt.referenceNumber }}</span>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
        <div>
          <span class="text-base-content/60">Service</span>
          <p class="font-medium">{{ receipt.serviceName }}</p>
        </div>
        <div>
          <span class="text-base-content/60">Resources</span>
          <p class="font-medium">{{ receipt.resourceNames.join(', ') || '—' }}</p>
        </div>
        <div>
          <span class="text-base-content/60">Drop-off</span>
          <p class="font-medium">{{ formatDate(receipt.dropoffTimestamp) }}</p>
        </div>
        <div v-if="receipt.estimatedCollectionTime">
          <span class="text-base-content/60">Est. Collection</span>
          <p class="font-medium">{{ formatDate(receipt.estimatedCollectionTime) }}</p>
        </div>
      </div>

      <div class="card-actions justify-end mt-1">
        <button class="btn btn-sm btn-outline" @click="downloadReceipt">
          Download
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * DropoffReceipt — displays and downloads a drop-off receipt for drop_off_first sessions.
 * Validates: Requirements 42.1, 42.2
 */
const props = defineProps({
  /** Session object with resources and notes */
  session: { type: Object, required: true },
})

const DROPOFF_VISIBLE_STATUSES = ['dropped_off', 'in_progress', 'ready_for_collection', 'collected', 'completed']

/** @type {import('vue').ComputedRef<Object|null>} */
const receipt = computed(() => {
  if (!props.session) return null

  // Try receipt attached directly on session (from transitionStatus response)
  if (props.session.receipt) return props.session.receipt

  // Reconstruct from session notes
  const notes = props.session.notes || []
  const receiptNote = notes.find((n) => n.note && n.note.startsWith('[RECEIPT] '))
  if (!receiptNote) return null
  try {
    return JSON.parse(receiptNote.note.slice('[RECEIPT] '.length))
  } catch {
    return null
  }
})

const shouldShow = computed(() => {
  if (!receipt.value) return false
  if (props.session.booking_flow_type !== 'drop_off_first') return false
  return DROPOFF_VISIBLE_STATUSES.includes(props.session.status)
})

/**
 * Format an ISO date string for display.
 * @param {string} iso
 * @returns {string}
 */
function formatDate(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  return d.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

/** Download receipt as a text file. */
function downloadReceipt() {
  if (!receipt.value) return

  const lines = [
    '=== DROP-OFF RECEIPT ===',
    '',
    `Reference: ${receipt.value.referenceNumber}`,
    `Session:   ${receipt.value.sessionId}`,
    `Service:   ${receipt.value.serviceName}`,
    `Resources: ${receipt.value.resourceNames.join(', ') || '—'}`,
    `Drop-off:  ${formatDate(receipt.value.dropoffTimestamp)}`,
  ]
  if (receipt.value.estimatedCollectionTime) {
    lines.push(`Est. Collection: ${formatDate(receipt.value.estimatedCollectionTime)}`)
  }
  lines.push('', '========================')

  const blob = new Blob([lines.join('\n')], { type: 'text/plain' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `receipt-${receipt.value.referenceNumber}.txt`
  a.click()
  URL.revokeObjectURL(url)
}
</script>
