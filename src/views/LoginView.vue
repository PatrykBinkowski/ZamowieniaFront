<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { axiosInstance, extractErrorMessage, type LoginRequest, type LoginResponse } from '@/main'
import { useAdminStore } from '@/stores/adminStore'

const router = useRouter()
const adminStore = useAdminStore()

const form = ref<LoginRequest>({
  username: '',
  password: '',
})

const loading = ref(false)
const error = ref<string | null>(null)

async function onSubmit() {
  error.value = null
  if (!form.value.username || !form.value.password) {
    error.value = 'Wprowadź nazwę użytkownika i hasło.'
    return
  }
  loading.value = true
  try {
    const resp = await axiosInstance.post<LoginResponse>('auth/login', form.value)
    adminStore.setAuth(resp.data.token, form.value.username, resp.data.temporaryPassword)
    if (resp.data.temporaryPassword) {
      router.push({ name: 'change-password', query: { username: form.value.username, temp: '1' } })
    } else {
      router.push('/')
    }
  } catch (e: unknown) {
    error.value = extractErrorMessage(e, 'Logowanie nie powiodło się.')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="p-4 max-w-md mx-auto">
    <h2 class="text-2xl font-semibold mb-4">Logowanie</h2>

    <div v-if="error" class="p-3 mb-3 border border-red-300 text-red-700 rounded">{{ error }}</div>

    <form @submit.prevent="onSubmit" class="space-y-4">
      <div class="flex flex-col gap-2">
        <label for="username" class="font-medium">Nazwa użytkownika</label>
        <InputText id="username" v-model="form.username" placeholder="Wpisz nazwę użytkownika" />
      </div>

      <div class="flex flex-col gap-2">
        <label for="password" class="font-medium">Hasło</label>
        <Password id="password" v-model="form.password" :feedback="false" toggleMask inputClass="w-full" />
      </div>

      <Button type="submit" label="Zaloguj" :loading="loading" class="w-full" />
    </form>
  </div>
</template>

<style scoped>
</style>
