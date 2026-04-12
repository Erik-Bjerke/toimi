<template>
  <div class="space-y-4">
    <h2 class="text-lg font-semibold">{{ $t('auth.companyDetails') }}</h2>

    <div class="form-control">
      <label class="label">
        <span class="label-text">{{ $t('auth.companyName') }} *</span>
      </label>
      <input
        v-model="form.companyName"
        type="text"
        class="input input-bordered w-full"
        :class="{ 'input-error': errors.companyName }"
        :placeholder="$t('auth.companyName')"
      />
      <label v-if="errors.companyName" class="label">
        <span class="label-text-alt text-error">{{ errors.companyName }}</span>
      </label>
    </div>

    <div class="form-control">
      <label class="label">
        <span class="label-text">{{ $t('auth.companyAddress') }}</span>
      </label>
      <input
        v-model="form.address"
        type="text"
        class="input input-bordered w-full"
        :placeholder="$t('auth.companyAddress')"
      />
    </div>

    <div class="grid grid-cols-2 gap-3">
      <div class="form-control">
        <label class="label">
          <span class="label-text">{{ $t('auth.companyCity') }}</span>
        </label>
        <input
          v-model="form.city"
          type="text"
          class="input input-bordered w-full"
          :placeholder="$t('auth.companyCity')"
        />
      </div>
      <div class="form-control">
        <label class="label">
          <span class="label-text">{{ $t('auth.companyPostcode') }}</span>
        </label>
        <input
          v-model="form.postcode"
          type="text"
          class="input input-bordered w-full"
          :placeholder="$t('auth.companyPostcode')"
        />
      </div>
    </div>

    <div class="form-control">
      <label class="label">
        <span class="label-text">{{ $t('auth.businessType') }}</span>
      </label>
      <input
        v-model="form.businessType"
        type="text"
        class="input input-bordered w-full"
        :placeholder="$t('auth.businessType')"
      />
    </div>
  </div>
</template>

<script setup>
/**
 * CompanyForm — collects company details during signup (company name, address, city, postcode, business type).
 * Used inside SignupWizard for the "create company" path.
 *
 * Validates: Requirements 4.3
 */
const props = defineProps({
  modelValue: { type: Object, default: () => ({}) },
  errors: { type: Object, default: () => ({}) },
})

const emit = defineEmits(['update:modelValue'])

const form = computed({
  get: () => props.modelValue,
  set: (val) => emit('update:modelValue', val),
})

// Allow individual field updates to propagate
watch(
  () => props.modelValue,
  () => {},
  { deep: true },
)
</script>
