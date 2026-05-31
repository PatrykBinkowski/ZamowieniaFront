import './assets/main.css'

import { createApp } from 'vue'
import { createPinia } from 'pinia'
import PrimeVue from 'primevue/config';
import Aura from '@primeuix/themes/aura';
import axios from 'axios'


import App from './App.vue'
import router from './router'
import type { DatePickerEmits } from 'primevue'
import { PiniaColada } from '@pinia/colada'

const app = createApp(App)

app.use(createPinia())
app.use(PiniaColada)
app.use(router)
app.use(PrimeVue, {
  theme: {
    preset: Aura
  }
})

export const axiosInstance = axios.create({
  baseURL: 'http://localhost:8080/api/',
  withCredentials: true
});

axiosInstance.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token') // or whatever key you use
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  },
)

axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && (error.response.status === 401 || error.response.status === 403)) {
      // Logic for expired token: clear storage and redirect
      localStorage.removeItem('token')
      router.push('/login')
    }
    return Promise.reject(error)
  },
)

app.mount('#app')

export interface Client {
  id?: number,
  companyName: string,
  email: string,
  phone: string,
  street: string,
  buildingNumber: string,
  zipCode: string,
  city: string,
  nip: string,
}

export interface Order {
  id?: number,
  clientId: number | null,
  orderItemList?: OrderItem[],
  orderDate: Date,
  deliveryDate: Date,
  status: string,
  clientName?: string,
}

export interface Product {
  id?: number,
  name: string,
  purchasePrice: number,
  margin: number,
  description: string,
  unit: string
  category: string,
  inventoryQuantity: number,
}

export interface OrderItem {
  id?: number,
  order: Order,
  product: Product,
  quantity: number,
  price: number,
}

export interface CreateOrderItemRequest {
  productId: number,
  price: number,
  quantity: number,
}

export interface CreateOrderRequest {
  clientId: number | null,
  orderItemList: CreateOrderItemRequest[],
  orderDate: Date,
  deliveryDate: Date,
  status: string
}

export interface UpsertOrderRequest {
  clientId: number,
  deliveryDate: Date,
  orderItemList: UpsertOrderItemRequest[],
}

export interface UpsertOrderItemRequest {
  productId: number,
  orderId: number,
  price: number,
  quantity: number,
}

export interface User {
  id?: number,
  username: string,
  password: string,
  role: string
}

export interface SingupRequest {
  username: string,
  password: string,
  role: string,
}

export interface ProductDailySales {
  date: Date,
  quantity: number,
  price: number,
}

export interface ProductSales {
  id: number,
  name: string,
  soldQuantitySum: number,
  salePriceSum: number,
  purchasePriceSum: number,
}
