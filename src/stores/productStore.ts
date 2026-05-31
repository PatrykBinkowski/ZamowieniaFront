import { ref, computed, type Ref } from 'vue'
import { defineStore } from 'pinia'
import type { Product } from '@/main.ts'

export const useProductStore = defineStore('product', () => {
  const products : Ref<Map<String, Array<Product>> | undefined> = ref()

  return { products }
})
