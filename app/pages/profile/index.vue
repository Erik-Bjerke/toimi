<template>
  <div class="p-4 max-w-2xl mx-auto space-y-6">
    <h1 class="text-2xl font-bold">My Profile</h1>

    <div v-if="loading" class="flex justify-center py-12">
      <span class="loading loading-spinner loading-lg" />
    </div>

    <template v-else-if="profile">
      <!-- Photo section -->
      <div class="card bg-base-100 shadow">
        <div class="card-body">
          <h2 class="card-title text-lg">Profile Photo</h2>
          <PhotoUploader
            :model-value="profile.photo || ''"
            entity-type="user_photo"
            :entity-id="profile.id"
            :placeholder="profile.name"
            @update:model-value="handlePhotoChange"
          />
        </div>
      </div>

      <!-- Personal info -->
      <div class="card bg-base-100 shadow">
        <div class="card-body">
          <h2 class="card-title text-lg">Personal Information</h2>
          <form @submit.prevent="handleUpdateProfile">
            <div class="form-control mb-3">
              <label class="label"><span class="label-text">Name</span></label>
              <input
                v-model="form.name"
                type="text"
                class="input input-bordered w-full"
                placeholder="Your name"
              />
            </div>
            <div class="form-control mb-3">
              <label class="label"><span class="label-text">Phone</span></label>
              <input
                v-model="form.phone"
                type="tel"
                class="input input-bordered w-full"
                placeholder="+44 7700 900000"
                disabled
              />
              <label class="label">
                <span class="label-text-alt text-base-content/50">Phone cannot be changed</span>
              </label>
            </div>
            <div class="form-control mb-4">
              <label class="label"><span class="label-text">Email</span></label>
              <input
                :value="profile.email || ''"
                type="email"
                class="input input-bordered w-full"
                disabled
              />
              <label class="label">
                <span class="label-text-alt text-base-content/50">Use the section below to change email</span>
              </label>
            </div>
            <div v-if="profileError" class="alert alert-error mb-3">
              <span>{{ profileError }}</span>
            </div>
            <div v-if="profileSuccess" class="alert alert-success mb-3">
              <span>{{ profileSuccess }}</span>
            </div>
            <button type="submit" class="btn btn-primary" :disabled="saving">
              <span v-if="saving" class="loading loading-spinner loading-sm" />
              Save Changes
            </button>
          </form>
        </div>
      </div>

      <!-- Email change -->
      <div class="card bg-base-100 shadow">
        <div class="card-body">
          <h2 class="card-title text-lg">Change Email</h2>
          <form @submit.prevent="handleEmailChange">
            <div class="form-control mb-3">
              <label class="label"><span class="label-text">New email address</span></label>
              <input
                v-model="emailForm.newEmail"
                type="email"
                class="input input-bordered w-full"
                placeholder="new@example.com"
              />
            </div>
            <div v-if="emailForm.tokenSent" class="form-control mb-3">
              <label class="label"><span class="label-text">Verification code</span></label>
              <input
                v-model="emailForm.token"
                type="text"
                class="input input-bordered w-full"
                placeholder="Enter verification code"
              />
            </div>
            <div v-if="emailError" class="alert alert-error mb-3">
              <span>{{ emailError }}</span>
            </div>
            <div v-if="emailSuccess" class="alert alert-success mb-3">
              <span>{{ emailSuccess }}</span>
            </div>
            <button type="submit" class="btn btn-outline" :disabled="savingEmail">
              <span v-if="savingEmail" class="loading loading-spinner loading-sm" />
              {{ emailForm.tokenSent ? 'Verify' : 'Request Change' }}
            </button>
          </form>
        </div>
      </div>

      <!-- Password change -->
      <div class="card bg-base-100 shadow">
        <div class="card-body">
          <h2 class="card-title text-lg">Change Password</h2>
          <form @submit.prevent="handlePasswordChange">
            <div class="form-control mb-3">
              <label class="label"><span class="label-text">Current password</span></label>
              <input
                v-model="passwordForm.currentPassword"
                type="password"
                class="input input-bordered w-full"
                placeholder="Current password (leave blank if not set)"
              />
            </div>
            <div class="form-control mb-4">
              <label class="label"><span class="label-text">New password</span></label>
              <input
                v-model="passwordForm.newPassword"
                type="password"
                class="input input-bordered w-full"
                placeholder="New password"
              />
            </div>
            <div v-if="passwordError" class="alert alert-error mb-3">
              <span>{{ passwordError }}</span>
            </div>
            <div v-if="passwordSuccess" class="alert alert-success mb-3">
              <span>{{ passwordSuccess }}</span>
            </div>
            <button type="submit" class="btn btn-outline" :disabled="savingPassword">
              <span v-if="savingPassword" class="loading loading-spinner loading-sm" />
              Update Password
            </button>
          </form>
        </div>
      </div>

      <!-- Danger zone -->
      <div class="card bg-base-100 shadow border border-error/20">
        <div class="card-body">
          <h2 class="card-title text-lg text-error">Danger Zone</h2>
          <p class="text-sm text-base-content/70">
            Want to delete your account? This action cannot be easily undone.
          </p>
          <div class="card-actions">
            <NuxtLink to="/profile/delete" class="btn btn-error btn-outline btn-sm">
              Delete Account
            </NuxtLink>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { validateUpdateUser, isValidEmail } from '~/shared/user.js'

definePageMeta({
  layout: 'default',
  middleware: 'auth',
})

const { profile, loading, fetchProfile, updateProfile: apiUpdateProfile, updatePhoto, removePhoto } = useProfile()
const { setPassword } = useAuth()

const form = ref({ name: '' })
const saving = ref(false)
const profileError = ref('')
const profileSuccess = ref('')

const emailForm = ref({ newEmail: '', token: '', tokenSent: false })
const savingEmail = ref(false)
const emailError = ref('')
const emailSuccess = ref('')

const passwordForm = ref({ currentPassword: '', newPassword: '' })
const savingPassword = ref(false)
const passwordError = ref('')
const passwordSuccess = ref('')

onMounted(async () => {
  await fetchProfile()
  if (profile.value) {
    form.value.name = profile.value.name || ''
  }
})

watch(profile, (val) => {
  if (val) {
    form.value.name = val.name || ''
  }
})

async function handleUpdateProfile() {
  profileError.value = ''
  profileSuccess.value = ''

  const payload = { name: form.value.name }
  const errors = validateUpdateUser(payload)
  if (errors.length) {
    profileError.value = errors[0]
    return
  }

  saving.value = true
  try {
    await apiUpdateProfile(payload)
    profileSuccess.value = 'Profile updated'
  } catch (err) {
    profileError.value = err?.data?.message || err?.message || 'Failed to update profile'
  } finally {
    saving.value = false
  }
}

async function handlePhotoChange(url) {
  try {
    if (url) {
      await updatePhoto(url)
    } else {
      await removePhoto()
    }
  } catch (err) {
    console.error('Photo update failed:', err)
  }
}

async function handleEmailChange() {
  emailError.value = ''
  emailSuccess.value = ''

  if (emailForm.value.tokenSent) {
    // Verify step
    if (!emailForm.value.token) {
      emailError.value = 'Verification code is required'
      return
    }
    savingEmail.value = true
    try {
      const { verifyEmailChange } = useProfile()
      await verifyEmailChange(emailForm.value.token)
      emailSuccess.value = 'Email updated successfully'
      emailForm.value = { newEmail: '', token: '', tokenSent: false }
    } catch (err) {
      emailError.value = err?.data?.message || err?.message || 'Verification failed'
    } finally {
      savingEmail.value = false
    }
  } else {
    // Request step
    if (!emailForm.value.newEmail || !isValidEmail(emailForm.value.newEmail)) {
      emailError.value = 'Please enter a valid email address'
      return
    }
    savingEmail.value = true
    try {
      const { requestEmailChange } = useProfile()
      await requestEmailChange(emailForm.value.newEmail)
      emailForm.value.tokenSent = true
      emailSuccess.value = 'Verification code sent to your new email'
    } catch (err) {
      emailError.value = err?.data?.message || err?.message || 'Failed to request email change'
    } finally {
      savingEmail.value = false
    }
  }
}

async function handlePasswordChange() {
  passwordError.value = ''
  passwordSuccess.value = ''

  if (!passwordForm.value.newPassword || passwordForm.value.newPassword.length < 6) {
    passwordError.value = 'New password must be at least 6 characters'
    return
  }

  savingPassword.value = true
  try {
    await setPassword({
      currentPassword: passwordForm.value.currentPassword || undefined,
      newPassword: passwordForm.value.newPassword,
    })
    passwordSuccess.value = 'Password updated'
    passwordForm.value = { currentPassword: '', newPassword: '' }
  } catch (err) {
    passwordError.value = err?.data?.message || err?.message || 'Failed to update password'
  } finally {
    savingPassword.value = false
  }
}
</script>
