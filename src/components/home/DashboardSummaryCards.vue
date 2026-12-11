<script setup lang="ts">
import { formatMoney, type ReportDashboardDTO } from '@/main.ts'

defineProps<{
  dashboard: ReportDashboardDTO
}>()
</script>

<template>
  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
    <Card class="h-full">
      <template #title>Sprzedaż potwierdzona i dostarczona</template>
      <template #content>
        <div class="text-2xl font-bold">{{ formatMoney(dashboard.totalSales) }}</div>
        <div class="text-sm opacity-75 mt-1">Zamówień: {{ dashboard.orderCount }}</div>
      </template>
    </Card>

    <Card class="h-full">
      <template #title>Zysk całkowity</template>
      <template #content>
        <div class="text-2xl font-bold">{{ formatMoney(dashboard.totalProfit) }}</div>
        <div class="text-sm opacity-75 mt-1">Potwierdzone i dostarczone</div>
      </template>
    </Card>

    <Card class="h-full">
      <template #title>Sprzedaż oczekująca</template>
      <template #content>
        <div class="text-2xl font-bold">{{ formatMoney(dashboard.pendingSales) }}</div>
        <div class="text-sm opacity-75 mt-1">
          Otwartych zamówień: {{ dashboard.pendingOrderCount }}
        </div>
      </template>
    </Card>

    <Card class="h-full">
      <template #title>Okres raportu</template>
      <template #content>
        <div class="text-xl font-bold">{{ dashboard.dateFrom }} – {{ dashboard.dateTo }}</div>
        <div class="text-sm opacity-75 mt-1">Wg daty dostawy (anulowane wykluczone)</div>
      </template>
    </Card>
  </div>
</template>
