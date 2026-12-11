<script setup lang="ts">
import { OrderStatus, type Client, type Product, recommendedPrice } from '@/main.ts'
import { computed } from 'vue'

const selectedClient = defineModel<Client | null>('selectedClient')
const orderDate = defineModel<Date>('orderDate')
const deliveryDate = defineModel<Date | null>('deliveryDate')
const editableProducts = defineModel<Map<string, Product[]>>('editableProducts')
const showTable = defineModel<boolean>('showTable')

withDefaults(
  defineProps<{
    titleNew: string
    titleWithIdPrefix: string

    clients: Client[] | null

    createdOrderId?: number
    status?: OrderStatus
    saving?: boolean
    confirming?: boolean
    sending?: boolean
    cancelling?: boolean

    saveLabel: string
    canSave?: boolean
    canConfirm?: boolean
    canSend?: boolean
    canCancel?: boolean
    saveDisabled?: boolean
    confirmDisabled?: boolean
    sendDisabled?: boolean
    cancelDisabled?: boolean

    showErrorNotification?: boolean
    errorNotificationMessage?: string
    showSuccessNotification?: boolean
    successNotificationMessage?: string
  }>(),
  {
    canSave: false,
    canConfirm: false,
    canSend: false,
    canCancel: false,
  },
)

const emit = defineEmits<{
  (e: 'save'): void
  (e: 'confirm'): void
  (e: 'sendOrder'): void
  (e: 'cancelOrder'): void
  (e: 'back'): void
}>()

const allEditableProducts = computed(() =>
  Array.from(editableProducts.value?.values() ?? []).flat(),
)
const selectedItems = computed(() =>
  allEditableProducts.value.filter((p) => (p.quantity ?? 0) > 0),
)
const orderTotal = computed(() => {
  return selectedItems.value.reduce((sum, p) => {
    const unitPrice =
      typeof p.priceOverride === 'number' && p.priceOverride >= 0
        ? p.priceOverride
        : recommendedPrice(p)
    const qty = Number(p.quantity ?? 0)
    return sum + unitPrice * qty
  }, 0)
})

function statusSeverity(status?: OrderStatus) {
  switch (status) {
    case OrderStatus.DELIVERED:
      return 'success'
    case OrderStatus.CONFIRMED:
      return 'info'
    case OrderStatus.CANCELLED:
      return 'danger'
    case OrderStatus.OPEN:
    default:
      return 'warn'
  }
}
</script>

<template>
  <div class="OrderFormComponent">
    <div class="mb-4 flex items-center gap-3">
      <h1 class="text-xl font-semibold" v-if="!createdOrderId">{{ titleNew }}</h1>
      <h1 class="text-xl font-semibold" v-else>{{ titleWithIdPrefix }} {{ createdOrderId }}</h1>
      <Tag v-if="status" :value="status" :severity="statusSeverity(status)" />
    </div>

    <div class="card mb-4">
      <div class="card-body flex flex-col gap-3">
        <div>
          <label class="block mb-1" for="client">Klient</label>
          <Select
            v-model="selectedClient"
            :options="clients || []"
            optionLabel="companyName"
            :filter="true"
            filterBy="companyName,nip,email"
            placeholder="Wybierz klienta"
            class="w-full"
            id="client"
            :disabled="!canSave"
          />
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label class="block mb-1" for="orderDate">Data zamówienia</label>
            <DatePicker
              v-model="orderDate"
              dateFormat="yy-mm-dd"
              showIcon
              class="w-full"
              id="orderDate"
              disabled
            />
          </div>
          <div>
            <label class="block mb-1" for="deliveryDate">Data dostawy</label>
            <DatePicker
              v-model="deliveryDate"
              dateFormat="yy-mm-dd"
              showIcon
              class="w-full"
              id="deliveryDate"
              :disabled-days="[5, 6]"
              :disabled="!canSave"
            />
          </div>
        </div>
        <div class="flex flex-wrap gap-2">
          <Button
            v-if="canSave"
            :label="saveLabel"
            icon="pi pi-save"
            :disabled="saveDisabled"
            :loading="saving"
            @click="emit('save')"
          />
          <Button
            v-if="canConfirm"
            label="Potwierdź"
            icon="pi pi-check"
            severity="success"
            outlined
            :disabled="confirmDisabled"
            :loading="confirming"
            @click="emit('confirm')"
          />
          <Button
            v-if="canSend"
            label="Wyślij"
            icon="pi pi-truck"
            severity="info"
            outlined
            :disabled="sendDisabled"
            :loading="sending"
            @click="emit('sendOrder')"
          />
          <Button
            v-if="canCancel"
            label="Anuluj"
            icon="pi pi-times"
            severity="danger"
            outlined
            :disabled="cancelDisabled"
            :loading="cancelling"
            @click="emit('cancelOrder')"
          />
          <span class="flex-1"></span>
          <Button
            label="Powrót"
            icon="pi pi-arrow-left"
            severity="secondary"
            outlined
            @click="emit('back')"
          />
        </div>
        <div v-if="showErrorNotification" class="p-3 border border-red-700 text-red-400 rounded">
          {{ errorNotificationMessage }}
        </div>
        <div
          v-if="showSuccessNotification"
          class="p-3 border border-green-700 text-green-400 rounded"
        >
          {{ successNotificationMessage }}
        </div>
      </div>
    </div>

    <div
      v-for="([categoryKey, items]) in Array.from(editableProducts ?? [])"
      :key="categoryKey"
      class="mb-5"
    >
      <div class="mb-2 font-semibold">{{ categoryKey }}</div>
      <div class="flex flex-col gap-3">
        <div
          v-for="product in items"
          :key="product.id"
          class="p-3 border border-(--p-inputtext-border-color) rounded"
        >
          <div class="mb-2">
            <div class="font-medium">{{ product.name }}</div>
            <div class="text-sm opacity-80">{{ product.description }}</div>
          </div>
          <div v-if="showTable">
            <div class="grid grid-cols-1 md:grid-cols-3 gap-2 items-end">
              <div>
                <label class="block mb-1">Cena jednostkowa</label>
                <InputNumber
                  v-model="product.priceOverride"
                  mode="decimal"
                  :minFractionDigits="2"
                  :maxFractionDigits="2"
                  inputClass="w-full"
                  class="w-full"
                  :disabled="!canSave"
                />
              </div>
              <div>
                <label class="block mb-1">Jednostka</label>
                <InputText :value="product.unit" class="w-full" disabled />
              </div>
              <div>
                <label class="block mb-1">Ilość</label>
                <InputNumber
                  v-model.number="product.quantity"
                  :min="0"
                  inputClass="w-full"
                  class="w-full"
                  :disabled="!canSave"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div
      class="mt-6 p-3 border-t border-(--p-inputtext-border-color) flex justify-end items-center gap-4"
    >
      <div class="text-sm opacity-80">Pozycje: {{ selectedItems.length }}</div>
      <div class="text-lg font-semibold">Suma: {{ orderTotal.toFixed(2) }}</div>
    </div>
  </div>
</template>

<style></style>
