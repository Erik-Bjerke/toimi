<template>
  <div class="space-y-4">
    <!-- Global actions -->
    <div class="flex gap-2">
      <button type="button" class="btn btn-sm btn-outline" @click="selectAll">Select All Permissions</button>
      <button type="button" class="btn btn-sm btn-outline" @click="clearAll">Clear All</button>
    </div>

    <!-- Permission groups -->
    <div class="space-y-2">
      <div v-for="group in permissionGroups" :key="group.key" class="collapse collapse-arrow bg-base-200 rounded-lg">
        <input type="checkbox" class="peer" />
        <div class="collapse-title font-medium flex items-center gap-2">
          {{ group.label }}
          <span class="badge badge-sm badge-outline">
            {{ selectedCountForGroup(group) }}/{{ group.permissions.length }}
          </span>
        </div>
        <div class="collapse-content">
          <!-- Group actions -->
          <div class="flex gap-2 mb-3 pt-1">
            <button type="button" class="btn btn-xs btn-outline" @click="selectGroup(group)">Select All</button>
            <button type="button" class="btn btn-xs btn-outline" @click="deselectGroup(group)">Deselect All</button>
          </div>
          <!-- Individual permissions -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label
              v-for="perm in group.permissions"
              :key="perm.value"
              class="label cursor-pointer justify-start gap-2"
            >
              <input
                type="checkbox"
                class="checkbox checkbox-sm checkbox-primary"
                :checked="selected.includes(perm.value)"
                @change="togglePermission(perm.value)"
              />
              <span class="label-text">{{ perm.label }}</span>
            </label>
          </div>
        </div>
      </div>
    </div>

    <!-- Error / Success -->
    <div v-if="error" class="alert alert-error">
      <span>{{ error }}</span>
    </div>
    <div v-if="success" class="alert alert-success">
      <span>{{ success }}</span>
    </div>

    <!-- Save -->
    <div class="pt-2">
      <button type="button" class="btn btn-primary" :disabled="saving" @click="handleSave">
        <span v-if="saving" class="loading loading-spinner loading-xs" />
        Save Permissions
      </button>
    </div>
  </div>
</template>

<script setup>
/**
 * PermissionsEditor — granular permission assignment UI for all 10 permission groups.
 * Displays collapsible sections with checkboxes, select/deselect per group and globally.
 * Validates: Requirements 5.5, 5.6
 */
const props = defineProps({
  /** Staff membership ID */
  staffId: { type: String, required: true },
  /** Current permissions array */
  permissions: { type: Array, default: () => [] },
})

const emit = defineEmits(['saved'])

const { assignPermissions } = useStaff()

const selected = ref([...props.permissions])
const saving = ref(false)
const error = ref('')
const success = ref('')

// Sync when props change
watch(
  () => props.permissions,
  (perms) => {
    selected.value = [...perms]
  },
)

/**
 * Permission groups matching server/utils/permissions.js
 */
const permissionGroups = [
  {
    key: 'BOOKINGS',
    label: 'Bookings',
    permissions: [
      { value: 'BOOKINGS_VIEW', label: 'View' },
      { value: 'BOOKINGS_CREATE', label: 'Create' },
      { value: 'BOOKINGS_EDIT', label: 'Edit' },
      { value: 'BOOKINGS_DELETE', label: 'Delete' },
      { value: 'BOOKINGS_CANCEL', label: 'Cancel' },
      { value: 'BOOKINGS_RESCHEDULE', label: 'Reschedule' },
      { value: 'BOOKINGS_ASSIGN_STAFF', label: 'Assign Staff' },
      { value: 'BOOKINGS_BULK_CANCEL', label: 'Bulk Cancel' },
      { value: 'BOOKINGS_MARK_PAID', label: 'Mark Paid' },
      { value: 'BOOKINGS_VIEW_PAYMENTS', label: 'View Payments' },
      { value: 'BOOKINGS_REORDER', label: 'Reorder' },
      { value: 'BOOKINGS_CHECK_IN_OUT', label: 'Check In/Out' },
    ],
  },
  {
    key: 'RECURRING',
    label: 'Recurring Bookings',
    permissions: [
      { value: 'RECURRING_VIEW', label: 'View' },
      { value: 'RECURRING_CREATE', label: 'Create' },
      { value: 'RECURRING_EDIT', label: 'Edit' },
      { value: 'RECURRING_DELETE', label: 'Delete' },
    ],
  },
  {
    key: 'CLIENTS',
    label: 'Clients',
    permissions: [
      { value: 'CLIENTS_VIEW', label: 'View' },
      { value: 'CLIENTS_CREATE', label: 'Create' },
      { value: 'CLIENTS_EDIT', label: 'Edit' },
      { value: 'CLIENTS_DELETE', label: 'Delete' },
      { value: 'CLIENTS_EXPORT', label: 'Export' },
    ],
  },
  {
    key: 'CLIENTS_GROUPS',
    label: 'Client Groups',
    permissions: [
      { value: 'CLIENTS_GROUPS_VIEW', label: 'View' },
      { value: 'CLIENTS_GROUPS_CREATE', label: 'Create' },
      { value: 'CLIENTS_GROUPS_EDIT', label: 'Edit' },
      { value: 'CLIENTS_GROUPS_DELETE', label: 'Delete' },
    ],
  },
  {
    key: 'INVOICES',
    label: 'Invoices',
    permissions: [
      { value: 'INVOICES_VIEW', label: 'View' },
      { value: 'INVOICES_CREATE', label: 'Create' },
      { value: 'INVOICES_EDIT', label: 'Edit' },
      { value: 'INVOICES_DELETE', label: 'Delete' },
    ],
  },
  {
    key: 'RESOURCES',
    label: 'Resources',
    permissions: [
      { value: 'RESOURCES_VIEW', label: 'View' },
      { value: 'RESOURCES_CREATE', label: 'Create' },
      { value: 'RESOURCES_EDIT', label: 'Edit' },
    ],
  },
  {
    key: 'SERVICES',
    label: 'Services',
    permissions: [
      { value: 'SERVICES_VIEW', label: 'View' },
      { value: 'SERVICES_CREATE', label: 'Create' },
      { value: 'SERVICES_EDIT', label: 'Edit' },
      { value: 'SERVICES_DELETE', label: 'Delete' },
    ],
  },
  {
    key: 'TEAM',
    label: 'Team',
    permissions: [
      { value: 'TEAM_VIEW', label: 'View' },
      { value: 'TEAM_CREATE', label: 'Create' },
      { value: 'TEAM_EDIT', label: 'Edit' },
      { value: 'TEAM_DELETE', label: 'Delete' },
    ],
  },
  {
    key: 'SETTINGS',
    label: 'Settings',
    permissions: [
      { value: 'SETTINGS_VIEW', label: 'View' },
      { value: 'SETTINGS_EDIT_COMPANY', label: 'Edit Company' },
      { value: 'SETTINGS_EDIT_APP', label: 'Edit App' },
      { value: 'SETTINGS_EDIT_NOTIFICATIONS', label: 'Edit Notifications' },
      { value: 'SETTINGS_EDIT_POLICIES', label: 'Edit Policies' },
      { value: 'SETTINGS_EDIT_SUBSCRIPTION', label: 'Edit Subscription' },
      { value: 'SETTINGS_EXPORT_DATA', label: 'Export Data' },
    ],
  },
  {
    key: 'CHAT',
    label: 'Chat',
    permissions: [
      { value: 'CHAT_VIEW', label: 'View' },
      { value: 'CHAT_SEND', label: 'Send' },
    ],
  },
]

function selectedCountForGroup(group) {
  return group.permissions.filter((p) => selected.value.includes(p.value)).length
}

function togglePermission(value) {
  const idx = selected.value.indexOf(value)
  if (idx >= 0) {
    selected.value.splice(idx, 1)
  } else {
    selected.value.push(value)
  }
}

function selectGroup(group) {
  for (const perm of group.permissions) {
    if (!selected.value.includes(perm.value)) {
      selected.value.push(perm.value)
    }
  }
}

function deselectGroup(group) {
  const values = group.permissions.map((p) => p.value)
  selected.value = selected.value.filter((v) => !values.includes(v))
}

function selectAll() {
  const all = permissionGroups.flatMap((g) => g.permissions.map((p) => p.value))
  selected.value = [...all]
}

function clearAll() {
  selected.value = []
}

async function handleSave() {
  error.value = ''
  success.value = ''
  saving.value = true
  try {
    const result = await assignPermissions(props.staffId, selected.value)
    success.value = 'Permissions updated'
    emit('saved', result)
  } catch (err) {
    error.value = err?.data?.message || err?.message || 'Failed to update permissions'
  } finally {
    saving.value = false
  }
}
</script>
