<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef } from 'vue'
import {
  axiosInstance,
  extractErrorMessage,
  formatLocalDate,
  formatMoney,
  type Client,
  type ClientOrdersDTO,
  type DailyProfitReportDTO,
  type DailySalesReportDTO,
  type OrderRecord,
  type ProductProfitReportDTO,
  type ReportSummaryDTO,
} from '@/main.ts'
import { useQuery } from '@pinia/colada'
import Button from 'primevue/button'
import DatePicker from 'primevue/datepicker'
import ProgressSpinner from 'primevue/progressspinner'
import Message from 'primevue/message'
import DataTable from 'primevue/datatable'
import Column from 'primevue/column'

type ReportDataMap = Record<string, ClientOrdersDTO[]>

interface ReportRow {
  client: Client
  order: OrderRecord
}

interface DayGroup {
  date: string
  rows: ReportRow[]
}

const reportMode = shallowRef<'confirmed' | 'analytics'>('confirmed')
const modeOptions = [
  { label: 'Potwierdzone zamówienia', value: 'confirmed' as const },
  { label: 'Analiza finansowa', value: 'analytics' as const },
]

const initialDateFrom = new Date()
initialDateFrom.setDate(initialDateFrom.getDate() - 7)

const dateFrom = shallowRef<Date>(initialDateFrom)
const dateTo = shallowRef<Date>(new Date())
const limit = shallowRef<number>(5)
const isPrinting = shallowRef(false)

const dateFromStr = computed(() => formatLocalDate(dateFrom.value))
const dateToStr = computed(() => formatLocalDate(dateTo.value))
const generatedDateStr = computed(() => formatLocalDate(new Date()))

const {
  data: reportData,
  error: confirmedError,
  isLoading: isConfirmedLoading,
  refetch: refetchConfirmed,
} = useQuery({
  key: () => ['report', 'confirmed', dateFromStr.value, dateToStr.value],
  enabled: () => Boolean(dateFromStr.value && dateToStr.value),
  query: async () => {
    const params = {
      dateFrom: dateFromStr.value,
      dateTo: dateToStr.value,
    }
    const resp = await axiosInstance.get<ReportDataMap>('orders/confirmed-orders-by-date', {
      params,
    })
    return resp.data
  },
})

const {
  data: analyticsData,
  error: analyticsError,
  isLoading: isAnalyticsLoading,
  refetch: refetchAnalytics,
} = useQuery({
  key: () => ['report', 'analytics', dateFromStr.value, dateToStr.value, limit.value],
  enabled: () => Boolean(dateFromStr.value && dateToStr.value),
  query: async () => {
    const params = {
      dateFrom: dateFromStr.value,
      dateTo: dateToStr.value,
    }
    const [
      summaryResp,
      salesByDayResp,
      profitByDayResp,
      profitabilityResp,
      mostProfitableResp,
      leastProfitableResp,
    ] = await Promise.all([
      axiosInstance.get<ReportSummaryDTO>('reports/summary', { params }),
      axiosInstance.get<DailySalesReportDTO[]>('reports/sales-by-day', { params }),
      axiosInstance.get<DailyProfitReportDTO[]>('reports/profit-by-day', { params }),
      axiosInstance.get<ProductProfitReportDTO[]>('reports/product-profitability', { params }),
      axiosInstance.get<ProductProfitReportDTO[]>('reports/most-profitable', {
        params: { ...params, limit: limit.value },
      }),
      axiosInstance.get<ProductProfitReportDTO[]>('reports/least-profitable', {
        params: { ...params, limit: limit.value },
      }),
    ])
    return {
      summary: summaryResp.data,
      salesByDay: salesByDayResp.data,
      profitByDay: profitByDayResp.data,
      productProfitability: profitabilityResp.data,
      mostProfitable: mostProfitableResp.data,
      leastProfitable: leastProfitableResp.data,
    }
  },
})

const isLoading = computed(() =>
  reportMode.value === 'confirmed' ? isConfirmedLoading.value : isAnalyticsLoading.value,
)

const activeErrorMessage = computed(() => {
  const err = reportMode.value === 'confirmed' ? confirmedError.value : analyticsError.value
  return err ? extractErrorMessage(err, 'Nie udało się pobrać danych raportu.') : null
})

function refreshActiveReport() {
  if (!dateFromStr.value || !dateToStr.value) {
    return
  }
  if (reportMode.value === 'confirmed') {
    void refetchConfirmed()
  } else {
    void refetchAnalytics()
  }
}

const dataByDate = computed<DayGroup[]>(() => {
  if (!reportData.value) return []

  const sortedDates = Object.keys(reportData.value).sort()

  return sortedDates.map((date) => {
    const dayEntries = reportData.value?.[date] ?? []
    const rows: ReportRow[] = []

    for (const entry of dayEntries) {
      const { client, orders } = entry
      for (const order of orders) {
        rows.push({
          client,
          order,
        })
      }
    }

    return {
      date,
      rows,
    }
  })
})

const profitabilityTotals = computed(() => {
  const rows = analyticsData.value?.productProfitability ?? []
  return rows.reduce(
    (acc, row) => ({
      quantitySold: acc.quantitySold + Number(row.quantitySold ?? 0),
      revenue: acc.revenue + Number(row.revenue ?? 0),
      cost: acc.cost + Number(row.cost ?? 0),
      profit: acc.profit + Number(row.profit ?? 0),
    }),
    { quantitySold: 0, revenue: 0, cost: 0, profit: 0 },
  )
})

function calculateOrderTotal(order: OrderRecord) {
  return order.orderItemList?.reduce((sum, item) => sum + item.price * item.quantity, 0) ?? 0
}

function calculateClientTotal(orders: OrderRecord[]) {
  return orders.reduce((sum, order) => sum + calculateOrderTotal(order), 0)
}

let savedDocumentTitle: string | null = null

function getPrintDocumentTitle() {
  const prefix =
    reportMode.value === 'confirmed' ? 'Raport_potwierdzonych_zamowien' : 'Analiza_finansowa'
  return `${prefix}_${dateFromStr.value}_${dateToStr.value}`
}

function handleBeforePrint() {
  isPrinting.value = true
  if (savedDocumentTitle === null) {
    savedDocumentTitle = document.title
  }
  document.title = getPrintDocumentTitle()
}

function handleAfterPrint() {
  isPrinting.value = false
  if (savedDocumentTitle !== null) {
    document.title = savedDocumentTitle
    savedDocumentTitle = null
  }
}

onMounted(() => {
  window.addEventListener('beforeprint', handleBeforePrint)
  window.addEventListener('afterprint', handleAfterPrint)
})

onBeforeUnmount(() => {
  window.removeEventListener('beforeprint', handleBeforePrint)
  window.removeEventListener('afterprint', handleAfterPrint)
  handleAfterPrint()
})

async function printReport() {
  handleBeforePrint()
  await nextTick()
  window.print()
}
</script>

<template>
  <div class="ReportView p-4">
    <div class="flex flex-wrap justify-between items-center gap-3 mb-4 no-print">
      <h1 class="text-2xl font-bold">Raporty</h1>
      <div class="flex items-center gap-2">
        <SelectButton
          v-model="reportMode"
          :options="modeOptions"
          optionLabel="label"
          optionValue="value"
        />
        <Button label="Drukuj PDF" icon="pi pi-print" @click="printReport" />
      </div>
    </div>

    <div class="card p-4 mb-4 no-print">
      <div class="flex flex-wrap gap-4 items-end">
        <div class="flex flex-col gap-2">
          <label for="dateFrom">Data od</label>
          <DatePicker id="dateFrom" v-model="dateFrom" dateFormat="yy-mm-dd" showIcon />
        </div>
        <div class="flex flex-col gap-2">
          <label for="dateTo">Data do</label>
          <DatePicker id="dateTo" v-model="dateTo" dateFormat="yy-mm-dd" showIcon />
        </div>
        <Button
          label="Generuj"
          icon="pi pi-refresh"
          @click="refreshActiveReport"
          :loading="isLoading"
        />
      </div>
    </div>

    <Message v-if="activeErrorMessage" severity="error" :closable="false" class="mb-4 no-print">
      {{ activeErrorMessage }}
    </Message>

    <div v-if="isLoading" class="flex justify-center p-8">
      <ProgressSpinner />
    </div>

    <!-- Mode 1: Confirmed Orders by Date (/api/orders/confirmed-orders-by-date - CONFIRMED only) -->
    <div v-else-if="reportMode === 'confirmed'" class="report-content">
      <header class="print-only print-header">
        <div class="print-header-meta">
          <span class="print-brand">Skup warzyw i owoców</span>
          <span>Wygenerowano: {{ generatedDateStr }}</span>
        </div>
        <h1 class="print-title">Raport potwierdzonych zamówień</h1>
        <p class="print-period">Okres: {{ dateFromStr }} – {{ dateToStr }}</p>
        <p class="print-scope">
          Obejmuje wyłącznie zamówienia o statusie potwierdzonym (CONFIRMED).
        </p>
      </header>

      <p class="text-sm opacity-75 mb-4 no-print">
        Obejmuje wyłącznie zamówienia o statusie potwierdzonym (CONFIRMED).
      </p>

      <div v-if="dataByDate.length === 0" class="text-center p-8">
        <Message severity="info">Brak potwierdzonych zamówień w wybranym okresie.</Message>
      </div>

      <div v-else>
        <div v-for="dayData in dataByDate" :key="dayData.date" class="mb-8 print-day-block">
          <h2 class="text-xl font-bold mb-2 flex items-center gap-2 print-section-title">
            <i class="pi pi-calendar no-print"></i>
            {{ dayData.date }}
          </h2>

          <DataTable
            :value="dayData.rows"
            rowGroupMode="subheader"
            groupRowsBy="client.companyName"
            sortField="client.companyName"
            :sortOrder="1"
            responsiveLayout="stack"
            class="p-datatable-gridlines p-datatable-sm report-table"
          >
            <template #groupheader="{ data }">
              <div class="flex items-center justify-between p-2 font-bold">
                <span>Klient: {{ data.client.companyName }}</span>
                <span class="num-cell">
                  Suma:
                  {{
                    formatMoney(
                      calculateClientTotal(
                        dayData.rows
                          .filter((r) => r.client.id === data.client.id)
                          .map((r) => r.order),
                      ),
                    )
                  }}
                </span>
              </div>
            </template>

            <Column field="client.companyName" header="Klient" class="hidden"></Column>

            <Column header="Zamówienie">
              <template #body="{ data }">
                <span class="font-medium">Zamówienie #{{ data.order.id }}</span>
              </template>
            </Column>

            <Column header="Pozycje">
              <template #body="{ data }">
                <ul class="text-sm list-disc list-inside">
                  <li v-for="item in data.order.orderItemList" :key="item.id">
                    {{ item.product.name }}: {{ item.quantity }} {{ item.product.unit }} ×
                    {{ formatMoney(item.price) }}
                  </li>
                </ul>
              </template>
            </Column>

            <Column header="Wartość" headerClass="num-col-header" bodyClass="num-cell">
              <template #body="{ data }">
                <span>{{ formatMoney(calculateOrderTotal(data.order)) }}</span>
              </template>
            </Column>

            <template #footer>
              <div class="flex justify-end p-2 font-bold">
                <span class="mr-4">Suma dla dnia {{ dayData.date }}:</span>
                <span class="num-cell">
                  {{
                    formatMoney(
                      dayData.rows.reduce(
                        (acc, curr) => acc + calculateOrderTotal(curr.order),
                        0,
                      ),
                    )
                  }}
                </span>
              </div>
            </template>
          </DataTable>
        </div>
      </div>
    </div>

    <!-- Mode 2: Financial & Profitability Analytics (/api/reports/* - CONFIRMED + DELIVERED, OPEN as pending) -->
    <div v-else-if="analyticsData" class="analytics-report flex flex-col gap-6">
      <header class="print-only print-header">
        <div class="print-header-meta">
          <span class="print-brand">Skup warzyw i owoców</span>
          <span>Wygenerowano: {{ generatedDateStr }}</span>
        </div>
        <h1 class="print-title">Raport finansowy i rentowności</h1>
        <p class="print-period">Okres: {{ dateFromStr }} – {{ dateToStr }}</p>
        <p class="print-scope">
          Podsumowanie i rentowność obejmują zamówienia potwierdzone i dostarczone. Zamówienia
          otwarte są wykazywane jako sprzedaż oczekująca, a anulowane są wykluczone.
        </p>
      </header>

      <p class="text-sm opacity-75 no-print">
        Podsumowanie i rentowność obejmują zamówienia potwierdzone i dostarczone. Zamówienia otwarte
        są wykazywane osobno jako sprzedaż oczekująca, a anulowane są wykluczone.
      </p>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-4 print-kpi-grid">
        <Card class="report-card kpi-card">
          <template #title>Sprzedaż</template>
          <template #content>
            <div class="text-2xl font-bold kpi-value">
              {{ formatMoney(analyticsData.summary.totalSales) }}
            </div>
            <div class="text-sm opacity-75 mt-1 kpi-subtitle">Potwierdzone i dostarczone</div>
          </template>
        </Card>
        <Card class="report-card kpi-card">
          <template #title>Całkowity zysk</template>
          <template #content>
            <div class="text-2xl font-bold kpi-value">
              {{ formatMoney(analyticsData.summary.totalProfit) }}
            </div>
            <div class="text-sm opacity-75 mt-1 kpi-subtitle">Potwierdzone i dostarczone</div>
          </template>
        </Card>
        <Card class="report-card kpi-card">
          <template #title>Liczba zamówień</template>
          <template #content>
            <div class="text-2xl font-bold kpi-value">{{ analyticsData.summary.orderCount }}</div>
            <div class="text-sm opacity-75 mt-1 kpi-subtitle">Potwierdzone i dostarczone</div>
          </template>
        </Card>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 print-grid-2">
        <Card class="report-card print-section">
          <template #title>Sprzedaż dzienna</template>
          <template #content>
            <DataTable
              :value="analyticsData.salesByDay"
              class="p-datatable-sm p-datatable-striped report-table"
            >
              <Column field="date" header="Data" bodyClass="whitespace-nowrap" />
              <Column
                header="Potwierdzona i dostarczona"
                headerClass="num-col-header"
                bodyClass="num-cell"
              >
                <template #body="{ data }">
                  {{ formatMoney(data.confirmedSales) }} ({{ data.confirmedOrderCount }})
                </template>
              </Column>
              <Column header="Oczekująca" headerClass="num-col-header" bodyClass="num-cell">
                <template #body="{ data }">
                  {{ formatMoney(data.pendingSales) }} ({{ data.pendingOrderCount }})
                </template>
              </Column>
            </DataTable>
          </template>
        </Card>

        <Card class="report-card print-section">
          <template #title>Zysk dzienny</template>
          <template #content>
            <DataTable
              :value="analyticsData.profitByDay"
              class="p-datatable-sm p-datatable-striped report-table"
            >
              <Column field="date" header="Data" bodyClass="whitespace-nowrap" />
              <Column header="Zysk" headerClass="num-col-header" bodyClass="num-cell">
                <template #body="{ data }">{{ formatMoney(data.profit) }}</template>
              </Column>
            </DataTable>
          </template>
        </Card>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 print-grid-2">
        <Card class="report-card print-section">
          <template #title>Najbardziej rentowne produkty (Top {{ limit }})</template>
          <template #content>
            <DataTable
              :value="analyticsData.mostProfitable"
              class="p-datatable-sm p-datatable-striped report-table"
            >
              <Column field="productName" header="Produkt" />
              <Column
                field="quantitySold"
                header="Ilość"
                headerClass="num-col-header"
                bodyClass="num-cell"
              />
              <Column header="Przychód" headerClass="num-col-header" bodyClass="num-cell">
                <template #body="{ data }">{{ formatMoney(data.revenue) }}</template>
              </Column>
              <Column header="Zysk" headerClass="num-col-header" bodyClass="num-cell">
                <template #body="{ data }">{{ formatMoney(data.profit) }}</template>
              </Column>
            </DataTable>
          </template>
        </Card>

        <Card class="report-card print-section">
          <template #title>Najmniej rentowne produkty (Top {{ limit }})</template>
          <template #content>
            <DataTable
              :value="analyticsData.leastProfitable"
              class="p-datatable-sm p-datatable-striped report-table"
            >
              <Column field="productName" header="Produkt" />
              <Column
                field="quantitySold"
                header="Ilość"
                headerClass="num-col-header"
                bodyClass="num-cell"
              />
              <Column header="Przychód" headerClass="num-col-header" bodyClass="num-cell">
                <template #body="{ data }">{{ formatMoney(data.revenue) }}</template>
              </Column>
              <Column header="Zysk" headerClass="num-col-header" bodyClass="num-cell">
                <template #body="{ data }">{{ formatMoney(data.profit) }}</template>
              </Column>
            </DataTable>
          </template>
        </Card>
      </div>

      <Card class="report-card print-section-allow-break">
        <template #title>Rentowność wszystkich produktów</template>
        <template #content>
          <DataTable
            :value="analyticsData.productProfitability"
            :paginator="!isPrinting"
            :rows="10"
            class="p-datatable-sm p-datatable-striped p-datatable-gridlines report-table"
          >
            <Column field="productName" header="Produkt" :sortable="true" footer="Razem" />
            <Column
              field="quantitySold"
              header="Sprzedana ilość"
              :sortable="true"
              headerClass="num-col-header"
              bodyClass="num-cell"
              footerClass="num-cell"
              :footer="String(Number(profitabilityTotals.quantitySold.toFixed(2)))"
            />
            <Column
              field="revenue"
              header="Przychód"
              :sortable="true"
              headerClass="num-col-header"
              bodyClass="num-cell"
              footerClass="num-cell"
              :footer="formatMoney(profitabilityTotals.revenue)"
            >
              <template #body="{ data }">{{ formatMoney(data.revenue) }}</template>
            </Column>
            <Column
              field="cost"
              header="Koszt"
              :sortable="true"
              headerClass="num-col-header"
              bodyClass="num-cell"
              footerClass="num-cell"
              :footer="formatMoney(profitabilityTotals.cost)"
            >
              <template #body="{ data }">{{ formatMoney(data.cost) }}</template>
            </Column>
            <Column
              field="profit"
              header="Zysk"
              :sortable="true"
              headerClass="num-col-header"
              bodyClass="num-cell"
              footerClass="num-cell"
              :footer="formatMoney(profitabilityTotals.profit)"
            >
              <template #body="{ data }">{{ formatMoney(data.profit) }}</template>
            </Column>
          </DataTable>
        </template>
      </Card>
    </div>
  </div>
</template>

<style scoped>
.print-only {
  display: none;
}

.kpi-value {
  font-variant-numeric: tabular-nums;
}

:deep(.num-cell) {
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

:deep(.num-col-header .p-datatable-column-header-content) {
  justify-content: flex-end;
}

:deep(.report-table tfoot td) {
  font-weight: 700;
}

@media print {
  .no-print {
    display: none !important;
  }

  .print-only {
    display: block !important;
  }

  .ReportView {
    padding: 0 !important;
    color: #0f172a;
    font-size: 11px;
    line-height: 1.35;
  }

  .print-header {
    border-bottom: 2px solid #0f172a;
    padding-bottom: 10px;
    margin-bottom: 14px;
  }

  .print-header-meta {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    font-size: 10px;
    color: #475569;
    margin-bottom: 4px;
  }

  .print-brand {
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: #0f172a;
  }

  .print-title {
    font-size: 18px;
    font-weight: 700;
    margin: 0;
    color: #0f172a;
  }

  .print-period {
    font-size: 12px;
    font-weight: 600;
    margin: 3px 0 0;
    color: #1e293b;
  }

  .print-scope {
    font-size: 10px;
    color: #64748b;
    margin: 4px 0 0;
  }

  .analytics-report {
    gap: 12px !important;
  }

  .print-kpi-grid {
    display: grid !important;
    grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
    gap: 10px !important;
  }

  .print-grid-2 {
    display: grid !important;
    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
    gap: 12px !important;
  }

  .print-section {
    break-inside: avoid;
    page-break-inside: avoid;
  }

  .print-day-block {
    margin-bottom: 14px !important;
    break-inside: avoid;
    page-break-inside: avoid;
  }

  .print-section-title {
    font-size: 13px !important;
    margin-bottom: 6px !important;
    color: #0f172a;
  }

  /* Flatten PrimeVue Cards into clean document panels */
  :deep(.report-card.p-card) {
    background: #ffffff !important;
    color: #0f172a !important;
    border: 1px solid #cbd5e1 !important;
    border-radius: 4px !important;
    box-shadow: none !important;
  }

  :deep(.report-card .p-card-body) {
    padding: 8px 10px !important;
    gap: 6px !important;
  }

  :deep(.report-card .p-card-title) {
    font-size: 12px !important;
    font-weight: 700 !important;
    color: #0f172a !important;
    margin: 0 !important;
  }

  :deep(.kpi-card.p-card) {
    background: #f8fafc !important;
  }

  :deep(.kpi-card .p-card-title) {
    font-size: 10px !important;
    text-transform: uppercase;
    letter-spacing: 0.03em;
    color: #475569 !important;
  }

  :deep(.kpi-card .text-2xl) {
    font-size: 17px !important;
    line-height: 1.2 !important;
    color: #0f172a !important;
    text-align: left !important;
  }

  .kpi-subtitle {
    font-size: 9px !important;
    color: #64748b !important;
    opacity: 1 !important;
    margin-top: 2px !important;
  }

  /* Clean, compact financial tables */
  :deep(.report-table .p-datatable-table) {
    width: 100%;
    border-collapse: collapse !important;
    font-size: 10.5px !important;
  }

  :deep(.report-table thead) {
    display: table-header-group;
  }

  :deep(.report-table tr) {
    break-inside: avoid;
    page-break-inside: avoid;
  }

  :deep(.report-table th),
  :deep(.report-table td) {
    padding: 4px 6px !important;
    border: 1px solid #cbd5e1 !important;
    color: #0f172a !important;
    background: transparent !important;
  }

  :deep(.report-table thead th) {
    background: #f1f5f9 !important;
    font-weight: 700 !important;
    color: #0f172a !important;
  }

  :deep(.report-table tbody tr:nth-child(even) td) {
    background: #f8fafc !important;
  }

  :deep(.report-table tfoot td) {
    background: #f1f5f9 !important;
    font-weight: 700 !important;
    border-top: 1.5px solid #64748b !important;
  }

  :deep(.report-table .p-datatable-row-group-header td) {
    background: #e2e8f0 !important;
    font-weight: 700 !important;
  }

  :deep(.report-table .p-datatable-footer) {
    background: #f1f5f9 !important;
    border: 1px solid #cbd5e1 !important;
    border-top: none !important;
    padding: 4px 6px !important;
    color: #0f172a !important;
  }

  /* Hide web-only interactive controls in PDF */
  :deep(.p-paginator),
  :deep(.p-datatable-sort-icon),
  :deep(.p-datatable-sort-badge) {
    display: none !important;
  }
}
</style>
