<template>
  <div class="p-4 lg:p-6 max-w-2xl mx-auto space-y-5">
    <!-- Forbidden -->
    <div v-if="!isAdmin" class="alert alert-error">
      <Icon name="heroicons:shield-exclamation" class="w-5 h-5" />
      <span>You do not have permission to access this page.</span>
    </div>

    <div v-else-if="loading" class="flex justify-center py-16">
      <span class="loading loading-spinner loading-md text-primary" />
    </div>

    <template v-else-if="company">
      <!-- Logo -->
      <div class="card bg-base-100 shadow-sm">
        <div class="card-body p-5">
          <h2 class="text-sm font-semibold text-base-content/70 uppercase tracking-wider mb-3">Logo</h2>
          <UiPhotoUploader
            :model-value="company.logo || ''"
            entity-type="company_logo"
            :entity-id="company.id"
            :placeholder="company.name"
            @update:model-value="handleLogoChange"
          />
        </div>
      </div>

      <!-- Company details -->
      <div class="card bg-base-100 shadow-sm">
        <div class="card-body p-5">
          <h2 class="text-sm font-semibold text-base-content/70 uppercase tracking-wider mb-4">Business Details</h2>
          <form class="space-y-3" @submit.prevent="handleSave">
            <fieldset class="fieldset">
              <legend class="fieldset-legend">Company name</legend>
              <input v-model="form.name" type="text" class="input w-full" placeholder="Company name" />
            </fieldset>
            <fieldset class="fieldset">
              <legend class="fieldset-legend">Address</legend>
              <input v-model="form.address" type="text" class="input w-full" placeholder="Address" />
            </fieldset>
            <div class="grid grid-cols-2 gap-3">
              <fieldset class="fieldset">
                <legend class="fieldset-legend">City</legend>
                <input v-model="form.city" type="text" class="input w-full" placeholder="City" />
              </fieldset>
              <fieldset class="fieldset">
                <legend class="fieldset-legend">Postcode</legend>
                <input v-model="form.postcode" type="text" class="input w-full" placeholder="Postcode" />
              </fieldset>
            </div>
            <fieldset class="fieldset">
              <legend class="fieldset-legend">Business type</legend>
              <input v-model="form.business_type" type="text" class="input w-full" placeholder="e.g. Dog Walking, Hair Salon" />
            </fieldset>
            <fieldset class="fieldset">
              <legend class="fieldset-legend">About us</legend>
              <textarea v-model="form.about" class="textarea w-full" rows="3" placeholder="Tell clients about your business" />
            </fieldset>

            <div v-if="saveError" class="alert alert-error alert-sm">
              <span class="text-sm">{{ saveError }}</span>
            </div>
            <div v-if="saveSuccess" class="alert alert-success alert-sm">
              <span class="text-sm">{{ saveSuccess }}</span>
            </div>
            <button type="submit" class="btn btn-primary btn-sm" :disabled="saving">
              <span v-if="saving" class="loading loading-spinner loading-xs" />
              Save Changes
            </button>
          </form>
        </div>
      </div>

      <!-- Contacts -->
      <div class="card bg-base-100 shadow-sm">
        <div class="card-body p-5">
          <h2 class="text-sm font-semibold text-base-content/70 uppercase tracking-wider mb-4">Contact Information</h2>
          <form class="space-y-3" @submit.prevent="handleSaveContacts">
            <fieldset class="fieldset">
              <legend class="fieldset-legend">Email</legend>
              <input v-model="contacts.email" type="email" class="input w-full" placeholder="company@example.com" />
            </fieldset>
            <fieldset class="fieldset">
              <legend class="fieldset-legend">Phone</legend>
              <input v-model="contacts.phone" type="tel" class="input w-full" placeholder="+44 7700 900000" />
            </fieldset>
            <fieldset class="fieldset">
              <legend class="fieldset-legend">Website</legend>
              <input v-model="contacts.website" type="url" class="input w-full" placeholder="https://example.com" />
            </fieldset>
            <fieldset class="fieldset">
              <legend class="fieldset-legend">Facebook</legend>
              <input v-model="contacts.facebook" type="url" class="input w-full" placeholder="https://facebook.com/yourpage" />
            </fieldset>
            <fieldset class="fieldset">
              <legend class="fieldset-legend">Instagram</legend>
              <input v-model="contacts.instagram" type="text" class="input w-full" placeholder="@yourhandle" />
            </fieldset>
            <fieldset class="fieldset">
              <legend class="fieldset-legend">Twitter</legend>
              <input v-model="contacts.twitter" type="text" class="input w-full" placeholder="@yourhandle" />
            </fieldset>

            <div v-if="contactsError" class="alert alert-error alert-sm">
              <span class="text-sm">{{ contactsError }}</span>
            </div>
            <div v-if="contactsSuccess" class="alert alert-success alert-sm">
              <span class="text-sm">{{ contactsSuccess }}</span>
            </div>
            <button type="submit" class="btn btn-primary btn-sm" :disabled="savingContacts">
              <span v-if="savingContacts" class="loading loading-spinner loading-xs" />
              Save Contacts
            </button>
          </form>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { validateUpdateCompany } from '~~/shared/company.js'

definePageMeta({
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
