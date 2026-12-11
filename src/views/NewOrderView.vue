<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useQuery, useQueryCache } from '@pinia/colada'
import {
  axiosInstance,
  extractErrorMessage,
  formatLocalDate,
  type UpsertOrderRecordRequest,
  type UpsertOrderItemRequest,
  type Client,
  type OrderRecord,
  OrderStatus,
  type Product,
  recommendedPrice,
} from '@/main.ts'
import { useRouter } from 'vue-router'
import { useAdminStore } from '@/stores/adminStore'
import OrderFormComponent from '@/components/OrderFormComponent.vue'
import ProgressSpinner from 'primevue/progressspinner'

const router = useRouter()
const queryCache = useQueryCache()
const adminStore = useAdminStore()

// Queries
const { data: clients, isLoading: isClientsLoading } = useQuery({
  key: ['clients'],
  query: () => axiosInstance.get('clients').then((res) => res.data as Client[]),
})

const { data: productsData, isLoading: isProductsLoading } = useQuery({
  key: ['products'],
  query: async () => {
    const response = await axiosInstance.get('products')
    const obj = response.data as Record<string, Product[]>
    return new Map(Object.entries(obj))
  },
})

const isLoading = computed(() => isClientsLoading.value || isProductsLoading.value)

// Local UI state
const selectedClient = ref<Client | null>(null)
const orderDate = ref<Date>(new Date())
const deliveryDate = ref<Date | null>(null)
const saving = ref(false)
const confirming = ref(false)
const sending = ref(false)
const cancelling = ref(false)
const showTable = ref(true)
const status = ref<OrderStatus | undefined>(undefined)

// Notifications
const showErrorNotification = ref(false)
const errorNotificationMessage = ref('')
const showSuccessNotification = ref(false)
const successNotificationMessage = ref('')

// After save, extract id from Location header
const createdOrderId = ref<number | undefined>(undefined)

// Editable model grouped by category
const editableProducts = ref<Map<string, Product[]>>(new Map())

watch(
  productsData,
  (newProducts) => {
    const previousById = new Map<number, Product>()
    for (const list of editableProducts.value.values()) {
      for (const item of list) {
        if (item.id != null) previousById.set(item.id, item)
      }
    }

    const grouped = new Map<string, Product[]>()
    for (const [category, products] of newProducts ?? []) {
      grouped.set(
        category,
        products.map((product) => {
          const prev = product.id != null ? previousById.get(product.id) : undefined
          return {
            ...product,
            quantity: prev?.quantity,
            priceOverride: prev?.priceOverride ?? recommendedPrice(product),
          }
        }),
      )
    }
    editableProducts.value = grouped
  },
  { immediate: true },
)

const allEditableProducts = computed(() => Array.from(editableProducts.value.values()).flat())

const selectedItems = computed(() =>
  allEditableProducts.value.filter((p) => (p.quantity ?? 0) > 0),
)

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
  const invalidQty = selectedItems.value.find(
    (p) => isNaN(Number(p.quantity)) || Number(p.quantity) <= 0,
  )
  if (invalidQty) return 'Nieprawidłowa ilość dla co najmniej jednego produktu.'
  const invalidPrice = selectedItems.value.find(
    (p) => p.priceOverride !== undefined && (Number.isNaN(p.priceOverride) || p.priceOverride < 0),
  )
  if (invalidPrice) return 'Nieprawidłowa cena dla co najmniej jednego produktu.'
  return null
}

function buildOrder(): UpsertOrderRecordRequest {
  const items: UpsertOrderItemRequest[] = selectedItems.value.map((p) => ({
    productId: p.id ?? 0,
    quantity: Number(p.quantity ?? 0),
    price: Number(p.priceOverride ?? recommendedPrice(p)),
  }))
  return {
    clientId: selectedClient.value!.id!,
    deliveryDate: formatLocalDate(deliveryDate.value),
    orderItemList: items,
  }
}

function extractIdFromResponse(locationHeader?: string, data?: unknown): number | undefined {
  if (typeof locationHeader === 'string' && locationHeader.trim().length > 0) {
    const lastSegment = locationHeader.trim().split('/').pop()
    const parsed = Number(lastSegment)
    if (!Number.isNaN(parsed) && parsed > 0) return parsed
  }
  if (data && typeof data === 'object' && 'id' in data) {
    const id = Number((data as { id?: unknown }).id)
    if (!Number.isNaN(id) && id > 0) return id
  }
  return undefined
}

async function onSave() {
  if (!adminStore.canCreateOrder) return
  const err = validate()
  if (err) {
    showError(err)
    return
  }
  saving.value = true
  try {
    const order = buildOrder()
    if (createdOrderId.value != null) {
      await axiosInstance.put(`orders/${createdOrderId.value}`, order)
      showSuccess('Zamówienie zaktualizowane.')
    } else {
      const resp = await axiosInstance.post('orders', order)
      const location = resp.headers?.location as string | undefined
      const newId = extractIdFromResponse(location, resp.data)
      if (newId != null) {
        createdOrderId.value = newId
        status.value = OrderStatus.OPEN
      }
      showSuccess('Zamówienie zapisane.')
    }
    queryCache.invalidateQueries({ key: ['orders'] })
    queryCache.invalidateQueries({ key: ['products'] })
  } catch (e: unknown) {
    console.error(e)
    showError(extractErrorMessage(e, 'Nie udało się zapisać zamówienia.'))
  } finally {
    saving.value = false
  }
}

async function onConfirm() {
  if (!adminStore.canConfirmOrder || !createdOrderId.value) return
  confirming.value = true
  try {
    const resp = await axiosInstance.put<OrderRecord>(`orders/${createdOrderId.value}/confirm-order`)
    status.value = resp.data?.status ?? OrderStatus.CONFIRMED
    queryCache.invalidateQueries({ key: ['orders'] })
    queryCache.invalidateQueries({ key: ['products'] })
    showSuccess('Zamówienie potwierdzone.')
  } catch (e: unknown) {
    console.error(e)
    showError(extractErrorMessage(e, 'Nie udało się potwierdzić zamówienia.'))
  } finally {
    confirming.value = false
  }
}

async function onSendOrder() {
  if (!adminStore.canSendOrder || !createdOrderId.value) return
  sending.value = true
  try {
    const resp = await axiosInstance.put<OrderRecord>(`orders/${createdOrderId.value}/send-order`)
    status.value = resp.data?.status ?? OrderStatus.DELIVERED
    queryCache.invalidateQueries({ key: ['orders'] })
    showSuccess('Zamówienie oznaczone jako dostarczone.')
  } catch (e: unknown) {
    console.error(e)
    showError(extractErrorMessage(e, 'Nie udało się wysłać zamówienia.'))
  } finally {
    sending.value = false
  }
}

async function onCancelOrder() {
  if (!adminStore.canCancelOrder || !createdOrderId.value) return
  cancelling.value = true
  try {
    const resp = await axiosInstance.put<OrderRecord>(`orders/${createdOrderId.value}/cancel-order`)
    status.value = resp.data?.status ?? OrderStatus.CANCELLED
    queryCache.invalidateQueries({ key: ['orders'] })
    queryCache.invalidateQueries({ key: ['products'] })
    showSuccess('Zamówienie anulowane.')
  } catch (e: unknown) {
    console.error(e)
    showError(extractErrorMessage(e, 'Nie udało się anulować zamówienia.'))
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
    <div v-if="isLoading" class="flex justify-center p-8">
      <ProgressSpinner />
    </div>
    <OrderFormComponent
      v-else
      titleNew="NOWE ZAMÓWIENIE"
      titleWithIdPrefix="ZAMÓWIENIE NR"
      :clients="clients || []"
      :createdOrderId="createdOrderId"
      :status="status"
      :saving="saving"
      :confirming="confirming"
      :sending="sending"
      :cancelling="cancelling"
      saveLabel="Zapisz"
      :canSave="adminStore.canCreateOrder"
      :canConfirm="adminStore.canConfirmOrder"
      :canSend="adminStore.canSendOrder"
      :canCancel="adminStore.canCancelOrder"
      :confirmDisabled="!createdOrderId || status === OrderStatus.CONFIRMED || status === OrderStatus.DELIVERED || status === OrderStatus.CANCELLED"
      :sendDisabled="!createdOrderId || status !== OrderStatus.CONFIRMED"
      :cancelDisabled="!createdOrderId || status === OrderStatus.CANCELLED"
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
      @sendOrder="onSendOrder"
      @cancelOrder="onCancelOrder"
      @back="goBackToOrders"
    />
  </div>
</template>

<style>
/* Minimal styling relies on PrimeVue + Aura theme classes and utility classes from the template */
</style>
