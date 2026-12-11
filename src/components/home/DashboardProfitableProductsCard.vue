<script setup lang="ts">
import { formatMoney, type ProductProfitReportDTO } from '@/main.ts'

defineProps<{
  products: ProductProfitReportDTO[]
}>()
</script>

<template>
  <Card class="h-full">
    <template #title>Najbardziej rentowne produkty</template>
    <template #subtitle>Na podstawie zamówień potwierdzonych i dostarczonych</template>
    <template #content>
      <DataTable :value="products" class="p-datatable-sm p-datatable-striped">
        <Column field="productName" header="Produkt" />
        <Column field="quantitySold" header="Ilość" />
        <Column header="Przychód">
          <template #body="{ data }">{{ formatMoney(data.revenue) }}</template>
        </Column>
        <Column header="Zysk">
          <template #body="{ data }">{{ formatMoney(data.profit) }}</template>
        </Column>
        <template #empty>
          <div class="text-sm opacity-75 py-4 text-center">
            Brak danych rentowności w wybranym okresie.
          </div>
        </template>
      </DataTable>
    </template>
  </Card>
</template>
