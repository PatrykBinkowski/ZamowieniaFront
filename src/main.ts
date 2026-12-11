import './assets/main.css'

import { createApp } from 'vue'
import { createPinia } from 'pinia'
import PrimeVue from 'primevue/config'
import Aura from '@primeuix/themes/aura'
import axios from 'axios'

import App from './App.vue'
import router from './router'
import { PiniaColada } from '@pinia/colada'
import { useAdminStore } from './stores/adminStore'

export * from './types'

export const axiosInstance = axios.create({
  baseURL: 'http://localhost:8120/api/',
  withCredentials: true,
})

axiosInstance.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => {
    throw error
  },
)

axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status
    const requestUrl: string = error.config?.url ?? ''
    const isLoginRequest = requestUrl.includes('auth/login')

    if (status === 401 && !isLoginRequest) {
      useAdminStore().logout()
      if (router.currentRoute.value.path !== '/login') {
        router.push('/login')
      }
    } else if (status === 403 && !localStorage.getItem('token')) {
      if (router.currentRoute.value.path !== '/login') {
        router.push('/login')
      }
    }
    throw error
  },
)

const app = createApp(App)

app.use(createPinia())
app.use(PiniaColada)
app.use(router)
app.use(PrimeVue, {
  theme: {
    preset: Aura,
  },
})

app.mount('#app')
