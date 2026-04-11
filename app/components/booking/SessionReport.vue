<template>
  <div class="card bg-base-100 border border-base-300">
    <div class="card-body p-4 gap-3">
      <h3 class="card-title text-sm">Service Report</h3>

      <form @submit.prevent="onSubmit">
        <!-- Check-in time -->
        <div class="form-control mb-3">
          <label class="label"><span class="label-text">Check-in Time</span></label>
          <input
            v-model="form.checkInTime"
            type="datetime-local"
            class="input input-bordered input-sm w-full"
          />
        </div>

        <!-- Check-out time -->
        <div class="form-control mb-3">
          <label class="label"><span class="label-text">Check-out Time</span></label>
          <input
            v-model="form.checkOutTime"
            type="datetime-local"
            class="input input-bordered input-sm w-full"
          />
        </div>

        <!-- General notes -->
        <div class="form-control mb-3">
          <label class="label"><span class="label-text">General Notes</span></label>
          <textarea
            v-model="form.notes"
            class="textarea textarea-bordered textarea-sm w-full"
            rows="3"
            placeholder="Session notes…"
          />
        </div>

        <!-- Per-resource notes -->
        <div v-if="resources?.length" class="space-y-2 mb-3">
          <label class="label"><span class="label-text">Per-Resource Notes</span></label>
          <div
            v-for="res in resources"
            :key="res.id"
            class="flex items-start gap-2"
          >
            <span class="badge badge-sm badge-outline mt-2 shrink-0">{{ res.name }}</span>
            <textarea
              v-model="resourceNotes[res.id]"
              class="textarea textarea-bordered textarea-xs w-full"
              rows="2"
              :placeholder="`Notes for ${res.name}…`"
            />
          </div>
        </div>

        <!-- Error -->
        <p v-if="error" class="text-error text-sm mb-2">{{ error }}</p>

        <!-- Submit -->
        <div class="card-actions justify-end">
          <button type="submit" class="btn btn-primary btn-sm" :disabled="submitting">
            <span v-if="submitting" class="loading loading-spinner loading-xs" />
            Submit Report
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<script setup>
/**
 * SessionReport — check-in/out report form with per-resource notes.
 *
 * Validates: Requirements 11.12, 11.13, 11.14
 */
const props = defineProps({
  /** Session object */
  session: { type: Object, required: true },
  /** Array of resource objects */
  resources: { type: Array, default: () => [] },
})

const emit = defineEmits(['submitted'])

const { submitReport } = useServiceSessions()

const form = reactive({
  checkInTime: '',
  checkOutTime: '',
  notes: '',
})

const resourceNotes = reactive({})
const submitting = ref(false)
const error = ref('')

async function onSubmit() {
  error.value = ''
  const payload = {}
  if (form.checkInTime) payload.checkInTime = form.checkInTime
  if (form.checkOutTime) payload.checkOutTime = form.checkOutTime
  if (form.notes) payload.notes = form.notes

  const resNotes = Object.entries(resourceNotes)
    .filter(([, v]) => v?.trim())
    .map(([resourceId, note]) => ({ resourceId, note }))
  if (resNotes.length) payload.resourceNotes = resNotes

  if (!payload.checkInTime && !payload.checkOutTime && !payload.notes && !resNotes.length) {
    error.value = 'Please fill in at least one field.'
    return
  }

  submitting.value = true
  try {
    const result = await submitReport(props.session.id, payload)
    emit('submitted', result)
    form.checkInTime = ''
    form.checkOutTime = ''
    form.notes = ''
    Object.keys(resourceNotes).forEach((k) => { resourceNotes[k] = '' })
  } catch (err) {
    error.value = err?.data?.message || err?.message || 'Failed to submit report.'
  } finally {
    submitting.value = false
  }
}
</script>
