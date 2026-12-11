<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { axiosInstance, extractErrorMessage, type ChangePasswordRequest } from '@/main'
import { useAdminStore } from '@/stores/adminStore'

const route = useRoute()
const router = useRouter()
const adminStore = useAdminStore()

const form = ref<ChangePasswordRequest>({
  username: '',
  oldPassword: '',
  newPassword: '',
  confirmPassword: '',
})

const loading = ref(false)
const error = ref<string | null>(null)
const isTemporaryNotice = ref(false)

onMounted(() => {
  const queryUsername = typeof route.query.username === 'string' ? route.query.username : ''
  form.value.username = queryUsername || adminStore.currentUser?.username || ''
  isTemporaryNotice.value = route.query.temp === '1'
})

async function onSubmit() {
  error.value = null

  if (!form.value.username || !form.value.oldPassword || !form.value.newPassword || !form.value.confirmPassword) {
    error.value = 'Wypełnij wszystkie pola.'
    return
  }

  if (form.value.newPassword !== form.value.confirmPassword) {
    error.value = 'Nowe hasła nie są identyczne.'
    return
  }

  loading.value = true
  try {
    await axiosInstance.post('auth/changepassword', form.value)
    adminStore.logout()
    router.push('/login')
  } catch (e: unknown) {
    error.value = extractErrorMessage(e, 'Zmiana hasła nie powiodła się.')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="p-4 max-w-md mx-auto">
    <h2 class="text-2xl font-semibold mb-4">Zmiana hasła</h2>

    <Message v-if="isTemporaryNotice" severity="warn" class="mb-3">
      Używasz hasła tymczasowego. Ustaw nowe hasło, aby kontynuować.
    </Message>

    <div v-if="error" class="p-3 mb-3 border border-red-300 text-red-700 rounded">{{ error }}</div>

    <form @submit.prevent="onSubmit" class="space-y-4">
      <div class="flex flex-col gap-2">
        <label for="username" class="font-medium">Nazwa użytkownika</label>
        <InputText id="username" v-model="form.username" placeholder="Wpisz nazwę użytkownika" />
      </div>

      <div class="flex flex-col gap-2">
        <label for="oldPassword" class="font-medium">Stare hasło</label>
        <Password id="oldPassword" v-model="form.oldPassword" :feedback="false" toggleMask inputClass="w-full" />
      </div>

      <div class="flex flex-col gap-2">
        <label for="newPassword" class="font-medium">Nowe hasło</label>
        <Password id="newPassword" v-model="form.newPassword" :feedback="false" toggleMask inputClass="w-full" />
      </div>

      <div class="flex flex-col gap-2">
        <label for="confirmPassword" class="font-medium">Potwierdź nowe hasło</label>
        <Password id="confirmPassword" v-model="form.confirmPassword" :feedback="false" toggleMask inputClass="w-full" />
      </div>

      <Button type="submit" label="Zmień hasło" :loading="loading" class="w-full" />
    </form>
  </div>
</template>

<style scoped>
</style>
