<template>
  <form class="space-y-4" @submit.prevent="handleSubmit">
    <!-- Tabs -->
    <div role="tablist" class="tabs tabs-bordered">
      <button
        v-for="tab in visibleTabs"
        :key="tab.key"
        role="tab"
        class="tab"
        :class="{ 'tab-active': activeTab === tab.key }"
        type="button"
        @click="activeTab = tab.key"
      >
        {{ tab.label }}
      </button>
    </div>

    <!-- Basic Info Tab -->
    <div v-show="activeTab === 'basic'" class="space-y-4">
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div class="form-control">
          <label class="label"><span class="label-text">Name *</span></label>
          <input v-model="form.name" type="text" class="input input-bordered w-full" placeholder="Full name" required />
        </div>
        <div class="form-control">
          <label class="label"><span class="label-text">Phone *</span></label>
          <input v-model="form.phone" type="tel" class="input input-bordered w-full" placeholder="+44..." required />
        </div>
      </div>

      <div class="form-control">
        <label class="label"><span class="label-text">Email</span></label>
        <input v-model="form.email" type="email" class="input input-bordered w-full" placeholder="email@example.com" />
      </div>

      <div class="divider text-sm">Address</div>
      <div class="form-control">
        <label class="label"><span class="label-text">Address</span></label>
        <input v-model="form.address" type="text" class="input input-bordered w-full" />
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div class="form-control">
          <label class="label"><span class="label-text">City</span></label>
          <input v-model="form.city" type="text" class="input input-bordered w-full" />
        </div>
        <div class="form-control">
          <label class="label"><span class="label-text">Postcode</span></label>
          <input v-model="form.postcode" type="text" class="input input-bordered w-full" />
        </div>
      </div>
    </div>

    <!-- Emergency Tab -->
    <div v-show="activeTab === 'emergency'" class="space-y-4">
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div class="form-control">
          <label class="label"><span class="label-text">Emergency contact name</span></label>
          <input v-model="form.emergencyName" type="text" class="input input-bordered w-full" />
        </div>
        <div class="form-control">
          <label class="label"><span class="label-text">Emergency phone</span></label>
          <input v-model="form.emergencyNumber" type="tel" class="input input-bordered w-full" />
        </div>
      </div>
      <div class="form-control">
        <label class="label"><span class="label-text">Emergency email</span></label>
        <input v-model="form.emergencyEmail" type="email" class="input input-bordered w-full" />
      </div>
    </div>

    <!-- House Access Tab -->
    <div v-show="activeTab === 'access'" class="space-y-4">
      <div class="form-control">
        <label class="label"><span class="label-text">House access</span></label>
        <select v-model="form.houseAccess" class="select select-bordered w-full">
          <option value="">Not specified</option>
          <option value="key_safe">Key safe</option>
          <option value="key_held">Key held by business</option>
          <option value="someone_home">Someone home</option>
          <option value="other">Other</option>
        </select>
      </div>
      <div class="form-control">
        <label class="label"><span class="label-text">Access notes</span></label>
        <textarea v-model="form.houseAccessNote" class="textarea textarea-bordered w-full" rows="3" placeholder="Key safe code, instructions, etc." />
      </div>
    </div>

    <!-- Settings Tab -->
    <div v-show="activeTab === 'settings'" class="space-y-4">
      <div class="form-control">
        <label class="label"><span class="label-text">Default staff</span></label>
        <input v-model="form.defaultStaffId" type="text" class="input input-bordered w-full" placeholder="Staff member ID" />
      </div>
      <div class="form-control">
        <label class="label"><span class="label-text">Group</span></label>
        <select v-model="form.groupId" class="select select-bordered w-full">
          <option value="">No group</option>
          <option v-for="g in groups" :key="g.id" :value="g.id">{{ g.name }}</option>
        </select>
      </div>
      <div class="form-control">
        <label class="label"><span class="label-text">Color</span></label>
        <input v-model="form.color" type="color" class="input input-bordered w-16 h-10 p-1 cursor-pointer" />
      </div>
      <div class="form-control">
        <label class="label cursor-pointer justify-start gap-2">
          <input v-model="form.canBook" type="checkbox" class="toggle toggle-primary" />
          <span class="label-text">Booking enabled</span>
        </label>
      </div>
    </div>

    <!-- Notes Tab -->
    <div v-show="activeTab === 'notes'" class="space-y-4">
      <div class="form-control">
        <label class="label"><span class="label-text">Notes (searchable)</span></label>
        <textarea v-model="notesSearchableText" class="textarea textarea-bordered w-full" rows="4" placeholder="Notes visible in search results..." />
      </div>
      <div class="form-control">
        <label class="label"><span class="label-text">Private notes</span></label>
        <textarea v-model="notesNonSearchableText" class="textarea textarea-bordered w-full" rows="4" placeholder="Private notes not included in search..." />
      </div>
    </div>

    <!-- Error / Success -->
    <div v-if="error" class="alert alert-error">
      <span>{{ error }}</span>
    </div>
    <div v-if="success" class="alert alert-success">
      <span>{{ success }}</span>
    </div>

    <!-- Actions -->
    <div class="flex gap-2 pt-2">
      <button type="submit" class="btn btn-primary" :disabled="saving">
        <span v-if="saving" class="loading loading-spinner loading-xs" />
        {{ isCreate ? 'Create Client' : 'Save Changes' }}
      </button>
      <NuxtLink to="/clients" class="btn btn-ghost">Cancel</NuxtLink>
    </div>
  </form>
</template>

<script setup>
import { validateCreateUser, validateUpdateUser } from '~/shared/user.js'

/**
 * ClientForm — merged form with mode prop (create/edit/profile).
 * Tabs: Basic Info, Emergency, House Access, Settings, Notes.
 * Validates: Requirements 6.1, 6.2, 6.6, 6.8, 6.11, 6.12
 */
const props = defineProps({
  /** 'create' | 'edit' | 'profile' */
  mode: { type: String, default: 'create' },
  /** Existing client data (null for create mode) */
  client: { type: Object, default: null },
})

const emit = defineEmits(['saved'])

const { createClient, updateClient, groups, fetchGroups } = useClients()

const isCreate = computed(() => props.mode === 'create')

const allTabs = [
  { key: 'basic', label: 'Basic Info' },
  { key: 'emergency', label: 'Emergency' },
  { key: 'access', label: 'House Access' },
  { key: 'settings', label: 'Settings' },
  { key: 'notes', label: 'Notes' },
]

const visibleTabs = computed(() => {
  if (props.mode === 'profile') {
    return allTabs.filter((t) => ['basic', 'emergency'].includes(t.key))
  }
  return allTabs
})

const activeTab = ref('basic')

const form = ref({
  name: '',
  phone: '',
  email: '',
  address: '',
  city: '',
  postcode: '',
  emergencyName: '',
  emergencyNumber: '',
  emergencyEmail: '',
  houseAccess: '',
  houseAccessNote: '',
  defaultStaffId: '',
  groupId: '',
  color: '#3b82f6',
  canBook: true,
})

const notesSearchableText = ref('')
const notesNonSearchableText = ref('')

const saving = ref(false)
const error = ref('')
const success = ref('')

// Load groups for the settings tab
onMounted(() => {
  fetchGroups()
})

// Populate form from existing client
watch(
  () => props.client,
  (c) => {
    if (!c) return
    form.value = {
      name: c.user_name || c.name || '',
      phone: c.user_phone || c.phone || '',
      email: c.user_email || c.email || '',
      address: c.address || '',
      city: c.city || '',
      postcode: c.postcode || '',
      emergencyName: c.emergency_name || '',
      emergencyNumber: c.emergency_number || '',
      emergencyEmail: c.emergency_email || '',
      houseAccess: c.house_access || '',
      houseAccessNote: c.house_access_note || '',
      defaultStaffId: c.default_staff_id || '',
      groupId: c.group_id || '',
      color: c.color || '#3b82f6',
      canBook: c.can_book !== false,
    }
    notesSearchableText.value = (c.notes_searchable || []).join('\n')
    notesNonSearchableText.value = (c.notes_non_searchable || []).join('\n')
  },
  { immediate: true },
)

async function handleSubmit() {
  error.value = ''
  success.value = ''

  const payload = { ...form.value }

  // Convert notes text to arrays
  payload.notesSearchable = notesSearchableText.value
    ? notesSearchableText.value.split('\n').filter(Boolean)
    : []
  payload.notesNonSearchable = notesNonSearchableText.value
    ? notesNonSearchableText.value.split('\n').filter(Boolean)
    : []

  // Validate
  if (isCreate.value) {
    const errors = validateCreateUser({ ...payload, role: 'client' })
    if (errors.length) {
      error.value = errors[0]
      return
    }
  } else {
    const errors = validateUpdateUser(payload)
    if (errors.length) {
      error.value = errors[0]
      return
    }
  }

  saving.value = true
  try {
    let result
    if (isCreate.value) {
      result = await createClient(payload)
    } else {
      const clientId = props.client?.id || props.client?.membership_id
      result = await updateClient(clientId, payload)
    }
    success.value = isCreate.value ? 'Client created' : 'Client updated'
    emit('saved', result)
  } catch (err) {
    error.value = err?.data?.message || err?.message || 'Failed to save client'
  } finally {
    saving.value = false
  }
}
</script>
