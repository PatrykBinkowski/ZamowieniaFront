<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useQuery, useMutation, useQueryCache } from '@pinia/colada'
import { axiosInstance, extractErrorMessage, type Client } from '@/main.ts'
import ProgressSpinner from 'primevue/progressspinner'

const queryCache = useQueryCache()
const errorMessage = ref<string | null>(null)

const { data: clients, isLoading } = useQuery({
  key: ['clients'],
  query: async () => {
    const response = await axiosInstance.get('clients')
    return response.data as Client[]
  },
})

const createMutation = useMutation({
  mutation: (client: Client) => axiosInstance.post('clients', client),
  onSuccess: () => {
    errorMessage.value = null
    queryCache.invalidateQueries({ key: ['clients'] })
  },
  onError: (e) => {
    errorMessage.value = extractErrorMessage(e, 'Nie udało się utworzyć klienta.')
  },
})

const updateMutation = useMutation({
  mutation: (client: Client) => axiosInstance.put(`clients/${client.id}`, client),
  onSuccess: () => {
    errorMessage.value = null
    queryCache.invalidateQueries({ key: ['clients'] })
  },
  onError: (e) => {
    errorMessage.value = extractErrorMessage(e, 'Nie udało się zaktualizować klienta.')
  },
})

const deleteBatchMutation = useMutation({
  mutation: (ids: number[]) => axiosInstance.delete('clients/bulk-delete', { data: ids }),
  onSuccess: () => {
    errorMessage.value = null
    queryCache.invalidateQueries({ key: ['clients'] })
  },
  onError: (e) => {
    errorMessage.value = extractErrorMessage(e, 'Nie udało się usunąć zaznaczonych klientów.')
  },
})

const editingRows = ref<Client[] | undefined>(undefined)
const clonedClients = reactive<Record<number, Client>>({})

function onRowEditInit(event: any) {
  const data: Client = event.data
  if (data.id != null) {
    clonedClients[data.id] = { ...data }
  }
}

async function onRowEditSave(event: any) {
  const updated: Client = event.newData ?? event.data
  await updateMutation.mutateAsync(updated)
  if (updated.id != null) delete clonedClients[updated.id]
}

function onRowEditCancel(event: any) {
  const data: Client = event.data
  const index: number = event.index
  if (!clients.value) return
  if (data.id != null && clonedClients[data.id]) {
    clients.value[index] = clonedClients[data.id]
    delete clonedClients[data.id]
  }
}

// ---- Create Client (Dialog) ----
const createDialogVisible = ref(false)
const newClient = reactive<Client>({
  companyName: '',
  email: '',
  phone: '',
  street: '',
  buildingNumber: '',
  zipCode: '',
  city: '',
  nip: '',
  isActive: true,
})

function resetNewClient() {
  newClient.companyName = ''
  newClient.email = ''
  newClient.phone = ''
  newClient.street = ''
  newClient.buildingNumber = ''
  newClient.zipCode = ''
  newClient.city = ''
  newClient.nip = ''
  newClient.isActive = true
}

function openCreateDialog() {
  resetNewClient()
  createDialogVisible.value = true
}

async function onCreateClient() {
  await createMutation.mutateAsync({ ...newClient })
  createDialogVisible.value = false
  resetNewClient()
}

// ---- Delete (single and multi) ----
const selectedClients = ref<Client[]>([])
const deleteSelectedDialogVisible = ref(false)

function openDeleteSelectedDialog() {
  deleteSelectedDialogVisible.value = true
}

function onCancelDeleteSelected() {
  deleteSelectedDialogVisible.value = false
}

async function onConfirmDeleteSelected() {
  if (!clients.value || selectedClients.value.length === 0) {
    deleteSelectedDialogVisible.value = false
    return
  }
  const idsToDelete = selectedClients.value
    .map((c) => c.id)
    .filter((id): id is number => id != null)
  if (idsToDelete.length > 0) {
    await deleteBatchMutation.mutateAsync(idsToDelete)
  }
  selectedClients.value = []
  deleteSelectedDialogVisible.value = false
}
</script>

<template>
  <div class="ClientsView">
    <div class="mb-3 flex flex-wrap gap-2">
      <Button label="Dodaj klienta" icon="pi pi-plus" @click="openCreateDialog" />
      <Button
        label="Usuń zaznaczone"
        icon="pi pi-trash"
        severity="danger"
        outlined
        @click="openDeleteSelectedDialog"
        :disabled="!selectedClients || selectedClients.length === 0"
      />
    </div>

    <Message v-if="errorMessage" severity="error" class="mb-3">{{ errorMessage }}</Message>

    <Dialog v-model:visible="createDialogVisible" modal header="Nowy klient" :style="{ width: '42rem' }">
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block mb-1">Nazwa firmy</label>
          <InputText v-model="newClient.companyName" class="w-full" />
        </div>
        <div>
          <label class="block mb-1">Nip</label>
          <InputText v-model="newClient.nip" class="w-full" />
        </div>
        <div>
          <label class="block mb-1">E-mail</label>
          <InputText v-model="newClient.email" class="w-full" />
        </div>
        <div>
          <label class="block mb-1">Telefon</label>
          <InputText v-model="newClient.phone" class="w-full" />
        </div>
        <div>
          <label class="block mb-1">Ulica</label>
          <InputText v-model="newClient.street" class="w-full" />
        </div>
        <div>
          <label class="block mb-1">Nr budynku</label>
          <InputText v-model="newClient.buildingNumber" class="w-full" />
        </div>
        <div>
          <label class="block mb-1">Kod pocztowy</label>
          <InputText v-model="newClient.zipCode" class="w-full" />
        </div>
        <div>
          <label class="block mb-1">Miasto</label>
          <InputText v-model="newClient.city" class="w-full" />
        </div>
      </div>
      <template #footer>
        <Button label="Anuluj" severity="secondary" outlined @click="createDialogVisible = false" />
        <Button label="Zapisz" @click="onCreateClient" :disabled="!newClient.companyName" />
      </template>
    </Dialog>

    <Dialog v-model:visible="deleteSelectedDialogVisible" modal header="Potwierdzenie usunięcia" :style="{ width: '28rem' }">
      <div>
        <p v-if="selectedClients && selectedClients.length > 0">
          Czy na pewno chcesz usunąć zaznaczonych klientów? Liczba: {{ selectedClients.length }}
        </p>
        <p v-else>Brak zaznaczonych klientów.</p>
      </div>
      <template #footer>
        <Button label="Anuluj" severity="secondary" outlined @click="onCancelDeleteSelected" />
        <Button
          label="Usuń"
          severity="danger"
          @click="onConfirmDeleteSelected"
          :disabled="!selectedClients || selectedClients.length === 0"
        />
      </template>
    </Dialog>

    <div v-if="isLoading" class="flex justify-center p-8">
      <ProgressSpinner />
    </div>
    <DataTable
      v-else
      :value="clients || []"
      dataKey="id"
      editMode="row"
      size="small"
      v-model:editingRows="editingRows"
      v-model:selection="selectedClients"
      selectionMode="multiple"
      @row-edit-init="onRowEditInit"
      @row-edit-save="onRowEditSave"
      @row-edit-cancel="onRowEditCancel"
      class="p-datatable-striped p-datatable-gridlines"
    >
      <Column selectionMode="multiple" headerStyle="width:2.5rem" :exportable="false"></Column>

      <Column field="companyName" header="Nazwa firmy" :sortable="true" :editable="true">
        <template #body="slotProps">
          <RouterLink :to="{ name: 'client-details', params: { id: slotProps.data.id } }" class="text-primary-600 hover:underline">
            {{ slotProps.data.companyName }}
          </RouterLink>
        </template>
        <template #editor="{ data, field }">
          <InputText v-model="data[field]" class="w-full" />
        </template>
      </Column>

      <Column field="email" header="E-mail" :sortable="true" :editable="true">
        <template #editor="{ data, field }">
          <InputText v-model="data[field]" class="w-full" />
        </template>
      </Column>

      <Column field="phone" header="Telefon" :sortable="true" :editable="true">
        <template #editor="{ data, field }">
          <InputText v-model="data[field]" class="w-full" />
        </template>
      </Column>

      <Column field="nip" header="NIP" :sortable="true" :editable="true">
        <template #editor="{ data, field }">
          <InputText v-model="data[field]" class="w-full" />
        </template>
      </Column>

      <Column field="street" header="Ulica" :sortable="true" :editable="true">
        <template #editor="{ data, field }">
          <InputText v-model="data[field]" class="w-full" />
        </template>
      </Column>

      <Column field="buildingNumber" header="Nr bud." :sortable="true" :editable="true">
        <template #editor="{ data, field }">
          <InputText v-model="data[field]" class="w-full" />
        </template>
      </Column>

      <Column field="zipCode" header="Kod" :sortable="true" :editable="true">
        <template #editor="{ data, field }">
          <InputText v-model="data[field]" class="w-full" />
        </template>
      </Column>

      <Column field="city" header="Miasto" :sortable="true" :editable="true">
        <template #editor="{ data, field }">
          <InputText v-model="data[field]" class="w-full" />
        </template>
      </Column>

      <Column :rowEditor="true" headerStyle="width:6rem" bodyStyle="text-align:center" />
    </DataTable>
  </div>
</template>

<style>
</style>
