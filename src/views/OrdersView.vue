<script setup lang="ts">
import { onMounted, ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { axiosInstance, type Order } from '@/main.ts'

const router = useRouter()

// All orders loaded from backend
const orders = ref<Order[]>([])

// Date filter: start and end (only orderDate is used for filtering)
const startDate = ref<Date | null>(null)
const endDate = ref<Date | null>(null)

// Fetch orders on mount
onMounted(async () => {
  try {
    const resp = await axiosInstance.get('orders')
    // Assume backend returns an array of orders compatible with Order interface
    // Convert date strings to Date objects for filtering/display
    const arr = (resp.data as any[]).map(o => ({
      ...o,
      orderDate: o.orderDate ? new Date(o.orderDate) : null,
      deliveryDate: o.deliveryDate ? new Date(o.deliveryDate) : null,
      status: o.status || 'NEW'
    })) as unknown as Order[]
    orders.value = arr
  } catch (e) {
    console.warn('[OrdersView] Failed to load orders', e)
    orders.value = []
  }
})

// Filtered orders by orderDate between startDate and endDate (inclusive if provided)
const filteredOrders = computed(() => {
  return orders.value.filter(o => {
    const od: Date | null = o.orderDate ? new Date(o.orderDate) : null
    if (!od) return false
    if (startDate.value && od < stripTime(startDate.value)) return false
    if (endDate.value && od > endOfDay(endDate.value)) return false
    return true
  })
})

function stripTime(d: Date): Date {
  const t = new Date(d)
  t.setHours(0, 0, 0, 0)
  return t
}
function endOfDay(d: Date): Date {
  const t = new Date(d)
  t.setHours(23, 59, 59, 999)
  return t
}

function formatDate(d: Date | null | undefined): string {
  if (!d) return ''
  try {
    return new Date(d).toLocaleDateString()
  } catch {
    return ''
  }
}

function onRowClick(e: any) {
  const row: Order = e.data
  if (row && row.id != null) {
    router.push({ name: 'order-edit', params: { id: row.id } })
  }
}

function clearFilters() {
  startDate.value = null
  endDate.value = null
}

function getStatusSeverity(status: string) {
  switch (status) {
    case 'DELIVERED':
      return 'success'
    case 'CANCELLED':
      return 'danger'
    case 'CONFIRMED':
      return 'info'
    case 'NEW':
      return 'warn'
    default:
      return 'secondary'
  }
}
</script>

<template>
  <div class="OrdersView p-3">
    <div class="mb-3 flex gap-2 items-center">
      <h1 class="text-xl font-semibold">Zamówienia</h1>
      <span class="flex-1"></span>
      <RouterLink :to="{ name: 'order-new' }">
        <Button label="Nowe zamówienie" icon="pi pi-plus" />
      </RouterLink>
    </div>

    <!-- Date filters -->
    <div class="mb-3 flex flex-wrap items-end gap-3">
      <div>
        <label class="block mb-1">Data od</label>
        <Calendar v-model="startDate" dateFormat="yy-mm-dd" :showIcon="true" inputClass="w-40" />
      </div>
      <div>
        <label class="block mb-1">Data do</label>
        <Calendar v-model="endDate" dateFormat="yy-mm-dd" :showIcon="true" inputClass="w-40" />
      </div>
      <div class="ml-auto">
        <Button label="Wyczyść filtry" icon="pi pi-filter-slash" severity="secondary" outlined @click="clearFilters" />
      </div>
    </div>

    <!-- Orders table (without order items) -->
    <DataTable
      :value="filteredOrders"
      dataKey="id"
      class="p-datatable-striped p-datatable-gridlines"
      @row-click="onRowClick"
      :paginator="true"
      :rows="10"
      :rowsPerPageOptions="[10, 20, 50]"
    >
      <Column field="id" header="ID" headerStyle="width:6rem" bodyStyle="width:6rem" :sortable="true" />
      <Column field="clientName" header="Klient" :sortable="true" />
      <Column header="Data zamówienia">
        <template #body="{ data }">{{ formatDate(data.orderDate) }}</template>
      </Column>
      <Column header="Data dostawy">
        <template #body="{ data }">{{ formatDate(data.deliveryDate) }}</template>
      </Column>
      <Column field="status" header="Status" headerStyle="width:10rem" bodyStyle="width:10rem">
        <template #body="{ data }">
          <Tag :value="data.status" :severity="getStatusSeverity(data.status)" />
        </template>
      </Column>
    </DataTable>
  </div>
</template>

<style>
</style>
