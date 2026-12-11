import { onMounted, ref, shallowRef, watch } from 'vue'
import {
  axiosInstance,
  extractErrorMessage,
  formatLocalDate,
  type Product,
  type ReportDashboardDTO,
} from '@/main.ts'

const CHART_PANEL_COUNT = 4

export function useHomeDashboard() {
  const initialFrom = new Date()
  initialFrom.setDate(initialFrom.getDate() - 30)

  const dateFrom = shallowRef<Date | null>(initialFrom)
  const dateTo = shallowRef<Date | null>(new Date())

  const dashboard = ref<ReportDashboardDTO | null>(null)
  const dashboardLoading = shallowRef(false)
  const dashboardError = shallowRef<string | null>(null)

  const products = ref<Product[]>([])
  const productsLoading = shallowRef(false)
  const productsError = shallowRef<string | null>(null)
  const selectedProductIds = ref<(number | null)[]>(Array(CHART_PANEL_COUNT).fill(null))

  let dashboardRequestSeq = 0

  async function fetchProducts() {
    productsLoading.value = true
    productsError.value = null
    try {
      const resp = await axiosInstance.get<Product[]>('products/all')
      const list = Array.isArray(resp.data) ? resp.data : []
      products.value = list.filter((p) => p && p.id != null)

      selectedProductIds.value = Array.from({ length: CHART_PANEL_COUNT }, (_, idx) => {
        const current = selectedProductIds.value[idx]
        if (current != null) return current
        return products.value[idx]?.id ?? null
      })
    } catch (e: unknown) {
      console.error('[useHomeDashboard] Failed to load products', e)
      productsError.value = extractErrorMessage(e, 'Nie udało się załadować produktów.')
    } finally {
      productsLoading.value = false
    }
  }

  async function fetchDashboard() {
    const fromStr = formatLocalDate(dateFrom.value)
    const toStr = formatLocalDate(dateTo.value)

    if (fromStr && toStr && fromStr > toStr) {
      dashboardError.value = 'Data początkowa nie może być późniejsza niż data końcowa.'
      return
    }

    const requestId = ++dashboardRequestSeq
    dashboardLoading.value = true
    dashboardError.value = null

    try {
      const params: Record<string, string> = {}
      if (fromStr) params.dateFrom = fromStr
      if (toStr) params.dateTo = toStr
      const resp = await axiosInstance.get<ReportDashboardDTO>('reports/dashboard', { params })
      if (requestId === dashboardRequestSeq) {
        dashboard.value = resp.data
      }
    } catch (e: unknown) {
      if (requestId === dashboardRequestSeq) {
        console.error('[useHomeDashboard] Failed to load dashboard report', e)
        dashboardError.value = extractErrorMessage(e, 'Nie udało się załadować raportu głównego.')
      }
    } finally {
      if (requestId === dashboardRequestSeq) {
        dashboardLoading.value = false
      }
    }
  }

  watch(
    [dateFrom, dateTo],
    () => {
      void fetchDashboard()
    },
    { immediate: true },
  )

  onMounted(() => {
    void fetchProducts()
  })

  return {
    dateFrom,
    dateTo,
    dashboard,
    dashboardLoading,
    dashboardError,
    products,
    productsLoading,
    productsError,
    selectedProductIds,
    fetchDashboard,
    fetchProducts,
  }
}
