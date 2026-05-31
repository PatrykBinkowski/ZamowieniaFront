<script setup lang="ts">
import { ref, onMounted, watch, computed } from 'vue'
import { axiosInstance } from '@/main'

interface Props {
  productId: number
  initialRangeDays?: 7 | 14 | 30
}

type DailyEntry = { price: number; quantity: number }

const props = defineProps<Props>()

// UI state
const rangeDays = ref<7 | 14 | 30>(props.initialRangeDays ?? 7)
const loading = ref(false)
const error = ref<string | null>(null)

// Raw data from backend: map of ISO datetime -> { price, quantity }
const rawMap = ref<Record<string, DailyEntry>>({})

async function fetchData() {
  if (!props.productId && props.productId !== 0) return
  loading.value = true
  error.value = null
  try {
    const { data } = await axiosInstance.get<Record<string, number | DailyEntry>>(
      `products/${props.productId}/daily-quantities`
    )
    // Normalize to {price, quantity}
    const normalized: Record<string, DailyEntry> = {}
    Object.entries(data ?? {}).forEach(([k, v]) => {
      if (typeof v === 'number') {
        normalized[k] = { price: 0, quantity: v }
      } else if (v && typeof v === 'object') {
        const price = (v as any).price ?? 0
        const quantity = (v as any).quantity ?? 0
        normalized[k] = { price, quantity }
      }
    })
    rawMap.value = normalized
  } catch (e: any) {
    console.error('[DailyQuantitiesChart] Fetch error', e)
    error.value = e?.message ?? 'Błąd pobierania danych.'
  } finally {
    loading.value = false
  }
}

onMounted(fetchData)
watch(() => props.productId, fetchData)

function getDateKey(d: Date): string {
  // YYYY-MM-DD (local date)
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function addDays(d: Date, delta: number): Date {
  const nd = new Date(d)
  nd.setDate(nd.getDate() + delta)
  return nd
}

// Build per-day aggregates for price and quantity from rawMap (keys are ISO datetimes)
const series = computed(() => {
  const days = rangeDays.value
  // Build a list of days ending today (local time)
  const today = new Date()
  const start = addDays(new Date(today.getFullYear(), today.getMonth(), today.getDate()), -(days - 1))

  // Aggregate backend entries by local date key
  const byDay: Record<string, DailyEntry> = {}
  for (const [k, v] of Object.entries(rawMap.value)) {
    const d = new Date(k)
    if (isNaN(d.getTime())) continue
    const key = getDateKey(d)
    const current = byDay[key] ?? { price: 0, quantity: 0 }
    byDay[key] = {
      price: current.price + (v.price ?? 0),
      quantity: current.quantity + (v.quantity ?? 0)
    }
  }

  const labels: string[] = []
  const qtyValues: number[] = []
  const priceValues: number[] = []

  for (let i = 0; i < days; i++) {
    const d = addDays(start, i)
    const key = getDateKey(d)
    const entry = byDay[key] ?? { price: 0, quantity: 0 }
    // label as DD.MM
    const label = `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`
    labels.push(label)
    qtyValues.push(entry.quantity)
    priceValues.push(entry.price)
  }

  return { labels, qtyValues, priceValues }
})

const chartData = computed(() => ({
  labels: series.value.labels,
  datasets: [
    {
      type: 'bar' as const,
      label: 'Ilość (szt.)',
      yAxisID: 'yQty',
      data: series.value.qtyValues,
      backgroundColor: 'rgba(59,130,246,0.4)', // blue-500/40
      borderColor: 'rgba(59,130,246,1)',
      borderWidth: 2,
      borderRadius: 2,
    },
    {
      type: 'bar' as const,
      label: 'Cena (PLN)',
      yAxisID: 'yPrice',
      data: series.value.priceValues,
      borderColor: 'rgba(239,68,68,1)', // red-500
      backgroundColor: 'rgba(239,68,68,0.2)',
      borderWidth: 2,
      tension: 0.25,
      fill: false,
      pointRadius: 3,
      pointHoverRadius: 4,
    }
  ]
}))

const chartOptions = computed(() => ({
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
    yQty: {
      beginAtZero: true,
      position: 'left',
      ticks: { precision: 0 },
      title: { display: true, text: 'Sztuki' }
    },
    yPrice: {
      beginAtZero: true,
      position: 'right',
      grid: { drawOnChartArea: false },
      ticks: {
        callback: (value: any) => `${value} zł`
      },
      title: { display: true, text: 'Cena (PLN)' }
    }
  }
}))

const rangeOptions = [
  { label: '1 tydzień', value: 7 as const },
  { label: '2 tygodnie', value: 14 as const },
  { label: '1 miesiąc', value: 30 as const },
]
</script>

<template>
  <div class="DailyQuantitiesChart flex flex-col gap-3">
    <div class="flex items-center gap-2">
      <span class="text-sm text-gray-600">Zakres:</span>
      <!-- Using SelectButton from PrimeVue (auto-imported) -->
      <SelectButton v-model="rangeDays" :options="rangeOptions" optionLabel="label" optionValue="value" />
      <Button icon="pi pi-refresh" text :loading="loading" @click="fetchData" />
    </div>

    <div v-if="error" class="p-3 border border-red-300 bg-red-50 text-red-700 rounded">
      {{ error }}
    </div>

    <div v-if="loading" class="p-3 text-gray-600">Ładowanie danych...</div>

    <div v-else class="h-72">
      <!-- PrimeVue Chart wraps Chart.js -->
      <Chart type="bar" :data="chartData" :options="chartOptions" />
    </div>
  </div>
</template>

<style scoped>
</style>
