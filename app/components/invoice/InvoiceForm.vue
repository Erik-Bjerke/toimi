<template>
  <div class="card bg-base-100 shadow-sm border border-base-300">
    <div class="card-body space-y-4">
      <h2 class="card-title text-lg">
        {{ mode === 'create' ? $t('invoice.createInvoice') : $t('invoice.editInvoice') }}
      </h2>

      <form @submit.prevent="handleSubmit">
        <!-- Client selector (create mode only) -->
        <div v-if="mode === 'create'" class="form-control">
          <label class="label">
            <span class="label-text">{{ $t('invoice.client') }}</span>
          </label>
          <input
            v-model="form.clientSearch"
            type="text"
            class="input input-bordered w-full"
            :placeholder="$t('invoice.searchClient')"
            @input="onClientSearch"
          />
          <ul v-if="clientResults.length" class="menu bg-base-200 rounded-box mt-1 max-h-40 overflow-y-auto">
            <li v-for="c in clientResults" :key="c.id || c.user_id">
              <button type="button" @click="selectClient(c)">
                {{ c.user_name || c.name }} — {{ c.user_phone || c.phone }}
              </button>
            </li>
          </ul>
          <div v-if="selectedClient" class="badge badge-outline mt-2">
            {{ selectedClient.user_name || selectedClient.name }}
            <button type="button" class="ml-1" @click="clearClient">✕</button>
          </div>
        </div>

        <!-- Due date -->
        <div class="form-control">
          <label class="label">
            <span class="label-text">{{ $t('invoice.dueDate') }}</span>
          </label>
          <input
            v-model="form.dueDate"
            type="date"
            class="input input-bordered w-full"
          />
        </div>

        <!-- VAT toggle + rate -->
        <div class="flex items-center gap-4 mt-2">
          <label class="label cursor-pointer gap-2">
            <span class="label-text">{{ $t('invoice.includeVat') }}</span>
            <input v-model="form.includeVat" type="checkbox" class="toggle toggle-primary toggle-sm" />
          </label>
          <div v-if="form.includeVat" class="form-control w-32">
            <input
              v-model.number="form.taxRate"
              type="number"
              min="0"
              max="100"
              step="0.01"
              class="input input-bordered input-sm"
              :placeholder="$t('invoice.vatRate')"
            />
          </div>
        </div>

        <!-- Items list -->
        <div class="space-y-3 mt-4">
          <div class="flex items-center justify-between">
            <span class="font-medium text-sm">{{ $t('invoice.items') }}</span>
            <button type="button" class="btn btn-ghost btn-xs" @click="addItem">
              + {{ $t('invoice.addItem') }}
            </button>
          </div>

          <div
            v-for="(item, idx) in form.items"
            :key="idx"
            class="flex gap-2 items-start"
          >
            <div class="form-control flex-1">
              <input
                v-model="item.description"
                type="text"
                class="input input-bordered input-sm w-full"
                :placeholder="$t('common.description')"
              />
            </div>
            <div class="form-control w-28">
              <input
                v-model.number="item.amount"
                type="number"
                class="input input-bordered input-sm w-full"
                :placeholder="$t('common.amount')"
              />
            </div>
            <button
              type="button"
              class="btn btn-ghost btn-sm btn-square text-error"
              @click="removeItem(idx)"
            >
              ✕
            </button>
          </div>
        </div>

        <!-- Notes -->
        <div class="form-control mt-4">
          <label class="label">
            <span class="label-text">{{ $t('common.notes') }}</span>
          </label>
          <textarea
            v-model="form.notes"
            class="textarea textarea-bordered w-full"
            rows="3"
          />
        </div>

        <!-- Actions -->
        <div class="flex justify-end gap-2 mt-6">
          <button type="button" class="btn btn-ghost btn-sm" @click="emit('cancel')">
            {{ $t('common.cancel') }}
          </button>
          <button type="submit" class="btn btn-primary btn-sm">
            {{ $t('common.save') }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<script setup>
/**
 * InvoiceForm — create/edit invoice form.
 * Props: invoice (optional, for edit), mode ('create' | 'edit').
 * Emits: submit, cancel.
 */
const props = defineProps({
  invoice: { type: Object, default: null },
  mode: { type: String, default: 'create' },
})

const emit = defineEmits(['submit', 'cancel'])

const { t } = useI18n()
const { searchClients, searchResults } = useClients()

const selectedClient = ref(null)
const clientResults = ref([])
let searchTimer = null

const form = reactive({
  clientSearch: '',
  dueDate: props.invoice?.due_date?.slice(0, 10) || '',
  includeVat: props.invoice?.include_vat || false,
  taxRate: props.invoice?.tax_rate || '',
  items: props.invoice?.items?.map((i) => ({ description: i.description, amount: i.amount })) || [],
  notes: props.invoice?.notes || '',
})

function addItem() {
  form.items.push({ description: '', amount: 0 })
}

function removeItem(idx) {
  form.items.splice(idx, 1)
}

function onClientSearch() {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(async () => {
    if (form.clientSearch.length < 2) {
      clientResults.value = []
      return
    }
    await searchClients(form.clientSearch, { limit: 10 })
    clientResults.value = searchResults.value
  }, 300)
}

function selectClient(client) {
  selectedClient.value = client
  form.clientSearch = ''
  clientResults.value = []
}

function clearClient() {
  selectedClient.value = null
}

function handleSubmit() {
  const payload = {
    dueDate: form.dueDate || undefined,
    includeVat: form.includeVat,
    taxRate: form.taxRate || undefined,
    items: form.items.filter((i) => i.description),
    notes: form.notes || undefined,
  }

  if (props.mode === 'create' && selectedClient.value) {
    payload.userId = selectedClient.value.user_id || selectedClient.value.id
    payload.companyId = selectedClient.value.company_id
  }

  emit('submit', payload)
}
</script>
