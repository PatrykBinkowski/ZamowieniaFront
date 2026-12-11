<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useQuery, useQueryCache } from '@pinia/colada'
import { useRoute, useRouter } from 'vue-router'
import {
  axiosInstance,
  extractErrorMessage,
  formatLocalDate,
  parseIsoDate,
  type Client,
  type OrderRecord,
  type OrderRecordDto,
  OrderStatus,
  type Product,
  recommendedPrice,
  type UpsertOrderItemRequest,
  type UpsertOrderRecordRequest,
} from '@/main.ts'
import { useAdminStore } from '@/stores/adminStore'
import OrderFormComponent from '@/components/OrderFormComponent.vue'
import ProgressSpinner from 'primevue/progressspinner'

const route = useRoute()
const router = useRouter()
const queryCache = useQueryCache()
const adminStore = useAdminStore()

const orderId = ref<number>(Number(route.params.id))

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

const { data: orderData, isLoading: isOrderLoading } = useQuery({
  key: () => ['orders', orderId.value],
  query: () =>
    axiosInstance.get(`orders/${orderId.value}`).then((res) => res.data as OrderRecordDto),
})

const isLoading = computed(
  () => isClientsLoading.value || isProductsLoading.value || isOrderLoading.value,
)

// Local UI state
const selectedClient = ref<Client | null>(null)
const orderDate = ref<Date>(new Date())
const deliveryDate = ref<Date | null>(null)
const saving = ref(false)
const confirming = ref(false)
const sending = ref(false)
const cancelling = ref(false)
const showTable = ref(true)

// Flags from backend
const status = ref<OrderStatus>(OrderStatus.OPEN)

// Notifications
const showErrorNotification = ref(false)
const errorNotificationMessage = ref('')
const showSuccessNotification = ref(false)
const successNotificationMessage = ref('')

// Existing order id (for buttons and title)
const createdOrderId = ref<number | undefined>(undefined)

// Editable model grouped by category
const editableProducts = ref<Map<string, Product[]>>(new Map())
const productsHydrated = ref(false)

watch(
  [productsData, orderData, clients],
  ([newProducts, newOrder]) => {
    if (newProducts && !productsHydrated.value) {
      const grouped = new Map<string, Product[]>()
      for (const [category, products] of newProducts.entries()) {
        grouped.set(
          category,
          products.map((product) => ({
            ...product,
            quantity: 0,
            priceOverride: recommendedPrice(product),
            orderItemId: -1,
          })),
        )
      }
      editableProducts.value = grouped
      productsHydrated.value = true
    }

    if (newOrder && productsHydrated.value) {
      createdOrderId.value = newOrder.id ?? undefined
      status.value = newOrder.status || OrderStatus.OPEN
      orderDate.value = parseIsoDate(newOrder.orderDate) ?? new Date()
      deliveryDate.value = parseIsoDate(newOrder.deliveryDate)

      if (clients.value) {
        selectedClient.value = clients.value.find((c) => c.id === newOrder.clientId) ?? null
      }

      if (newOrder.orderItemList) {
        for (const it of newOrder.orderItemList) {
          const pid = it.product?.id
          if (pid == null) continue
          const target = Array.from(editableProducts.value.values())
            .flat()
            .find((p) => p.id === pid)
          if (target) {
            target.quantity = it.quantity
            target.priceOverride = it.price
            target.orderItemId = it.id
          }
        }
      }
    }
  },
  { immediate: true },
)

const allEditableProducts = computed(() => Array.from(editableProducts.value.values()).flat())

const selectedItems = computed(() =>
  allEditableProducts.value.filter((p) => (p.quantity ?? 0) > 0 || (p.orderItemId ?? -1) > 0),
)

function validate(): string | null {
  if (!selectedClient.value) return 'Wybierz klienta.'
  if (!deliveryDate.value) return 'Wybierz datę dostawy.'
  if (selectedItems.value.length === 0) return 'Dodaj przynajmniej jeden produkt z ilością > 0.'
  const invalidQty = selectedItems.value.find(
    (p) => isNaN(Number(p.quantity)) || Number(p.quantity) < 0,
  )
  if (invalidQty) return 'Nieprawidłowa ilość dla co najmniej jednego produktu.'
  const invalidPrice = selectedItems.value.find(
    (p) =>
      p.priceOverride !== undefined &&
      (isNaN(Number(p.priceOverride)) || Number(p.priceOverride) < 0),
  )
  if (invalidPrice) return 'Nieprawidłowa cena dla co najmniej jednego produktu.'
  return null
}

function buildEditPayload(): UpsertOrderRecordRequest {
  const items: UpsertOrderItemRequest[] = selectedItems.value.map((p) => ({
    productId: p.id as number,
    orderItemId: p.orderItemId ?? -1,
    quantity: Number(p.quantity ?? 0),
    price: Number(p.priceOverride ?? recommendedPrice(p)),
  }))
  return {
    clientId: selectedClient.value!.id as number,
    deliveryDate: formatLocalDate(deliveryDate.value),
    orderItemList: items,
  }
}

async function onSave() {
  if (!adminStore.canEditOrder) return
  const err = validate()
  if (err) {
    showError(err)
    return
  }
  saving.value = true
  try {
    const payload = buildEditPayload()
    await axiosInstance.put(`orders/${createdOrderId.value ?? orderId.value}`, payload)
    queryCache.invalidateQueries({ key: ['orders'] })
    queryCache.invalidateQueries({ key: ['orders', orderId.value] })
    queryCache.invalidateQueries({ key: ['products'] })
    showSuccess('Zamówienie zaktualizowane.')
  } catch (e: unknown) {
    console.error(e)
    showError(extractErrorMessage(e, 'Nie udało się zaktualizować zamówienia.'))
  } finally {
    saving.value = false
  }
}

async function onConfirm() {
  if (!adminStore.canConfirmOrder || !createdOrderId.value) return
  confirming.value = true
  try {
    const resp = await axiosInstance.put<OrderRecord>(
      `orders/${createdOrderId.value}/confirm-order`,
    )
    status.value = resp.data?.status ?? OrderStatus.CONFIRMED
    queryCache.invalidateQueries({ key: ['orders'] })
    queryCache.invalidateQueries({ key: ['orders', orderId.value] })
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
    queryCache.invalidateQueries({ key: ['orders', orderId.value] })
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
    const resp = await axiosInstance.put<OrderRecord>(
      `orders/${createdOrderId.value}/cancel-order`,
    )
    status.value = resp.data?.status ?? OrderStatus.CANCELLED
    queryCache.invalidateQueries({ key: ['orders'] })
    queryCache.invalidateQueries({ key: ['orders', orderId.value] })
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
</script>

<template>
  <div class="EditOrderView p-3">
    <div v-if="isLoading" class="flex justify-center p-8">
      <ProgressSpinner />
    </div>
    <OrderFormComponent
      v-else
      :titleNew="adminStore.canEditOrder ? 'EDYCJA ZAMÓWIENIA' : 'SZCZEGÓŁY ZAMÓWIENIA'"
      :titleWithIdPrefix="adminStore.canEditOrder ? 'EDYCJA ZAMÓWIENIA NR' : 'ZAMÓWIENIE NR'"
      :clients="clients || []"
      :createdOrderId="createdOrderId"
      :status="status"
      :saving="saving"
      :confirming="confirming"
      :sending="sending"
      :cancelling="cancelling"
      saveLabel="Zapisz zmiany"
      :canSave="adminStore.canEditOrder"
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
