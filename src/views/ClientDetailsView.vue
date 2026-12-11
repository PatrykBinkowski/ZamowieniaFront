<script setup lang="ts">
import { onMounted, ref, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  axiosInstance,
  extractErrorMessage,
  type Client,
  type OrderRecord,
  type OrderRecordDto,
  OrderStatus,
} from '@/main.ts'

const route = useRoute()
const router = useRouter()

const clientId = computed(() => Number(route.params.id))
const loading = ref(true)
const error = ref<string | null>(null)
const client = ref<Client | null>(null)
const orders = ref<(OrderRecord | OrderRecordDto)[]>([])

onMounted(async () => {
  await fetchClientDetails(clientId.value)
})

async function fetchClientDetails(id: number) {
  loading.value = true
  error.value = null
  try {
    const [clientResp, ordersResp] = await Promise.all([
      axiosInstance.get<Client>(`clients/${id}`),
      axiosInstance.get<OrderRecordDto[]>('orders').catch(() => ({ data: [] as OrderRecordDto[] })),
    ])
    client.value = clientResp.data
    if (clientResp.data.orderRecordList && clientResp.data.orderRecordList.length > 0) {
      orders.value = clientResp.data.orderRecordList
    } else {
      orders.value = (ordersResp.data ?? []).filter((o) => o.clientId === id)
    }
  } catch (e: unknown) {
    error.value = extractErrorMessage(e, 'Nie udało się pobrać szczegółów klienta.')
  } finally {
    loading.value = false
  }
}

function getStatusLabel(status: OrderStatus): string {
  switch (status) {
    case OrderStatus.DELIVERED:
      return 'Dostarczone'
    case OrderStatus.CONFIRMED:
      return 'Potwierdzone'
    case OrderStatus.CANCELLED:
      return 'Anulowane'
    case OrderStatus.OPEN:
    default:
      return 'Otwarte'
  }
}

function getStatusSeverity(status: OrderStatus): string {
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

function goBack() {
  router.push({ name: 'clients' })
}
</script>

<template>
  <div class="ClientDetailsView p-4">
    <div class="mb-3 flex items-center gap-2">
      <Button icon="pi pi-arrow-left" label="Wróć" outlined @click="goBack" />
      <h2 class="text-xl font-semibold">Szczegóły klienta</h2>
    </div>

    <div v-if="loading"><i class="pi pi-spin pi-spinner mr-2"></i> Ładowanie danych klienta...</div>
    <div v-else-if="error">
      <Message severity="error">{{ error }}</Message>
    </div>
    <div v-else-if="!client">
      <Message severity="warn">Nie znaleziono danych klienta.</Message>
    </div>

    <div v-else>
      <!-- Client card -->
      <Card class="mb-4">
        <template #title>
          {{ client.companyName }}
        </template>
        <template #content>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <div><strong>E-mail:</strong> {{ client.email }}</div>
              <div><strong>Telefon:</strong> {{ client.phone }}</div>
              <div><strong>NIP:</strong> {{ client.nip }}</div>
            </div>
            <div>
              <div>
                <strong>Adres:</strong>
                {{ client.street }} {{ client.buildingNumber }}, {{ client.zipCode }}
                {{ client.city }}
              </div>
            </div>
          </div>
        </template>
      </Card>

      <!-- Orders list -->
      <h3 class="text-lg font-semibold mb-2">Zamówienia</h3>
      <div v-if="orders.length === 0">
        <Message severity="info">Ten klient nie ma jeszcze żadnych zamówień.</Message>
      </div>

      <div v-else class="flex flex-col gap-3">
        <Card v-for="order in orders" :key="order.id!">
          <template #title>
            <RouterLink :to="{ name: 'order-edit', params: { id: order.id } }" class="hover:underline">
              Zamówienie #{{ order.id }}
            </RouterLink>
          </template>
          <template #subtitle>
            Data zamówienia: {{ order.orderDate }} | Dostawa: {{ order.deliveryDate }}
            <Tag
              :value="getStatusLabel(order.status)"
              :severity="getStatusSeverity(order.status)"
              class="ml-2"
            />
          </template>
          <template #content>
            <DataTable
              :value="order.orderItemList"
              class="p-datatable-striped p-datatable-gridlines"
            >
              <Column field="product.name" header="Produkt" />
              <Column field="product.category" header="Kategoria" />
              <Column field="product.unit" header="Jednostka" />
              <Column field="quantity" header="Ilość" />
              <Column field="price" header="Cena (zł)" />
              <Column header="Wartość (zł)">
                <template #body="{ data }">
                  {{ (data.quantity * data.price).toFixed(2) }}
                </template>
              </Column>
            </DataTable>
          </template>
        </Card>
      </div>
    </div>
  </div>
</template>

<style scoped></style>
