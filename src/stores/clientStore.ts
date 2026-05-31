import { ref, type Ref } from 'vue'
import { defineStore } from 'pinia'
import type { Client } from '@/main.ts'

export const useClientStore = defineStore('client', () => {
  const clients: Ref<Client[] | undefined> = ref()

  return { clients }
})
