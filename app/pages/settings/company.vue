<template>
  <div class="p-4 max-w-2xl mx-auto space-y-6">
    <h1 class="text-2xl font-bold">Company Profile</h1>

    <!-- Forbidden -->
    <div v-if="!isAdmin" class="alert alert-error">
      <span>You do not have permission to access this page.</span>
    </div>

    <div v-else-if="loading" class="flex justify-center py-12">
      <span class="loading loading-spinner loading-lg" />
    </div>

    <template v-else-if="company">
      <!-- Logo -->
      <div class="card bg-base-100 shadow">
        <div class="card-body">
          <h2 class="card-title text-lg">Company Logo</h2>
          <PhotoUploader
            :model-value="company.logo || ''"
            entity-type="company_logo"
            :entity-id="company.id"
            :placeholder="company.name"
            @update:model-value="handleLogoChange"
          />
        </div>
      </div>

      <!-- Company details -->
      <div class="card bg-base-100 shadow">
        <div class="card-body">
          <h2 class="card-title text-lg">Business Details</h2>
          <form @submit.prevent="handleSave">
            <div class="form-control mb-3">
              <label class="label"><span class="label-text">Company name</span></label>
              <input v-model="form.name" type="text" class="input input-bordered w-full" placeholder="Company name" />
            </div>
            <div class="form-control mb-3">
              <label class="label"><span class="label-text">Address</span></label>
              <input v-model="form.address" type="text" class="input input-bordered w-full" placeholder="Address" />
            </div>
            <div class="grid grid-cols-2 gap-3 mb-3">
              <div class="form-control">
                <label class="label"><span class="label-text">City</span></label>
                <input v-model="form.city" type="text" class="input input-bordered w-full" placeholder="City" />
              </div>
              <div class="form-control">
                <label class="label"><span class="label-text">Postcode</span></label>
                <input v-model="form.postcode" type="text" class="input input-bordered w-full" placeholder="Postcode" />
              </div>
            </div>
            <div class="form-control mb-3">
              <label class="label"><span class="label-text">Business type</span></label>
              <input v-model="form.business_type" type="text" class="input input-bordered w-full" placeholder="e.g. Dog Walking, Hair Salon" />
            </div>
            <div class="form-control mb-4">
              <label class="label"><span class="label-text">About us</span></label>
              <textarea v-model="form.about" class="textarea textarea-bordered w-full" rows="4" placeholder="Tell clients about your business" />
            </div>

            <div v-if="saveError" class="alert alert-error mb-3">
              <span>{{ saveError }}</span>
            </div>
            <div v-if="saveSuccess" class="alert alert-success mb-3">
              <span>{{ saveSuccess }}</span>
            </div>
            <button type="submit" class="btn btn-primary" :disabled="saving">
              <span v-if="saving" class="loading loading-spinner loading-sm" />
              Save Changes
            </button>
          </form>
        </div>
      </div>

      <!-- Contacts -->
      <div class="card bg-base-100 shadow">
        <div class="card-body">
          <h2 class="card-title text-lg">Contact Information</h2>
          <form @submit.prevent="handleSaveContacts">
            <div class="form-control mb-3">
              <label class="label"><span class="label-text">Email</span></label>
              <input v-model="contacts.email" type="email" class="input input-bordered w-full" placeholder="company@example.com" />
            </div>
            <div class="form-control mb-3">
              <label class="label"><span class="label-text">Phone</span></label>
              <input v-model="contacts.phone" type="tel" class="input input-bordered w-full" placeholder="+44 7700 900000" />
            </div>
            <div class="form-control mb-3">
              <label class="label"><span class="label-text">Website</span></label>
              <input v-model="contacts.website" type="url" class="input input-bordered w-full" placeholder="https://example.com" />
            </div>
            <div class="form-control mb-3">
              <label class="label"><span class="label-text">Facebook</span></label>
              <input v-model="contacts.facebook" type="url" class="input input-bordered w-full" placeholder="https://facebook.com/yourpage" />
            </div>
            <div class="form-control mb-3">
              <label class="label"><span class="label-text">Instagram</span></label>
              <input v-model="contacts.instagram" type="text" class="input input-bordered w-full" placeholder="@yourhandle" />
            </div>
            <div class="form-control mb-4">
              <label class="label"><span class="label-text">Twitter</span></label>
              <input v-model="contacts.twitter" type="text" class="input input-bordered w-full" placeholder="@yourhandle" />
            </div>

            <div v-if="contactsError" class="alert alert-error mb-3">
              <span>{{ contactsError }}</span>
            </div>
            <div v-if="contactsSuccess" class="alert alert-success mb-3">
              <span>{{ contactsSuccess }}</span>
            </div>
            <button type="submit" class="btn btn-primary" :disabled="savingContacts">
              <span v-if="savingContacts" class="loading loading-spinner loading-sm" />
              Save Contacts
            </button>
          </form>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { validateUpdateCompany } from '~/shared/company.js'

definePageMeta({
  layout: 'default',
  middleware: 'auth',
})

const { company, loading, fetchCompany, updateCompany } = useCompany()
const { isAdmin } = usePermissions()

const form = ref({ name: '', address: '', city: '', postcode: '', business_type: '', about: '' })
const contacts = ref({ email: '', phone: '', website: '', facebook: '', instagram: '', twitter: '' })

const saving = ref(false)
const saveError = ref('')
const saveSuccess = ref('')

const savingContacts = ref(false)
const contactsError = ref('')
const contactsSuccess = ref('')

onMounted(async () => {
  if (!isAdmin.value) return
  await fetchCompany()
  if (company.value) {
    form.value = {
      name: company.value.name || '',
      address: company.value.address || '',
      city: company.value.city || '',
      postcode: company.value.postcode || '',
      business_type: company.value.business_type || '',
      about: company.value.about || '',
    }
    const c = company.value.contacts || {}
    contacts.value = {
      email: c.email || '',
      phone: c.phone || '',
      website: c.website || '',
      facebook: c.facebook || '',
      instagram: c.instagram || '',
      twitter: c.twitter || '',
    }
  }
})

async function handleSave() {
  saveError.value = ''
  saveSuccess.value = ''

  const errors = validateUpdateCompany(form.value)
  if (errors.length) {
    saveError.value = errors[0]
    return
  }

  saving.value = true
  try {
    await updateCompany(form.value)
    saveSuccess.value = 'Company profile updated'
  } catch (err) {
    saveError.value = err?.data?.message || err?.message || 'Failed to update company'
  } finally {
    saving.value = false
  }
}

async function handleSaveContacts() {
  contactsError.value = ''
  contactsSuccess.value = ''

  savingContacts.value = true
  try {
    await updateCompany({ ...form.value, contacts: contacts.value })
    contactsSuccess.value = 'Contacts updated'
  } catch (err) {
    contactsError.value = err?.data?.message || err?.message || 'Failed to update contacts'
  } finally {
    savingContacts.value = false
  }
}

async function handleLogoChange(url) {
  try {
    await updateCompany({ name: company.value?.name, logo: url || '' })
  } catch (err) {
    console.error('Logo update failed:', err)
  }
}
</script>
