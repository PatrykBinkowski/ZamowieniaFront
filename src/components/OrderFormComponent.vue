<script setup lang="ts">
import { type Client, type Product } from '@/main.ts'
import { computed } from 'vue'

interface ProductEdit extends Product {
  quantity?: number
  priceOverride?: number
}

const selectedClient = defineModel<Client | null>('selectedClient')
const orderDate = defineModel<Date>('orderDate')
const deliveryDate = defineModel<Date | null>('deliveryDate')
const editableProducts = defineModel<ProductEdit[]>('editableProducts')
const showTable = defineModel<boolean>('showTable')

const props = defineProps<{
  titleNew: string
  titleWithIdPrefix: string

  clients: Client[] | null
  categoryEntries: Map<string, ProductEdit[]>

  createdOrderId: number | null
  saving?: boolean
  confirming?: boolean
  cancelling?: boolean

  saveLabel: string
  confirmDisabled?: boolean
  cancelDisabled?: boolean

  showErrorNotification?: boolean
  errorNotificationMessage?: string
  showSuccessNotification?: boolean
  successNotificationMessage?: string
}>()

const emit = defineEmits<{
  (e: 'save'): void
  (e: 'confirm'): void
  (e: 'cancelOrder'): void
  (e: 'back'): void
}>()

const selectedItems = computed(() => (editableProducts.value ?? []).filter(p => (p.quantity ?? 0) > 0))
const orderTotal = computed(() => {
  return selectedItems.value.reduce((sum, p) => {
    const unitPrice = typeof p.priceOverride === 'number' && p.priceOverride >= 0 ? p.priceOverride : p.price
    const qty = Number(p.quantity ?? 0)
    return sum + unitPrice * qty
  }, 0)
})
</script>

<template>
  <div class="OrderFormComponent">
    <div class="mb-4">
      <h1 class="text-xl font-semibold" v-if="!createdOrderId">{{ titleNew }}</h1>
      <h1 class="text-xl font-semibold" v-else>{{ titleWithIdPrefix }} {{ createdOrderId }}</h1>
    </div>

    <div class="card mb-4">
      <div class="card-body flex flex-col gap-3">
        <div>
          <label class="block mb-1">Klient</label>
          <Select
            v-model="selectedClient"
            :options="clients || []"
            optionLabel="companyName"
            :filter="true"
            filterBy="companyName,nip,email"
            placeholder="Wybierz klienta"
            class="w-full"
          />
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label class="block mb-1">Data zamówienia</label>
            <DatePicker v-model="orderDate" dateFormat="yy-mm-dd" showIcon class="w-full" disabled/>
          </div>
          <div>
            <label class="block mb-1">Data dostawy</label>
            <DatePicker v-model="deliveryDate" dateFormat="yy-mm-dd" showIcon class="w-full" :disabled-days="[5,6]"/>
          </div>
        </div>
        <div class="flex gap-2">
          <Button :label="saveLabel" icon="pi pi-save" :loading="!!saving" @click="emit('save')" />
          <Button label="Potwierdź" icon="pi pi-check" severity="success" outlined :disabled="!!confirmDisabled" :loading="!!confirming" @click="emit('confirm')" />
          <Button label="Anuluj" icon="pi pi-times" severity="danger" outlined :disabled="!!cancelDisabled" :loading="!!cancelling" @click="emit('cancelOrder')" />
          <span class="flex-1"></span>
          <Button label="Powrót" icon="pi pi-arrow-left" severity="secondary" outlined @click="emit('back')" />
        </div>
        <div v-if="showErrorNotification" class="p-3 border border-red-700 text-red-400 rounded">
          {{ errorNotificationMessage }}
        </div>
        <div v-if="showSuccessNotification" class="p-3 border border-green-700 text-green-400 rounded">
          {{ successNotificationMessage }}
        </div>
      </div>
    </div>

    <div v-for="([categoryKey, items], idx) in Array.from(categoryEntries)" :key="categoryKey" class="mb-5">
      <div class="mb-2 font-semibold">{{ categoryKey }}</div>
      <div class="flex flex-col gap-3">
        <div v-for="(product, index) in items" :key="product.id" class="p-3 border border-(--p-inputtext-border-color) rounded">
          <div class="mb-2">
            <div class="font-medium">{{ product.name }}</div>
            <div class="text-sm opacity-80">{{ product.description }}</div>
          </div>
          <div v-if="showTable">
            <div class="grid grid-cols-1 md:grid-cols-3 gap-2 items-end">
              <div>
                <label class="block mb-1">Cena jednostkowa</label>
                <InputNumber v-model="(editableProducts!.find(p => p.id === product.id)!.priceOverride)" mode="decimal" :minFractionDigits="2" :maxFractionDigits="2" inputClass="w-full" class="w-full" :default-value="product.price" />
              </div>
              <div>
                <label class="block mb-1">Jednostka</label>
                <InputText :value="product.unit" class="w-full" disabled />
              </div>
              <div>
                <label class="block mb-1">Ilość</label>
                <InputNumber v-model.number="(editableProducts!.find(p => p.id === product.id)!.quantity)" :min="0" inputClass="w-full" class="w-full" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="mt-6 p-3 border-t border-(--p-inputtext-border-color) flex justify-end items-center gap-4">
      <div class="text-sm opacity-80">Pozycje: {{ selectedItems.length }}</div>
      <div class="text-lg font-semibold">Suma: {{ orderTotal.toFixed(2) }}</div>
    </div>
  </div>
</template>

<style>
</style>
