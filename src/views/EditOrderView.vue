<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'
import { axiosInstance, type Client, type Product, type UpsertOrderRequest, type UpsertOrderItemRequest } from '@/main.ts'
import { useClientStore } from '@/stores/clientStore.ts'
import { useProductStore } from '@/stores/productStore.ts'
import OrderFormComponent from '@/components/OrderFormComponent.vue'

const route = useRoute()
const router = useRouter()

// route param id
const orderId = ref<number>(Number(route.params.id))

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

// Flags from backend
const status = ref('NEW')

// Notifications
const showErrorNotification = ref(false)
const errorNotificationMessage = ref('')
const showSuccessNotification = ref(false)
const successNotificationMessage = ref('')

// Existing order id (for buttons and title)
const createdOrderId = ref<number | null>(null)

// Editable model per product (quantity and price override)
interface ProductEdit extends Product { quantity?: number; priceOverride?: number }
const editableProducts = ref<ProductEdit[]>([])

// Incoming order DTO based on example
interface IncomingOrderItemDTO {
  id: number
  amount?: number
  quantity?: number
  price: number
  product: Product
}
interface IncomingOrderDTO {
  id: number
  orderDate: string
  deliveryDate: string
  status: string
  orderItemList: IncomingOrderItemDTO[]
  clientId: number
  clientName: string
}

onMounted(async () => {
  // fetch clients if needed
  showTable.value = false;
  try {
    if (!clients.value) {
      const resp = await axiosInstance.get('clients')
      clients.value = resp.data as Client[]
    }
  } catch (e) {
    clients.value = clients.value ?? []
    console.warn('[EditOrderView] Failed to fetch clients:', e)
  }

  // fetch products if needed
  try {
    if (!products.value) {
      const resp = await axiosInstance.get('products')
      const obj = resp.data as Record<string, Product[]>
      products.value = new Map(Object.entries(obj))
    }
  } catch (e) {
    console.warn('[EditOrderView] Failed to fetch products:', e)
    products.value = products.value ?? new Map<string, Product[]>()
  }

  // fetch order by id
  await loadOrder()

  // Initialize editable list once products are available
  rebuildEditableProducts()
  // Apply order quantities and prices onto editable list
  applyOrderToEditable()
  showTable.value = true;
})

watch(products, () => {
  rebuildEditableProducts()
  applyOrderToEditable()
})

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

// category entries as Map
const categoryEntries = ref<Map<string, ProductEdit[]>>(new Map())

watch([products, editableProducts], () => {
  const map = new Map<string, ProductEdit[]>()
  if (products.value) {
    for (const [cat, arr] of products.value.entries()) {
      map.set(cat, arr.map(p => {
        const ep = editableProducts.value.find(x => x.id === p.id)
        return ep ? ep : { ...p }
      }))
    }
  }
  categoryEntries.value = map
}, { immediate: true })

const selectedItems = computed(() => editableProducts.value.filter(p => (p.quantity ?? 0) > 0))

const orderTotal = computed(() => {
  return selectedItems.value.reduce((sum, p) => {
    const unitPrice = typeof p.priceOverride === 'number' && p.priceOverride >= 0 ? p.priceOverride : p.price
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

async function loadOrder() {
  try {
    const resp = await axiosInstance.get(`orders/${orderId.value}`)
    const dto = resp.data as IncomingOrderDTO
    console.log('[EditOrderView] Order loaded', dto)
    createdOrderId.value = dto.id
    status.value = dto.status
    orderDate.value = new Date(dto.orderDate)
    deliveryDate.value = dto.deliveryDate ? new Date(dto.deliveryDate) : null

    // try set client if clients available
    if (clients.value) {
      const c = clients.value.find(c => c.id === dto.clientId)
      selectedClient.value = c ?? null
    }

    // store items temporarily for later application
    tempOrderItems.value = dto.orderItemList
  } catch (e) {
    console.error('[EditOrderView] Failed to load order', e)
    showError('Nie udało się załadować zamówienia.')
  }
}

const tempOrderItems = ref<IncomingOrderItemDTO[] | null>(null)

function applyOrderToEditable() {
  if (!tempOrderItems.value || editableProducts.value.length === 0) return
  const items = tempOrderItems.value
  for (const it of items) {
    const pid = it.product?.id
    if (pid == null) continue
    const target = editableProducts.value.find(p => p.id === pid)
    if (target) {
      const qty = (typeof it.quantity === 'number') ? it.quantity : (typeof it.amount === 'number' ? it.amount : 0)
      target.quantity = qty
      target.priceOverride = it.price
    }
  }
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

function buildEditPayload(): UpsertOrderRequest {
  const orderIdNum = createdOrderId.value ?? orderId.value
  const items: UpsertOrderItemRequest[] = selectedItems.value.map(p => {
    const unitPrice = typeof p.priceOverride === 'number' && p.priceOverride >= 0 ? p.priceOverride : p.price
    return {
      productId: p.id as number,
      orderId: orderIdNum as number,
      price: unitPrice,
      quantity: Number(p.quantity ?? 0),
    }
  })
  const order: UpsertOrderRequest =
    {
      clientId: (selectedClient.value!.id as number),
      deliveryDate: deliveryDate.value as Date,
      orderItemList: items,
    }
  console.log('[EditOrderView] Edit payload', order)
  return order;
}

async function onSave() {
  const err = validate()
  if (err) {
    showError(err)
    return
  }
  saving.value = true
  try {
    const payload = buildEditPayload()
    await axiosInstance.put(`orders/${createdOrderId.value ?? orderId.value}`, payload)
    showSuccess('Zamówienie zaktualizowane.')
  } catch (e) {
    console.error(e)
    showError('Nie udało się zaktualizować zamówienia.')
  } finally {
    saving.value = false
  }
}

async function onConfirm() {
  if (!createdOrderId.value) return
  confirming.value = true
  try {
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
  <div class="EditOrderView p-3">
    <OrderFormComponent
      titleNew="EDYCJA ZAMÓWIENIA"
      titleWithIdPrefix="EDYCJA ZAMÓWIENIA NR"
      :clients="clients || []"
      :categoryEntries="categoryEntries"
      :createdOrderId="createdOrderId"
      :saving="saving"
      :confirming="confirming"
      :cancelling="cancelling"
      saveLabel="Zapisz zmiany"
      :confirmDisabled="!createdOrderId || status === 'CONFIRMED' || status === 'CANCELLED'"
      :cancelDisabled="!createdOrderId || status === 'CANCELLED'"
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
