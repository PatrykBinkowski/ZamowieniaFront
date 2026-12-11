<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import ProgressSpinner from 'primevue/progressspinner'
import { axiosInstance, extractErrorMessage, formatLocalDate } from '@/main.ts'

interface Props {
  productId: number
  initialRangeDays?: 7 | 14 | 30
}

type DailyEntry = { price: number; quantity: number }

const props = defineProps<Props>()

const rangeDays = shallowRef<7 | 14 | 30>(props.initialRangeDays ?? 7)
const loading = shallowRef(false)
const error = shallowRef<string | null>(null)
const rawMap = ref<Record<string, DailyEntry>>({})

let requestSeq = 0

async function fetchData() {
  if (!props.productId && props.productId !== 0) return
  const currentReq = ++requestSeq
  loading.value = true
  error.value = null
  try {
    const { data } = await axiosInstance.get<Record<string, number | DailyEntry>>(
      `products/${props.productId}/daily-quantities`,
    )
    if (currentReq !== requestSeq) return
    const normalized: Record<string, DailyEntry> = {}
    Object.entries(data ?? {}).forEach(([k, v]) => {
      if (typeof v === 'number') {
        normalized[k] = { price: 0, quantity: v }
      } else if (v && typeof v === 'object') {
        normalized[k] = {
          price: Number(v.price ?? 0),
          quantity: Number(v.quantity ?? 0),
        }
      }
    })
    rawMap.value = normalized
  } catch (e: unknown) {
    if (currentReq === requestSeq) {
      console.error('[DailyQuantitiesChart] Fetch error', e)
      error.value = extractErrorMessage(e, 'Błąd pobierania danych.')
    }
  } finally {
    if (currentReq === requestSeq) {
      loading.value = false
    }
  }
}

watch(() => props.productId, fetchData, { immediate: true })

function addDays(d: Date, delta: number): Date {
  const nd = new Date(d)
  nd.setDate(nd.getDate() + delta)
  return nd
}

const series = computed(() => {
  const days = rangeDays.value
  const today = new Date()
  const start = addDays(
    new Date(today.getFullYear(), today.getMonth(), today.getDate()),
    -(days - 1),
  )

  const byDay: Record<string, DailyEntry> = {}
  for (const [k, v] of Object.entries(rawMap.value)) {
    const key = formatLocalDate(k)
    if (!key) continue
    const current = byDay[key] ?? { price: 0, quantity: 0 }
    byDay[key] = {
      price: current.price + (v.price ?? 0),
      quantity: current.quantity + (v.quantity ?? 0),
    }
  }

  const labels: string[] = []
  const quantities: number[] = []
  const priceValues: number[] = []

  for (let i = 0; i < days; i++) {
    const d = addDays(start, i)
    const key = formatLocalDate(d)
    const entry = byDay[key] ?? { price: 0, quantity: 0 }
    const label = `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`
    labels.push(label)
    quantities.push(entry.quantity)
    priceValues.push(entry.price)
  }

  return { labels, qtyValues: quantities, priceValues }
})

const chartData = computed(() => ({
  labels: series.value.labels,
  datasets: [
    {
      type: 'bar' as const,
      label: 'Ilość (szt.)',
      yAxisID: 'yQty',
      data: series.value.qtyValues,
      backgroundColor: 'rgba(59, 130, 246, 0.5)',
      borderColor: 'rgba(59, 130, 246, 1)',
      borderWidth: 1,
      borderRadius: 4,
    },
    {
      type: 'bar' as const,
      label: 'Cena (PLN)',
      yAxisID: 'yPrice',
      data: series.value.priceValues,
      backgroundColor: 'rgba(239, 68, 68, 0.5)',
      borderColor: 'rgba(239, 68, 68, 1)',
      borderWidth: 1,
      borderRadius: 4,
    },
  ],
}))

const chartOptions = {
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
    yQuantity: {
      beginAtZero: true,
      position: 'left' as const,
      ticks: { precision: 0 },
      title: { display: true, text: 'Sztuki' },
    },
    yPrice: {
      beginAtZero: true,
      position: 'right' as const,
      grid: { drawOnChartArea: false },
      ticks: {
        callback: (value: string | number) => `${value} zł`,
      },
      title: { display: true, text: 'Cena (PLN)' },
    },
  },
}

const rangeOptions = [
  { label: '1 tydzień', value: 7 as const },
  { label: '2 tygodnie', value: 14 as const },
  { label: '1 miesiąc', value: 30 as const },
]
</script>

<template>
  <div class="DailyQuantitiesChart flex flex-col gap-3">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap items-center gap-2">
        <span class="text-sm opacity-75">Zakres:</span>
        <SelectButton
          v-model="rangeDays"
          :options="rangeOptions"
          optionLabel="label"
          optionValue="value"
          size="small"
        />
      </div>
      <Button
        icon="pi pi-refresh"
        size="small"
        outlined
        :loading="loading"
        aria-label="Odśwież wykres produktu"
        @click="fetchData"
      />
    </div>

    <Message v-if="error" severity="error" :closable="false">{{ error }}</Message>

    <div v-if="loading" class="chart-state">
      <ProgressSpinner />
    </div>

    <div v-else class="chart-wrapper">
      <Chart type="bar" :data="chartData" :options="chartOptions" class="chart-canvas" />
    </div>
  </div>
</template>

<style scoped>
.chart-wrapper {
  height: 18rem;
  position: relative;
}

.chart-canvas {
  height: 100%;
  width: 100%;
}

.chart-state {
  height: 18rem;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
