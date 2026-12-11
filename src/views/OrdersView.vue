<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useQuery } from '@pinia/colada'
import {
  axiosInstance,
  formatLocalDate,
  type OrderRecordDto,
  OrderStatus,
} from '@/main.ts'
import { useAdminStore } from '@/stores/adminStore'
import ProgressSpinner from 'primevue/progressspinner'

const router = useRouter()
const adminStore = useAdminStore()

const { data: orders, isLoading } = useQuery({
  key: ['orders'],
  query: async () => {
    const resp = await axiosInstance.get<OrderRecordDto[]>('orders')
    return resp.data.map((o) => ({
      ...o,
      status: o.status || OrderStatus.OPEN,
    }))
  },
})

// Date filter: start and end (only orderDate is used for filtering)
const startDate = ref<Date | null>(null)
const endDate = ref<Date | null>(null)

const filteredOrders = computed(() => {
  const fromStr = formatLocalDate(startDate.value)
  const toStr = formatLocalDate(endDate.value)
  return (orders.value || []).filter((o) => {
    const od = formatLocalDate(o.orderDate)
    if (!od) return false
    if (fromStr && od < fromStr) return false
    return !(toStr && od > toStr)
  })
})

function onRowClick(e: any) {
  const row: OrderRecordDto = e.data
  if (row && row.id != null) {
    router.push({ name: 'order-edit', params: { id: row.id } })
  }
}

function clearFilters() {
  startDate.value = null
  endDate.value = null
}

function getStatusSeverity(status: OrderStatus) {
  switch (status) {
    case OrderStatus.DELIVERED:
      return 'success'
    case OrderStatus.CANCELLED:
      return 'danger'
    case OrderStatus.CONFIRMED:
      return 'info'
    case OrderStatus.OPEN:
      return 'warn'
    default:
      return 'secondary'
  }
}
</script>

<template>
  <div class="OrdersView p-3">
    <div class="mb-3 flex flex-wrap gap-2 items-center">
      <h1 class="text-xl font-semibold">Zamówienia</h1>
      <span class="flex-1"></span>
      <RouterLink v-if="adminStore.canCreateOrder" :to="{ name: 'order-new' }">
        <Button label="Nowe zamówienie" icon="pi pi-plus" />
      </RouterLink>
    </div>

    <!-- Date filters -->
    <div class="mb-3 flex flex-wrap items-end gap-3">
      <div>
        <label class="block mb-1">Data od</label>
        <DatePicker v-model="startDate" dateFormat="yy-mm-dd" :showIcon="true" inputClass="w-40" />
      </div>
      <div>
        <label class="block mb-1">Data do</label>
        <DatePicker v-model="endDate" dateFormat="yy-mm-dd" :showIcon="true" inputClass="w-40" />
      </div>
      <div class="ml-auto">
        <Button label="Wyczyść filtry" icon="pi pi-filter-slash" severity="secondary" outlined @click="clearFilters" />
      </div>
    </div>

    <div v-if="isLoading" class="flex justify-center p-8">
      <ProgressSpinner />
    </div>

    <DataTable
      v-else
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
      <Column field="orderDate" header="Data zamówienia">
        <template #body="{ data }">{{ formatLocalDate(data.orderDate) }}</template>
      </Column>
      <Column field="deliveryDate" header="Data dostawy">
        <template #body="{ data }">{{ formatLocalDate(data.deliveryDate) }}</template>
      </Column>
      <Column field="status" header="Status" headerStyle="width:10rem" bodyStyle="width:10rem">
        <template #body="{ data }">
          <Tag :value="data.status" :severity="getStatusSeverity(data.status)" />
        </template>
      </Column>
    </DataTable>
  </div>
</template>

<style scoped>
:deep(.p-datatable-tbody > tr) {
  cursor: pointer;
}
</style>
