<template>
  <div class="space-y-4">
    <div v-for="(price, idx) in modelValue" :key="idx" class="flex items-end gap-3">
      <div class="form-control flex-1">
        <label v-if="idx === 0" class="label"><span class="label-text">Type</span></label>
        <select
          class="select select-bordered select-sm w-full"
          :value="price.target_type"
          @change="update(idx, 'target_type', $event.target.value)"
        >
          <option value="client">Client</option>
          <option value="resource">Resource</option>
        </select>
      </div>
      <div class="form-control flex-1">
        <label v-if="idx === 0" class="label"><span class="label-text">Target ID</span></label>
        <input
          type="text"
          class="input input-bordered input-sm w-full"
          placeholder="UUID"
          :value="price.target_id"
          @input="update(idx, 'target_id', $event.target.value)"
        />
      </div>
      <div class="form-control w-28">
        <label v-if="idx === 0" class="label"><span class="label-text">Price</span></label>
        <input
          type="number"
          class="input input-bordered input-sm w-full"
          min="0"
          :value="price.price"
          @input="update(idx, 'price', +$event.target.value)"
        />
      </div>
      <div class="form-control">
        <label v-if="idx === 0" class="label"><span class="label-text">&nbsp;</span></label>
        <label class="label cursor-pointer gap-2">
          <input
            type="checkbox"
            class="checkbox checkbox-sm"
            :checked="price.override_discounts || false"
            @change="update(idx, 'override_discounts', $event.target.checked)"
          />
          <span class="label-text text-xs">Override discounts</span>
        </label>
      </div>
      <button type="button" class="btn btn-ghost btn-xs text-error mb-1" @click="remove(idx)">✕</button>
    </div>

    <button type="button" class="btn btn-outline btn-sm" @click="add">+ Add Custom Price</button>
  </div>
</template>

<script setup>
/**
 * CustomPricesEditor — per-client/resource custom prices.
 * Validates: Requirement 9.5
 */
const props = defineProps({
  modelValue: { type: Array, default: () => [] },
})

const emit = defineEmits(['update:modelValue'])

function add() {
  emit('update:modelValue', [
    ...props.modelValue,
    { target_type: 'client', target_id: '', price: 0, override_discounts: false },
  ])
}

function remove(idx) {
  const list = [...props.modelValue]
  list.splice(idx, 1)
  emit('update:modelValue', list)
}

function update(idx, field, value) {
  const list = [...props.modelValue]
  list[idx] = { ...list[idx], [field]: value }
  emit('update:modelValue', list)
}
</script>
