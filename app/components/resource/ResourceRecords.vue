<template>
  <div class="space-y-4">
    <!-- Records grouped by type -->
    <div v-for="group in groupedRecords" :key="group.type" class="card card-bordered bg-base-100">
      <div class="card-body p-4">
        <h3 class="card-title text-base capitalize">{{ group.type.replace(/_/g, ' ') }}</h3>

        <div class="overflow-x-auto">
          <table class="table table-sm">
            <thead>
              <tr>
                <th>Name</th>
                <th>Status</th>
                <th>Next Due</th>
                <th>Expiry</th>
                <th>Certificate</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="record in group.records" :key="record.id || record._tempId">
                <td>
                  <input v-if="record._editing" v-model="record.name" type="text" class="input input-bordered input-xs w-32" />
                  <span v-else>{{ record.name || '—' }}</span>
                </td>
                <td>
                  <select v-if="record._editing" v-model="record.status" class="select select-bordered select-xs">
                    <option value="">None</option>
                    <option value="done">Done</option>
                    <option value="pending">Pending</option>
                    <option value="overdue">Overdue</option>
                  </select>
                  <span v-else class="badge badge-sm" :class="statusBadge(record.status)">
                    {{ record.status || '—' }}
                  </span>
                </td>
                <td>
                  <input v-if="record._editing" v-model="record.nextDueDate" type="date" class="input input-bordered input-xs" />
                  <span v-else>{{ record.next_due_date ? formatDate(record.next_due_date) : '—' }}</span>
                </td>
                <td>
                  <span v-if="record.expiry_status" class="badge badge-sm" :class="expiryBadge(record.expiry_status)">
                    {{ record.expiry_status.replace(/_/g, ' ') }}
                  </span>
                  <span v-else>—</span>
                </td>
                <td>
                  <input v-if="record._editing" v-model="record.certificate" type="text" class="input input-bordered input-xs w-32" placeholder="Certificate ref" />
                  <span v-else>{{ record.certificate || '—' }}</span>
                </td>
                <td>
                  <button v-if="record._editing" class="btn btn-xs btn-ghost" @click="record._editing = false">Done</button>
                  <button v-else class="btn btn-xs btn-ghost" @click="record._editing = true">Edit</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <button class="btn btn-xs btn-outline mt-2" @click="addRecord(group.type)">+ Add Record</button>
      </div>
    </div>

    <!-- Add new record type -->
    <div class="flex gap-2 items-end">
      <div class="form-control">
        <label class="label"><span class="label-text text-sm">New record type</span></label>
        <input v-model="newRecordType" type="text" class="input input-bordered input-sm" placeholder="e.g. vaccination, treatment" />
      </div>
      <button class="btn btn-sm btn-outline" :disabled="!newRecordType.trim()" @click="addRecordType">Add Type</button>
    </div>

    <!-- Save all -->
    <div class="flex gap-2 pt-2">
      <button class="btn btn-primary btn-sm" :disabled="saving" @click="saveAll">
        <span v-if="saving" class="loading loading-spinner loading-xs" />
        Save Records
      </button>
    </div>

    <div v-if="error" class="alert alert-error alert-sm mt-2">
      <span>{{ error }}</span>
    </div>
  </div>
</template>

<script setup>
/**
 * ResourceRecords — generic record tracking component.
 * Merged from DogVaccinations + DogTreatments into a single configurable component.
 * Displays records grouped by type with expiry status badges.
 */
const props = defineProps({
  /** Resource ID */
  resourceId: {
    type: String,
    required: true,
  },
  /** Initial records (from resource fetch) */
  records: {
    type: Array,
    default: () => [],
  },
})

const emit = defineEmits(['updated'])

const { upsertRecords } = useResources()

const saving = ref(false)
const error = ref('')
const newRecordType = ref('')
let tempIdCounter = 0

/** Local editable copy of records */
const localRecords = ref([])

watch(() => props.records, (recs) => {
  localRecords.value = (recs || []).map((r) => ({
    ...r,
    nextDueDate: r.next_due_date || r.nextDueDate || '',
    recordType: r.record_type || r.recordType || '',
    _editing: false,
  }))
}, { immediate: true })

/** Records grouped by record_type */
const groupedRecords = computed(() => {
  const groups = {}
  for (const r of localRecords.value) {
    const type = r.recordType || r.record_type || 'other'
    if (!groups[type]) groups[type] = { type, records: [] }
    groups[type].records.push(r)
  }
  return Object.values(groups)
})

function addRecord(type) {
  localRecords.value.push({
    _tempId: `temp-${++tempIdCounter}`,
    _editing: true,
    recordType: type,
    name: '',
    status: '',
    nextDueDate: '',
    certificate: '',
  })
}

function addRecordType() {
  const type = newRecordType.value.trim().toLowerCase().replace(/\s+/g, '_')
  if (!type) return
  addRecord(type)
  newRecordType.value = ''
}

function formatDate(d) {
  if (!d) return ''
  return new Date(d).toLocaleDateString()
}

function statusBadge(status) {
  const map = { done: 'badge-success', pending: 'badge-warning', overdue: 'badge-error' }
  return map[status] || 'badge-ghost'
}

function expiryBadge(status) {
  const map = { expired: 'badge-error', expiring_soon: 'badge-warning', valid: 'badge-success' }
  return map[status] || 'badge-ghost'
}

async function saveAll() {
  saving.value = true
  error.value = ''
  try {
    const payload = localRecords.value.map((r) => ({
      id: r.id || undefined,
      recordType: r.recordType || r.record_type,
      name: r.name,
      status: r.status,
      nextDueDate: r.nextDueDate || null,
      certificate: r.certificate,
    }))
    const updated = await upsertRecords(props.resourceId, payload)
    emit('updated', updated)
  } catch (err) {
    error.value = err?.data?.message || err?.message || 'Failed to save records'
  } finally {
    saving.value = false
  }
}
</script>
