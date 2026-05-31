<script setup lang="ts">
import { onMounted, ref, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { axiosInstance, type Client, type Order, type OrderItem, type Product } from '@/main.ts'

interface ClientDetails extends Client {
  orderRecordList: Order[]
}

const route = useRoute()
const router = useRouter()

const clientId = computed(() => Number(route.params.id))
const loading = ref(true)
const error = ref<string | null>(null)
const client = ref<ClientDetails | null>(null)

onMounted(async () => {
  await fetchClientDetails(clientId.value)
})

async function fetchClientDetails(id: number) {
  loading.value = true
  error.value = null
  try {
    const response = await axiosInstance.get(`clients/${id}`)
    client.value = response.data as ClientDetails
    console.log('[ClientDetailsView] Fetched client details:', client.value)
  } catch (e) {
    console.log(
      '[ClientDetailsView] Failed to fetch client details (placeholder fallback). Error:',
      e,
    )
    const fallbackClient: ClientDetails = {
      id: 1,
      companyName: 'Hurtownia Warzywa-Owoce Kowalski',
      email: 'zamowienia@kowalski-owoce.pl',
      phone: '601-234-567',
      street: 'Targowa',
      buildingNumber: '12',
      city: 'Warszawa',
      zipCode: '03-734',
      nip: '5213456789',
      orderRecordList: [] as Order[],
    }

    const order1: Order = {
      id: 1,
      client: fallbackClient as Client,
      orderItemList: [] as OrderItem[],
      orderDate: new Date('2025-09-12'),
      deliveryDate: new Date('2025-09-14'),
      delivered: true,
      cancelled: false,
    }
    const order2: Order = {
      id: 4,
      client: fallbackClient as Client,
      orderItemList: [] as OrderItem[],
      orderDate: new Date('2025-09-07'),
      deliveryDate: new Date('2025-09-10'),
      delivered: true,
      cancelled: false,
    }

    // Items for order1
    const order1Items: OrderItem[] = [
      {
        id: 1,
        order: order1 as Order,
        quantity: 2,
        price: 3.49,
        product: {
          id: 1,
          name: 'Jabłka',
          description: 'Świeże jabłka, odmiana Gala',
          price: 3.49,
          unit: 'kg',
          category: 'Owoce',
        } as Product,
      },
      {
        id: 2,
        order: order1 as Order,
        quantity: 5,
        price: 2.29,
        product: {
          id: 2,
          name: 'Ziemniaki',
          description: 'Młode ziemniaki myte',
          price: 2.29,
          unit: 'kg',
          category: 'Warzywa',
        } as Product,
      },
    ]

    // Items for order2
    const order2Items: OrderItem[] = [
      {
        id: 7,
        order: order2 as Order,
        quantity: 2,
        price: 2.49,
        product: {
          id: 6,
          name: 'Cebula',
          description: 'Cebula żółta',
          price: 2.49,
          unit: 'kg',
          category: 'Warzywa',
        } as Product,
      },
      {
        id: 8,
        order: order2 as Order,
        quantity: 4,
        price: 4.5,
        product: {
          id: 7,
          name: 'Sałata',
          description: 'Sałata lodowa',
          price: 4.5,
          unit: 'szt',
          category: 'Warzywa',
        } as Product,
      },
    ]

    order1.orderItemList = order1Items
    order2.orderItemList = order2Items
    fallbackClient.orderRecordList = [order1, order2]

    client.value = fallbackClient
  } finally {
    loading.value = false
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
      <div v-if="!client.orderRecordList || client.orderRecordList.length === 0">
        <Message severity="info">Ten klient nie ma jeszcze żadnych zamówień.</Message>
      </div>

      <div v-else class="flex flex-col gap-3">
        <Card v-for="order in client.orderRecordList" :key="order.id!!">
          <template #title> Zamówienie #{{ order.id }} </template>
          <template #subtitle>
            Data zamówienia: {{ order.orderDate }} | Dostawa: {{ order.deliveryDate }}
            <Tag
              :value="order.delivered ? 'Dostarczone' : 'W realizacji'"
              :severity="order.delivered ? 'success' : 'warning'"
              class="ml-2"
            />
            <Tag v-if="order.cancelled" value="Anulowane" severity="danger" class="ml-2" />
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
                  {{ data.quantity * data.price }}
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
