<script setup lang="ts">
import { computed } from 'vue'
import DailyQuantitiesChart from '@/components/DailyQuantitiesChart.vue'
import type { Product } from '@/main.ts'

const selectedProductId = defineModel<number | null>({ default: null })

const props = withDefaults(
  defineProps<{
    products: Product[]
    disabled?: boolean
  }>(),
  {
    disabled: false,
  },
)

const selectedProductName = computed(
  () => props.products.find((p) => p.id === selectedProductId.value)?.name ?? null,
)
</script>

<template>
  <Card class="h-full">
    <template #title>{{ selectedProductName ?? 'Sprzedaż produktu' }}</template>
    <template #subtitle>Dzienna ilość i wartość zamówień produktu</template>
    <template #content>
      <div class="flex flex-col gap-3">
        <div class="flex items-center gap-2">
          <label class="text-sm opacity-75 shrink-0">Produkt:</label>
          <Select
            v-model="selectedProductId"
            :options="products"
            optionLabel="name"
            optionValue="id"
            :disabled="disabled || !products.length"
            placeholder="Wybierz produkt"
            size="small"
            class="w-full"
          />
        </div>

        <DailyQuantitiesChart
          v-if="selectedProductId != null"
          :product-id="selectedProductId"
          :initial-range-days="7"
        />
        <div v-else class="empty-chart-state">
          <Message severity="info" :closable="false">
            Wybierz produkt, aby wyświetlić wykres.
          </Message>
        </div>
      </div>
    </template>
  </Card>
</template>

<style scoped>
.empty-chart-state {
  height: 18rem;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
