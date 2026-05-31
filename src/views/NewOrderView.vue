<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import {
  axiosInstance,
  type Client,
  type CreateOrderItemRequest,
  type CreateOrderRequest,
  type Product
} from '@/main.ts'
import { useClientStore } from '@/stores/clientStore.ts'
import { useProductStore } from '@/stores/productStore.ts'
import { onBeforeRouteLeave, useRouter } from 'vue-router'
import OrderFormComponent from '@/components/OrderFormComponent.vue'
import app from '@/App.vue'

const router = useRouter()

// Stores
const clientStore = useClientStore()
const productStore = useProductStore()
const { clients } = storeToRefs(clientStore)
const { products } = storeToRefs(productStore)

// Local UI state
const selectedClient = ref<Client | null>(null)
const orderDate = ref<Date>(new Date())
const deliveryDate = ref<Date | null>(null)
const saving = ref(false)
const confirming = ref(false)
const cancelling = ref(false)
const showTable = ref(false)

// Notifications
const showErrorNotification = ref(false)
const errorNotificationMessage = ref('')
const showSuccessNotification = ref(false)
const successNotificationMessage = ref('')

// After save, backend could return id; keep it here
const createdOrderId = ref<number | null>(null)

// Editable model per product (quantity and price override)
// We'll flatten products into an array with UI fields
interface ProductEdit extends Product { quantity?: number; priceOverride?: number }
const editableProducts = ref<ProductEdit[]>([])

// Fetch initial data (clients and products) if not present
onMounted(async () => {
  showTable.value = false;
  try {
    if (!clients.value) {
      const resp = await axiosInstance.get('clients')
      clients.value = resp.data as Client[]
    }
  } catch (e) {
    // Fallback to empty
    clients.value = clients.value ?? []
    console.warn('[NewOrderView] Failed to fetch clients:', e)
  }
  try {
    if (!products.value) {
      const resp = await axiosInstance.get('products')
      const obj = resp.data as Record<string, Product[]>
      products.value = new Map(Object.entries(obj))
    }
  } catch (e) {
    console.warn('[NewOrderView] Failed to fetch products:', e)
    // fallback
    products.value = products.value ?? new Map<string, Product[]>()
  }

  // Initialize editable list once products are available
  rebuildEditableProducts()
  console.log(editableProducts.value);
  console.log("newOrderView mounted");
  showTable.value = true;
})

watch(products, () => rebuildEditableProducts())

function rebuildEditableProducts() {
  const list: ProductEdit[] = []
  if (products.value) {
    for (const [, arr] of products.value.entries()) {
      for (const p of arr) {
        list.push({ ...p })
      }
    }
  }
  editableProducts.value = list
}

const categoryEntries = ref<Map<string, ProductEdit[]>>(new Map())

watch([products, editableProducts], () => {
  // Build category -> ProductEdit[] for rendering grouped UI
  const map = new Map<string, ProductEdit[]>()
  if (products.value) {
    for (const [category, sortedProducts] of products.value.entries()) {
      map.set(category as string, sortedProducts.map(product => {
        // find matching editable reference to keep inputs reactive across groups
        const editableProduct = editableProducts.value.find(x => x.id === product.id)
        return editableProduct ? editableProduct : { ...product }
      }))
    }
  }
  categoryEntries.value = map
}, { immediate: true })

const selectedItems = computed(() => editableProducts.value.filter(p => (p.quantity ?? 0) > 0))

const orderTotal = computed(() => {
  return selectedItems.value.reduce((sum, p) => {
    const unitPrice = p.priceOverride != undefined && p.priceOverride >= 0 ? p.priceOverride : p.price
    const qty = Number(p.quantity ?? 0)
    return sum + unitPrice * qty
  }, 0)
})

function showError(msg: string) {
  errorNotificationMessage.value = msg
  showErrorNotification.value = true
  showSuccessNotification.value = false
}

function showSuccess(msg: string) {
  successNotificationMessage.value = msg
  showSuccessNotification.value = true
  showErrorNotification.value = false
}

function validate(): string | null {
  if (!selectedClient.value) return 'Wybierz klienta.'
  if (!deliveryDate.value) return 'Wybierz datę dostawy.'
  if (selectedItems.value.length === 0) return 'Dodaj przynajmniej jeden produkt z ilością > 0.'
  const invalidQty = selectedItems.value.find(p => isNaN(Number(p.quantity)) || Number(p.quantity) <= 0)
  if (invalidQty) return 'Nieprawidłowa ilość dla co najmniej jednego produktu.'
  const invalidPrice = selectedItems.value.find(p => p.priceOverride !== undefined && (isNaN(Number(p.priceOverride)) || Number(p.priceOverride) < 0))
  if (invalidPrice) return 'Nieprawidłowa cena dla co najmniej jednego produktu.'
  return null
}

function buildOrder(): CreateOrderRequest {
  const base: CreateOrderRequest = {
    clientId: selectedClient.value!!.id,
    orderItemList: [],
    orderDate: orderDate.value,
    deliveryDate: deliveryDate.value as Date,
    status: 'NEW',
  }
  const items: CreateOrderItemRequest[] = selectedItems.value.map(p => {
    const unitPrice = p.priceOverride != undefined && p.priceOverride >= 0 ? p.priceOverride : p.price
    // Placeholder order reference will be replaced after backend creates it; keep as base for typing
    const item: CreateOrderItemRequest = {
      productId: p.id ?? 0,
      quantity: Number(p.quantity ?? 0),
      price: unitPrice,
    }
    return item
  })
  base.orderItemList = items
  return base
}

async function onSave() {
  const err = validate()
  if (err) {
    showError(err)
    return
  }
  saving.value = true
  try {
    const order = buildOrder()
    // Placeholder save; expect backend to return created order with id
    const resp = await axiosInstance.post('orders', order)
    // const created = resp.data as Order
    // createdOrderId.value = created.id ?? -1
    console.log(order);
    showSuccess('Zamówienie zapisane.')
  } catch (e) {
    console.error(e)
    showError('Nie udało się zapisać zamówienia.')
  } finally {
    saving.value = false
  }
}

async function onConfirm() {
  if (!createdOrderId.value) return
  confirming.value = true
  try {
    // Placeholder: send confirm operation
    await axiosInstance.post(`orders/${createdOrderId.value}/confirm`)
    showSuccess('Zamówienie potwierdzone.')
  } catch (e) {
    console.error(e)
    showError('Nie udało się potwierdzić zamówienia.')
  } finally {
    confirming.value = false
  }
}

async function onCancelOrder() {
  if (!createdOrderId.value) return
  cancelling.value = true
  try {
    await axiosInstance.post(`orders/${createdOrderId.value}/cancel`)
    showSuccess('Zamówienie anulowane.')
  } catch (e) {
    console.error(e)
    showError('Nie udało się anulować zamówienia.')
  } finally {
    cancelling.value = false
  }
}

function goBackToOrders() {
  router.push({ name: 'orders' })
}
</script>

<template>
  <div class="NewOrderView p-3">
    <OrderFormComponent
      titleNew="NOWE ZAMÓWIENIE"
      titleWithIdPrefix="ZAMÓWIENIE NR"
      :clients="clients || []"
      :categoryEntries="categoryEntries"
      :createdOrderId="createdOrderId"
      :saving="saving"
      :confirming="confirming"
      :cancelling="cancelling"
      saveLabel="Zapisz"
      :confirmDisabled="!createdOrderId"
      :cancelDisabled="!createdOrderId"
      :showErrorNotification="showErrorNotification"
      :errorNotificationMessage="errorNotificationMessage"
      :showSuccessNotification="showSuccessNotification"
      :successNotificationMessage="successNotificationMessage"
      v-model:selectedClient="selectedClient"
      v-model:orderDate="orderDate"
      v-model:deliveryDate="deliveryDate"
      v-model:editableProducts="editableProducts"
      v-model:showTable="showTable"
      @save="onSave"
      @confirm="onConfirm"
      @cancelOrder="onCancelOrder"
      @back="goBackToOrders"
    />
  </div>
</template>

<style>
/* Minimal styling relies on PrimeVue + Aura theme classes and utility classes from the template */
</style>
