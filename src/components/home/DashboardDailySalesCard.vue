<script setup lang="ts">
import { computed } from 'vue'
import type { DailySalesReportDTO } from '@/main.ts'

const props = defineProps<{
  salesByDay: DailySalesReportDTO[]
}>()

const salesChartData = computed(() => ({
  labels: props.salesByDay.map((row) => row.date),
  datasets: [
    {
      label: 'Potwierdzona i dostarczona (PLN)',
      data: props.salesByDay.map((row) => row.confirmedSales ?? 0),
      backgroundColor: 'rgba(34, 197, 94, 0.5)',
      borderColor: 'rgba(34, 197, 94, 1)',
      borderWidth: 1,
      borderRadius: 4,
    },
    {
      label: 'Oczekująca (PLN)',
      data: props.salesByDay.map((row) => row.pendingSales ?? 0),
      backgroundColor: 'rgba(234, 179, 8, 0.5)',
      borderColor: 'rgba(234, 179, 8, 1)',
      borderWidth: 1,
      borderRadius: 4,
    },
  ],
}))

const salesChartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { display: true },
    tooltip: { enabled: true },
  },
  scales: {
    x: {
      ticks: { autoSkip: true, maxTicksLimit: 15 },
      grid: { display: false },
    },
    y: {
      beginAtZero: true,
      ticks: {
        callback: (value: string | number) => `${value} zł`,
      },
      title: { display: true, text: 'Sprzedaż (PLN)' },
    },
  },
}
</script>

<template>
  <Card class="h-full">
    <template #title>Sprzedaż dzienna</template>
    <template #subtitle>Zamówienia potwierdzone i dostarczone vs oczekujące (otwarte)</template>
    <template #content>
      <div v-if="salesByDay.length === 0" class="daily-sales-empty">
        <Message severity="info" :closable="false"
          >Brak danych sprzedaży w wybranym okresie.</Message
        >
      </div>
      <div v-else class="daily-sales-chart-wrapper">
        <Chart
          type="bar"
          :data="salesChartData"
          :options="salesChartOptions"
          class="daily-sales-chart"
        />
      </div>
    </template>
  </Card>
</template>

<style scoped>
.daily-sales-chart-wrapper {
  height: 18rem;
  position: relative;
}

.daily-sales-chart {
  height: 100%;
  width: 100%;
}

.daily-sales-empty {
  height: 18rem;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
