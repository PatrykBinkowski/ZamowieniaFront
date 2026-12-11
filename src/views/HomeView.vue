<script setup lang="ts">
import ProgressSpinner from 'primevue/progressspinner'
import DashboardDailySalesCard from '@/components/home/DashboardDailySalesCard.vue'
import DashboardProfitableProductsCard from '@/components/home/DashboardProfitableProductsCard.vue'
import DashboardSummaryCards from '@/components/home/DashboardSummaryCards.vue'
import ProductSalesChartCard from '@/components/home/ProductSalesChartCard.vue'
import { useHomeDashboard } from '@/composables/useHomeDashboard'

const {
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
} = useHomeDashboard()
</script>

<template>
  <div class="HomeView flex flex-col gap-8 p-4">
    <section class="flex flex-col gap-4">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 class="text-xl font-semibold">Podsumowanie sprzedaży</h2>
          <p class="text-sm opacity-75">
            Zamówienia potwierdzone i dostarczone; otwarte jako oczekujące (anulowane wykluczone).
          </p>
        </div>

        <div class="flex flex-wrap items-end gap-2">
          <div>
            <label class="block text-sm opacity-75 mb-1">Od</label>
            <DatePicker
              v-model="dateFrom"
              dateFormat="yy-mm-dd"
              showIcon
              size="small"
              inputClass="w-36"
            />
          </div>
          <div>
            <label class="block text-sm opacity-75 mb-1">Do</label>
            <DatePicker
              v-model="dateTo"
              dateFormat="yy-mm-dd"
              showIcon
              size="small"
              inputClass="w-36"
            />
          </div>
          <Button
            icon="pi pi-refresh"
            size="small"
            outlined
            :loading="dashboardLoading"
            aria-label="Odśwież podsumowanie sprzedaży"
            @click="fetchDashboard"
          />
        </div>
      </div>

      <Message v-if="dashboardError" severity="error" :closable="false">
        {{ dashboardError }}
      </Message>

      <div v-if="dashboardLoading && !dashboard" class="flex justify-center p-8">
        <ProgressSpinner />
      </div>

      <template v-else-if="dashboard">
        <DashboardSummaryCards :dashboard="dashboard" />

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <DashboardDailySalesCard :sales-by-day="dashboard.salesByDay ?? []" />
          <DashboardProfitableProductsCard :products="dashboard.mostProfitableProducts ?? []" />
        </div>
      </template>
    </section>

    <!-- Per-product daily quantities charts -->
    <section class="flex flex-col gap-4">
      <div>
        <h2 class="text-xl font-semibold">Sprzedaż produktów w czasie</h2>
        <p class="text-sm opacity-75">Dzienna ilość i wartość zamówień dla wybranych produktów.</p>
      </div>

      <Message v-if="productsError" severity="error" :closable="false">
        {{ productsError }}
      </Message>

      <div v-if="productsLoading && !products.length" class="flex justify-center p-8">
        <ProgressSpinner />
      </div>

      <div v-else class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ProductSalesChartCard
          v-for="(_, index) in selectedProductIds"
          :key="index"
          v-model="selectedProductIds[index]"
          :products="products"
          :disabled="productsLoading"
        />
      </div>
    </section>
  </div>
</template>
