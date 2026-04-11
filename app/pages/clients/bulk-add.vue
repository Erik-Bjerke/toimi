<template>
  <div class="p-4 max-w-4xl mx-auto space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="text-2xl font-bold">Bulk Add Clients</h1>
      <NuxtLink to="/clients" class="btn btn-ghost btn-sm">Back to Clients</NuxtLink>
    </div>

    <!-- Forbidden -->
    <div v-if="!canCreate" class="alert alert-error">
      <span>You do not have permission to create clients.</span>
    </div>

    <template v-else>
      <!-- Step 1: Input -->
      <div v-if="step === 'input'" class="space-y-4">
        <div class="card card-bordered bg-base-100">
          <div class="card-body space-y-4">
            <p class="text-sm text-base-content/70">
              Paste CSV data or upload a CSV file. Expected columns: <code>name, phone, email</code> (email is optional).
            </p>

            <!-- File upload -->
            <div class="form-control">
              <label class="label"><span class="label-text">Upload CSV file</span></label>
              <input type="file" accept=".csv,text/csv" class="file-input file-input-bordered w-full" @change="onFileUpload" />
            </div>

            <div class="divider">OR</div>

            <!-- Paste CSV -->
            <div class="form-control">
              <label class="label"><span class="label-text">Paste CSV data</span></label>
              <textarea
                v-model="csvText"
                class="textarea textarea-bordered w-full font-mono text-sm"
                rows="8"
                placeholder="name,phone,email&#10;John Smith,+447123456789,john@example.com&#10;Jane Doe,+447987654321,"
              />
            </div>

            <button type="button" class="btn btn-primary" :disabled="!csvText.trim()" @click="parseCSV">
              Preview &amp; Validate
            </button>
          </div>
        </div>
      </div>

      <!-- Step 2: Preview -->
      <div v-if="step === 'preview'" class="space-y-4">
        <div class="flex items-center gap-4">
          <button type="button" class="btn btn-ghost btn-sm" @click="step = 'input'">← Back</button>
          <div class="flex-1">
            <span class="badge badge-success">{{ validRows.length }} valid</span>
            <span v-if="invalidRows.length" class="badge badge-error ml-2">{{ invalidRows.length }} errors</span>
          </div>
        </div>

        <!-- Preview table -->
        <div class="overflow-x-auto">
          <table class="table table-sm w-full">
            <thead>
              <tr>
                <th>#</th>
                <th>Name</th>
                <th>Phone</th>
                <th>Email</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(row, i) in parsedRows"
                :key="i"
                :class="{ 'bg-error/10': row.errors.length > 0 }"
              >
                <td>{{ i + 1 }}</td>
                <td>{{ row.name }}</td>
                <td>{{ row.phone }}</td>
                <td>{{ row.email || '—' }}</td>
                <td>
                  <span v-if="row.errors.length === 0" class="badge badge-sm badge-success">Valid</span>
                  <div v-else class="flex flex-col gap-1">
                    <span v-for="(err, j) in row.errors" :key="j" class="badge badge-sm badge-error">{{ err }}</span>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="flex gap-2">
          <button
            type="button"
            class="btn btn-primary"
            :disabled="validRows.length === 0 || submitting"
            @click="submitBulk"
          >
            <span v-if="submitting" class="loading loading-spinner loading-xs" />
            Create {{ validRows.length }} Client{{ validRows.length !== 1 ? 's' : '' }}
          </button>
        </div>
      </div>

      <!-- Step 3: Results -->
      <div v-if="step === 'results'" class="space-y-4">
        <div v-if="result" class="space-y-3">
          <div v-if="result.totalCreated > 0" class="alert alert-success">
            <span>Successfully created {{ result.totalCreated }} client{{ result.totalCreated !== 1 ? 's' : '' }}.</span>
          </div>
          <div v-if="result.totalErrors > 0" class="alert alert-warning">
            <span>{{ result.totalErrors }} client{{ result.totalErrors !== 1 ? 's' : '' }} failed to create.</span>
          </div>
          <div v-if="result.errors?.length" class="overflow-x-auto">
            <table class="table table-sm w-full">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Phone</th>
                  <th>Error</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="err in result.errors" :key="err.index" class="bg-error/10">
                  <td>{{ err.index + 1 }}</td>
                  <td>{{ err.phone }}</td>
                  <td>{{ err.message }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="flex gap-2">
          <NuxtLink to="/clients" class="btn btn-primary btn-sm">View Clients</NuxtLink>
          <button type="button" class="btn btn-ghost btn-sm" @click="reset">Add More</button>
        </div>
      </div>

      <div v-if="error" class="alert alert-error">
        <span>{{ error }}</span>
      </div>
    </template>
  </div>
</template>

<script setup>
import { validateCreateUser, isValidPhone, isValidEmail } from '~/shared/user.js'

/**
 * Bulk add clients page — CSV parsing and validation preview.
 * Validates: Requirements 6.5
 */
definePageMeta({
  layout: 'default',
  middleware: 'auth',
})

const { canAccess, PERMISSIONS } = usePermissions()
const { bulkCreateClients } = useClients()

const canCreate = computed(() => canAccess(PERMISSIONS.CLIENTS.CREATE))

const step = ref('input')
const csvText = ref('')
const parsedRows = ref([])
const submitting = ref(false)
const error = ref('')
const result = ref(null)

const validRows = computed(() => parsedRows.value.filter((r) => r.errors.length === 0))
const invalidRows = computed(() => parsedRows.value.filter((r) => r.errors.length > 0))

function onFileUpload(event) {
  const file = event.target.files?.[0]
  if (!file) return
  const reader = new FileReader()
  reader.onload = (e) => {
    csvText.value = e.target.result
  }
  reader.readAsText(file)
}

function parseCSV() {
  error.value = ''
  const lines = csvText.value.trim().split('\n').map((l) => l.trim()).filter(Boolean)
  if (lines.length === 0) {
    error.value = 'No data to parse'
    return
  }

  // Detect if first line is a header
  const firstLine = lines[0].toLowerCase()
  const startIdx = (firstLine.includes('name') && firstLine.includes('phone')) ? 1 : 0

  const rows = []
  for (let i = startIdx; i < lines.length; i++) {
    const cols = parseCSVLine(lines[i])
    const name = (cols[0] || '').trim()
    const phone = (cols[1] || '').trim()
    const email = (cols[2] || '').trim()

    const errors = []
    if (!name) errors.push('Name required')
    if (!phone) errors.push('Phone required')
    else if (!isValidPhone(phone)) errors.push('Invalid phone')
    if (email && !isValidEmail(email)) errors.push('Invalid email')

    rows.push({ name, phone, email, errors })
  }

  parsedRows.value = rows
  step.value = 'preview'
}

/**
 * Parse a single CSV line handling quoted fields.
 * @param {string} line
 * @returns {string[]}
 */
function parseCSVLine(line) {
  const result = []
  let current = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"'
        i++
      } else if (ch === '"') {
        inQuotes = false
      } else {
        current += ch
      }
    } else {
      if (ch === '"') {
        inQuotes = true
      } else if (ch === ',') {
        result.push(current)
        current = ''
      } else {
        current += ch
      }
    }
  }
  result.push(current)
  return result
}

async function submitBulk() {
  error.value = ''
  submitting.value = true
  try {
    const users = validRows.value.map((r) => ({
      name: r.name,
      phone: r.phone,
      email: r.email || undefined,
      role: 'client',
    }))
    result.value = await bulkCreateClients(users)
    step.value = 'results'
  } catch (err) {
    error.value = err?.data?.message || err?.message || 'Bulk creation failed'
  } finally {
    submitting.value = false
  }
}

function reset() {
  step.value = 'input'
  csvText.value = ''
  parsedRows.value = []
  result.value = null
  error.value = ''
}
</script>
