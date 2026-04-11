<template>
  <div class="space-y-4">
    <div v-for="(dt, idx) in discountTypes" :key="dt.type" class="collapse collapse-arrow bg-base-200">
      <input type="checkbox" :checked="isEnabled(dt.type)" @change="toggleType(dt.type)" />
      <div class="collapse-title font-medium flex items-center gap-2">
        <input
          type="checkbox"
          class="checkbox checkbox-sm checkbox-primary"
          :checked="isEnabled(dt.type)"
          @click.stop="toggleType(dt.type)"
        />
        {{ dt.label }}
      </div>
      <div class="collapse-content">
        <!-- Early Booking -->
        <template v-if="dt.type === 'early_booking'">
          <div class="form-control mb-2">
            <label class="label"><span class="label-text">Days before booking</span></label>
            <input
              type="number"
              class="input input-bordered input-sm w-32"
              min="1"
              :value="getDiscount(dt.type).days_before || 7"
              @input="updateField(dt.type, 'days_before', +$event.target.value)"
            />
          </div>
          <div class="form-control">
            <label class="label"><span class="label-text">Discount (%)</span></label>
            <input
              type="number"
              class="input input-bordered input-sm w-32"
              min="0"
              max="100"
              :value="getDiscount(dt.type).percentage || 0"
              @input="updateField(dt.type, 'percentage', +$event.target.value)"
            />
          </div>
        </template>

        <!-- Late Booking -->
        <template v-if="dt.type === 'late_booking'">
          <div class="form-control mb-2">
            <label class="label"><span class="label-text">Hours before booking</span></label>
            <input
              type="number"
              class="input input-bordered input-sm w-32"
              min="1"
              :value="getDiscount(dt.type).hours_before || 24"
              @input="updateField(dt.type, 'hours_before', +$event.target.value)"
            />
          </div>
          <div class="form-control">
            <label class="label"><span class="label-text">Discount (%)</span></label>
            <input
              type="number"
              class="input input-bordered input-sm w-32"
              min="0"
              max="100"
              :value="getDiscount(dt.type).percentage || 0"
              @input="updateField(dt.type, 'percentage', +$event.target.value)"
            />
          </div>
        </template>

        <!-- Multiple Resources (tiered) -->
        <template v-if="dt.type === 'multiple_resources'">
          <div class="space-y-2">
            <div
              v-for="(tier, ti) in getDiscount(dt.type).tiers || [{ from: 2, percentage: 10 }]"
              :key="ti"
              class="flex items-center gap-2"
            >
              <label class="label label-text text-sm">From</label>
              <input
                type="number"
                class="input input-bordered input-sm w-20"
                min="2"
                :value="tier.from"
                @input="updateTier(dt.type, ti, 'from', +$event.target.value)"
              />
              <label class="label label-text text-sm">resources →</label>
              <input
                type="number"
                class="input input-bordered input-sm w-20"
                min="0"
                max="100"
                :value="tier.percentage"
                @input="updateTier(dt.type, ti, 'percentage', +$event.target.value)"
              />
              <span class="text-sm">%</span>
              <button type="button" class="btn btn-ghost btn-xs" @click="removeTier(dt.type, ti)">✕</button>
            </div>
            <button type="button" class="btn btn-ghost btn-xs" @click="addTier(dt.type)">+ Add tier</button>
          </div>
        </template>

        <!-- Multiple Bookings (tiered) -->
        <template v-if="dt.type === 'multiple_bookings'">
          <div class="form-control mb-2">
            <label class="label cursor-pointer justify-start gap-2">
              <input
                type="checkbox"
                class="checkbox checkbox-sm"
                :checked="getDiscount(dt.type).limit_to_week || false"
                @change="updateField(dt.type, 'limit_to_week', $event.target.checked)"
              />
              <span class="label-text">Limit to same week</span>
            </label>
          </div>
          <div class="space-y-2">
            <div
              v-for="(tier, ti) in getDiscount(dt.type).tiers || [{ from: 2, percentage: 5 }]"
              :key="ti"
              class="flex items-center gap-2"
            >
              <label class="label label-text text-sm">From</label>
              <input
                type="number"
                class="input input-bordered input-sm w-20"
                min="2"
                :value="tier.from"
                @input="updateTier(dt.type, ti, 'from', +$event.target.value)"
              />
              <label class="label label-text text-sm">bookings →</label>
              <input
                type="number"
                class="input input-bordered input-sm w-20"
                min="0"
                max="100"
                :value="tier.percentage"
                @input="updateTier(dt.type, ti, 'percentage', +$event.target.value)"
              />
              <span class="text-sm">%</span>
              <button type="button" class="btn btn-ghost btn-xs" @click="removeTier(dt.type, ti)">✕</button>
            </div>
            <button type="button" class="btn btn-ghost btn-xs" @click="addTier(dt.type)">+ Add tier</button>
          </div>
        </template>

        <!-- Weekday -->
        <template v-if="dt.type === 'weekday'">
          <div class="space-y-2">
            <div
              v-for="day in weekdays"
              :key="day.key"
              class="flex items-center gap-3"
            >
              <span class="w-24 text-sm">{{ day.label }}</span>
              <input
                type="number"
                class="input input-bordered input-sm w-24"
                min="0"
                max="100"
                placeholder="0"
                :value="getWeekdayDiscount(day.key)"
                @input="updateWeekday(day.key, +$event.target.value)"
              />
              <span class="text-sm">%</span>
            </div>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * DiscountsEditor — 5 discount types editor.
 * Validates: Requirement 9.2
 */
const props = defineProps({
  modelValue: { type: Array, default: () => [] },
})

const emit = defineEmits(['update:modelValue'])

const discountTypes = [
  { type: 'early_booking', label: 'Early Booking Discount' },
  { type: 'late_booking', label: 'Late Booking Discount' },
  { type: 'multiple_resources', label: 'Multiple Resources Discount' },
  { type: 'multiple_bookings', label: 'Multiple Bookings Discount' },
  { type: 'weekday', label: 'Weekday Pricing' },
]

const weekdays = [
  { key: 'monday', label: 'Monday' },
  { key: 'tuesday', label: 'Tuesday' },
  { key: 'wednesday', label: 'Wednesday' },
  { key: 'thursday', label: 'Thursday' },
  { key: 'friday', label: 'Friday' },
  { key: 'saturday', label: 'Saturday' },
  { key: 'sunday', label: 'Sunday' },
]

function isEnabled(type) {
  return props.modelValue.some((d) => d.discount_type === type)
}

function getDiscount(type) {
  return props.modelValue.find((d) => d.discount_type === type) || { discount_type: type }
}

function toggleType(type) {
  const list = [...props.modelValue]
  const idx = list.findIndex((d) => d.discount_type === type)
  if (idx >= 0) {
    list.splice(idx, 1)
  } else {
    list.push({ discount_type: type, enabled: true })
  }
  emit('update:modelValue', list)
}

function updateField(type, field, value) {
  const list = [...props.modelValue]
  const idx = list.findIndex((d) => d.discount_type === type)
  if (idx >= 0) {
    list[idx] = { ...list[idx], [field]: value }
  } else {
    list.push({ discount_type: type, enabled: true, [field]: value })
  }
  emit('update:modelValue', list)
}

function updateTier(type, tierIdx, field, value) {
  const list = [...props.modelValue]
  const idx = list.findIndex((d) => d.discount_type === type)
  if (idx < 0) return
  const tiers = [...(list[idx].tiers || [{ from: 2, percentage: 10 }])]
  tiers[tierIdx] = { ...tiers[tierIdx], [field]: value }
  list[idx] = { ...list[idx], tiers }
  emit('update:modelValue', list)
}

function addTier(type) {
  const list = [...props.modelValue]
  const idx = list.findIndex((d) => d.discount_type === type)
  if (idx < 0) return
  const tiers = [...(list[idx].tiers || [])]
  tiers.push({ from: tiers.length + 2, percentage: 5 })
  list[idx] = { ...list[idx], tiers }
  emit('update:modelValue', list)
}

function removeTier(type, tierIdx) {
  const list = [...props.modelValue]
  const idx = list.findIndex((d) => d.discount_type === type)
  if (idx < 0) return
  const tiers = [...(list[idx].tiers || [])]
  tiers.splice(tierIdx, 1)
  list[idx] = { ...list[idx], tiers }
  emit('update:modelValue', list)
}

function getWeekdayDiscount(day) {
  const d = getDiscount('weekday')
  return d.weekday_rates?.[day] || 0
}

function updateWeekday(day, value) {
  const list = [...props.modelValue]
  const idx = list.findIndex((d) => d.discount_type === 'weekday')
  if (idx >= 0) {
    const rates = { ...(list[idx].weekday_rates || {}), [day]: value }
    list[idx] = { ...list[idx], weekday_rates: rates }
  } else {
    list.push({ discount_type: 'weekday', enabled: true, weekday_rates: { [day]: value } })
  }
  emit('update:modelValue', list)
}
</script>
