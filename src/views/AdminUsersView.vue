<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { axiosInstance, extractErrorMessage, Role, type SignupRequest, type User } from '@/main'
import { useAdminStore } from '@/stores/adminStore'
import AdminResetPasswordModal from '@/components/AdminResetPasswordModal.vue'

const adminStore = useAdminStore()
const router = useRouter()

const users = ref<User[]>([])
const loading = ref(false)
const error = ref<string | null>(null)
const success = ref<string | null>(null)
const search = ref('')

const showResetPassword = ref(false)
const selectedUserId = ref<number | null>(null)

const createDialogVisible = ref(false)
const newUser = reactive<SignupRequest>({
  username: '',
  password: '',
  role: Role.ROLE_TRADER,
})

const editDialogVisible = ref(false)
const editingUser = ref<User | null>(null)

const roleOptions = [
  { label: 'Handlowiec (TRADER)', value: Role.ROLE_TRADER },
  { label: 'Księgowy (ACCOUNTANT)', value: Role.ROLE_ACCOUNTANT },
  { label: 'Magazynier (WAREHOUSEMAN)', value: Role.ROLE_WAREHOUSEMAN },
  { label: 'Administrator (ADMIN)', value: Role.ROLE_ADMIN },
]

const filteredUsers = computed(() => {
  const q = search.value.trim().toLowerCase()
  if (!q) return users.value
  return users.value.filter(
    (u) =>
      u.username.toLowerCase().includes(q) ||
      String(u.role).toLowerCase().includes(q),
  )
})

async function loadUsers() {
  loading.value = true
  error.value = null
  try {
    const resp = await axiosInstance.get<User[]>('users')
    users.value = resp.data
    adminStore.setAdminFlag(true)
  } catch (e: unknown) {
    const status = (e as { response?: { status?: number } })?.response?.status
    if (status === 401) {
      router.push('/login')
      return
    }
    if (status === 403) {
      error.value = 'Brak uprawnień administratora.'
      return
    }
    error.value = extractErrorMessage(e, 'Nie udało się załadować użytkowników.')
  } finally {
    loading.value = false
  }
}

function handleResetPassword(userId?: number) {
  if (userId == null) return
  selectedUserId.value = userId
  showResetPassword.value = true
}

async function confirmResetPassword(password: string) {
  if (selectedUserId.value == null) return
  error.value = null
  success.value = null
  try {
    const resp = await axiosInstance.post<{ message?: string }>(
      `auth/resetpassword/${selectedUserId.value}`,
      password,
      { headers: { 'Content-Type': 'text/plain' } },
    )
    success.value = resp.data?.message || 'Hasło zostało zresetowane.'
    await loadUsers()
  } catch (e: unknown) {
    error.value = extractErrorMessage(e, 'Nie udało się zresetować hasła.')
  } finally {
    showResetPassword.value = false
    selectedUserId.value = null
  }
}

function openCreateDialog() {
  newUser.username = ''
  newUser.password = ''
  newUser.role = Role.ROLE_TRADER
  createDialogVisible.value = true
}

async function onCreateUser() {
  error.value = null
  success.value = null
  try {
    await axiosInstance.post<User>('users', { ...newUser })
    createDialogVisible.value = false
    success.value = 'Użytkownik został utworzony.'
    await loadUsers()
  } catch (e: unknown) {
    error.value = extractErrorMessage(e, 'Nie udało się utworzyć użytkownika.')
  }
}

function openEditDialog(user: User) {
  editingUser.value = { ...user }
  editDialogVisible.value = true
}

async function onUpdateUser() {
  if (!editingUser.value || editingUser.value.id == null) return
  error.value = null
  success.value = null
  try {
    await axiosInstance.put<User>(`users/${editingUser.value.id}`, editingUser.value)
    editDialogVisible.value = false
    success.value = 'Dane użytkownika zostały zaktualizowane.'
    await loadUsers()
  } catch (e: unknown) {
    error.value = extractErrorMessage(e, 'Nie udało się zaktualizować użytkownika.')
  }
}

async function deleteUser(userId?: number) {
  if (userId == null) return
  if (!confirm('Czy na pewno chcesz usunąć tego użytkownika?')) return
  error.value = null
  success.value = null
  try {
    const resp = await axiosInstance.delete<{ message?: string }>(`users/${userId}`)
    success.value = resp.data?.message || 'Użytkownik został usunięty.'
    await loadUsers()
  } catch (e: unknown) {
    error.value = extractErrorMessage(e, 'Nie udało się usunąć użytkownika.')
  }
}

onMounted(async () => {
  await adminStore.loadCurrentUser()
  if (!adminStore.isLoggedIn) {
    router.push('/login')
    return
  }
  if (!adminStore.canManageUsers) {
    router.push('/')
    return
  }
  await loadUsers()
})
</script>

<template>
  <div class="p-4">
    <div class="flex justify-between items-center mb-4">
      <h2 class="text-2xl font-semibold">Użytkownicy</h2>
      <Button label="Dodaj użytkownika" icon="pi pi-user-plus" @click="openCreateDialog" />
    </div>

    <div v-if="error" class="p-3 mb-3 border border-red-300 text-red-700 rounded">{{ error }}</div>
    <div v-if="success" class="p-3 mb-3 border border-green-300 text-green-700 rounded">{{ success }}</div>

    <div class="mb-4 flex gap-2">
      <InputText v-model="search" placeholder="Szukaj po nazwie lub roli..." class="w-72" />
      <Button label="Odśwież" icon="pi pi-refresh" outlined @click="loadUsers" :loading="loading" />
    </div>

    <div v-if="loading">Ładowanie użytkowników...</div>

    <div v-else-if="filteredUsers.length === 0">Brak użytkowników.</div>

    <div v-else class="grid gap-2">
      <div
        v-for="user in filteredUsers"
        :key="user.id ?? user.username"
        class="p-3 border rounded flex justify-between items-center gap-3"
      >
        <div>
          <div class="font-medium">{{ user.username }}</div>
          <div class="text-sm opacity-75">
            {{ user.role }}
            <Tag v-if="user.temporaryPassword" value="Hasło tymczasowe" severity="warn" class="ml-2" />
          </div>
        </div>

        <div class="flex gap-2">
          <Button label="Edytuj" icon="pi pi-pencil" outlined @click="openEditDialog(user)" />
          <Button label="Resetuj hasło" icon="pi pi-key" severity="secondary" outlined @click="handleResetPassword(user.id)" />
          <Button
            label="Usuń"
            icon="pi pi-trash"
            severity="danger"
            :disabled="user.username === adminStore.currentUser?.username"
            @click="deleteUser(user.id)"
          />
        </div>
      </div>
    </div>

    <AdminResetPasswordModal
      :visible="showResetPassword"
      @close="showResetPassword = false"
      @confirm="confirmResetPassword"
    />

    <Dialog v-model:visible="createDialogVisible" modal header="Nowy użytkownik" :style="{ width: '28rem' }">
      <div class="flex flex-col gap-3">
        <div>
          <label class="block mb-1">Nazwa użytkownika</label>
          <InputText v-model="newUser.username" class="w-full" />
        </div>
        <div>
          <label class="block mb-1">Hasło początkowe</label>
          <Password v-model="newUser.password" :feedback="false" toggleMask class="w-full" inputClass="w-full" />
        </div>
        <div>
          <label class="block mb-1">Rola</label>
          <Select
            v-model="newUser.role"
            :options="roleOptions"
            optionLabel="label"
            optionValue="value"
            class="w-full"
          />
        </div>
      </div>
      <template #footer>
        <Button label="Anuluj" severity="secondary" outlined @click="createDialogVisible = false" />
        <Button
          label="Zapisz"
          :disabled="!newUser.username || !newUser.password"
          @click="onCreateUser"
        />
      </template>
    </Dialog>

    <Dialog v-model:visible="editDialogVisible" modal header="Edytuj użytkownika" :style="{ width: '28rem' }">
      <div v-if="editingUser" class="flex flex-col gap-3">
        <div>
          <label class="block mb-1">Nazwa użytkownika</label>
          <InputText v-model="editingUser.username" class="w-full" />
        </div>
        <div>
          <label class="block mb-1">Rola</label>
          <Select
            v-model="editingUser.role"
            :options="roleOptions"
            optionLabel="label"
            optionValue="value"
            class="w-full"
          />
        </div>
        <div class="flex items-center gap-2">
          <Checkbox v-model="editingUser.temporaryPassword" inputId="edit-user-temp" binary />
          <label for="edit-user-temp">Hasło tymczasowe</label>
        </div>
      </div>
      <template #footer>
        <Button label="Anuluj" severity="secondary" outlined @click="editDialogVisible = false" />
        <Button
          label="Zapisz"
          :disabled="!editingUser?.username"
          @click="onUpdateUser"
        />
      </template>
    </Dialog>
  </div>
</template>
