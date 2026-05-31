<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import DailyQuantitiesChart from '@/components/DailyQuantitiesChart.vue'
import { axiosInstance, type Product } from '@/main.ts'

// Product options loaded from backend
const products = ref<Product[]>([])
const loading = ref(false)
const error = ref<string | null>(null)

// Four independent selections
const selected1 = ref<number | null>(null)
const selected2 = ref<number | null>(null)
const selected3 = ref<number | null>(null)
const selected4 = ref<number | null>(null)

onMounted(async () => {
  loading.value = true
  error.value = null
  try {
    // Backend returns a map category -> Product[] in some views; flatten if needed
    const resp = await axiosInstance.get('products')
    const data = resp.data as any
    let list: Product[] = []
    if (Array.isArray(data)) {
      list = data as Product[]
    } else if (data && typeof data === 'object') {
      // Flatten values if object of arrays
      Object.values(data).forEach((arr: any) => {
        if (Array.isArray(arr)) list.push(...(arr as Product[]))
      })
    }
    // Filter out items without id
    products.value = list.filter(p => p && p.id != null)

    // Initialize default selections with first four (if available)
    if (products.value.length > 0) selected1.value = products.value[0].id as number
    if (products.value.length > 1) selected2.value = products.value[1].id as number
    if (products.value.length > 2) selected3.value = products.value[2].id as number
    if (products.value.length > 3) selected4.value = products.value[3].id as number
  } catch (e: any) {
    console.error('[HomeView] Failed to load products', e)
    error.value = e?.message ?? 'Nie udało się załadować produktów.'
  } finally {
    loading.value = false
  }
})

const productOptions = computed(() => products.value)
</script>

<template>
  <div class="HomeView">
    <div v-if="error" class="p-3 border border-red-300 bg-red-50 text-red-700 rounded mb-3">{{ error }}</div>

    <div class="grid">
      <!-- Panel 1 -->
      <div class="panel">
        <div class="selector-row">
          <span class="label">Produkt:</span>
          <Dropdown v-model="selected1" :options="productOptions" optionLabel="name" optionValue="id" :disabled="loading || !productOptions.length" placeholder="Wybierz produkt" class="w-full" />
        </div>
        <DailyQuantitiesChart v-if="selected1 != null" :product-id="selected1" :initial-range-days="7" />
      </div>

      <!-- Panel 2 -->
      <div class="panel">
        <div class="selector-row">
          <span class="label">Produkt:</span>
          <Dropdown v-model="selected2" :options="productOptions" optionLabel="name" optionValue="id" :disabled="loading || !productOptions.length" placeholder="Wybierz produkt" class="w-full" />
        </div>
        <DailyQuantitiesChart v-if="selected2 != null" :product-id="selected2" :initial-range-days="7" />
      </div>

      <!-- Panel 3 -->
      <div class="panel">
        <div class="selector-row">
          <span class="label">Produkt:</span>
          <Dropdown v-model="selected3" :options="productOptions" optionLabel="name" optionValue="id" :disabled="loading || !productOptions.length" placeholder="Wybierz produkt" class="w-full" />
        </div>
        <DailyQuantitiesChart v-if="selected3 != null" :product-id="selected3" :initial-range-days="7" />
      </div>

      <!-- Panel 4 -->
      <div class="panel">
        <div class="selector-row">
          <span class="label">Produkt:</span>
          <Dropdown v-model="selected4" :options="productOptions" optionLabel="name" optionValue="id" :disabled="loading || !productOptions.length" placeholder="Wybierz produkt" class="w-full" />
        </div>
        <DailyQuantitiesChart v-if="selected4 != null" :product-id="selected4" :initial-range-days="7" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.grid {
  display: grid;
  grid-template-columns: repeat(1, minmax(0, 1fr));
  gap: 1rem;
}
@media (min-width: 900px) {
  .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
.panel { 
  display: flex; 
  flex-direction: column; 
  gap: 0.75rem; 
  padding: 0.75rem; 
  border: 1px solid #52525b;
  border-radius: 0.5rem; 
}
.selector-row { display: flex; align-items: center; gap: 0.5rem; }
.label { font-size: 0.9rem; color: #4b5563; }
.w-full { width: 100%; }
</style>