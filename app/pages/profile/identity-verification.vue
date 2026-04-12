<template>
  <div class="p-4 max-w-xl mx-auto space-y-6">
    <h1 class="text-2xl font-bold">Identity Verification</h1>

    <div class="card bg-base-100 shadow">
      <div class="card-body">
        <div class="alert alert-info mb-4">
          <Icon name="heroicons:identification-solid" class="w-6 h-6" />
          <div>
            <h3 class="font-bold">Verify Your Identity</h3>
            <p class="text-sm">
              To complete identity verification, please upload a clear photo of a valid
              government-issued ID document (passport, driving licence, or national ID card).
            </p>
          </div>
        </div>

        <div class="space-y-4">
          <h3 class="font-semibold">Upload ID Document</h3>
          <UiPhotoUploader
            :model-value="documentUrl"
            entity-type="id_document"
            :entity-id="userId"
            placeholder="ID"
            @update:model-value="handleDocumentChange"
          />

          <div v-if="uploadSuccess" class="alert alert-success">
            <span>Document uploaded successfully. Verification is pending review.</span>
          </div>

          <p class="text-xs text-base-content/50">
            Your document will be securely stored and used only for identity verification purposes.
            Accepted formats: JPEG, PNG, PDF. Maximum size: 10MB.
          </p>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
definePageMeta({
  layout: 'default',
  middleware: 'auth',
})

const { user } = useAuth()

const documentUrl = ref('')
const uploadSuccess = ref(false)

const userId = computed(() => user.value?.id || '')

function handleDocumentChange(url) {
  documentUrl.value = url
  if (url) {
    uploadSuccess.value = true
  }
}
</script>
