<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { axiosInstance, type User } from '@/main'

const router = useRouter()

// Model based on User interface
const form = ref<Pick<User, 'username' | 'password'>>({
  username: '',
  password: ''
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
    const url = 'auth/login?username=' + form.value.username + '&password=' + form.value.password;
    // Adjust endpoint according to backend; placeholder below
    const resp = await axiosInstance.post(url, {
      username: form.value.username,
      password: form.value.password
    })
    console.log(resp);
    localStorage.setItem('token', resp.data.token);
    // On success, redirect to home (or dashboard)
    //router.push('/')
  } catch (e: any) {
    error.value = e?.response?.data?.message || 'Logowanie nie powiodło się.'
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
