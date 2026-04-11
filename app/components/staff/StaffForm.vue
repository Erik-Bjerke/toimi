<template>
  <form class="space-y-4" @submit.prevent="handleSubmit">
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
        {{ isCreate ? 'Create Staff Member' : 'Save Changes' }}
      </button>
      <NuxtLink to="/staff" class="btn btn-ghost">Cancel</NuxtLink>
    </div>
  </form>
</template>

<script setup>
import { validateCreateUser, validateUpdateUser } from '~/shared/user.js'

/**
 * StaffForm — staff member form with mode prop (create/edit).
 * Fields: name, phone, email, address, city, postcode.
 * Does NOT include permissions editing (that's in PermissionsEditor).
 * Validates: Requirements 7.2, 7.3
 */
const props = defineProps({
  /** 'create' | 'edit' */
  mode: { type: String, default: 'create' },
  /** Existing staff data (null for create mode) */
  member: { type: Object, default: null },
})

const emit = defineEmits(['saved'])

const { createStaffMember, updateStaffMember } = useStaff()

const isCreate = computed(() => props.mode === 'create')

const form = ref({
  name: '',
  phone: '',
  email: '',
  address: '',
  city: '',
  postcode: '',
})

const saving = ref(false)
const error = ref('')
const success = ref('')

// Populate form from existing staff member
watch(
  () => props.member,
  (m) => {
    if (!m) return
    form.value = {
      name: m.user_name || m.name || '',
      phone: m.user_phone || m.phone || '',
      email: m.user_email || m.email || '',
      address: m.address || '',
      city: m.city || '',
      postcode: m.postcode || '',
    }
  },
  { immediate: true },
)

async function handleSubmit() {
  error.value = ''
  success.value = ''

  const payload = { ...form.value }

  // Validate
  if (isCreate.value) {
    const errors = validateCreateUser({ ...payload, role: 'staff' })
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
      result = await createStaffMember(payload)
    } else {
      const staffId = props.member?.id
      result = await updateStaffMember(staffId, payload)
    }
    success.value = isCreate.value ? 'Staff member created' : 'Staff member updated'
    emit('saved', result)
  } catch (err) {
    error.value = err?.data?.message || err?.message || 'Failed to save staff member'
  } finally {
    saving.value = false
  }
}
</script>
