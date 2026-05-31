<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { axiosInstance, type Client } from '@/main.ts'
import { useClientStore } from '@/stores/clientStore.ts'

const clientStore = useClientStore()
const { clients } = storeToRefs(clientStore)

const editingRows = ref<Client[] | undefined>(undefined)
const clonedClients = reactive<Record<number, Client>>({})

onMounted(async () => {
  try {
    const response = await axiosInstance.get('clients')
    clients.value = response.data as Client[]
    console.log(clients.value)
  } catch (e) {
    console.log('[ClientsView] Failed to fetch clients (placeholder fallback). Error:', e)
    clients.value = []
  }
})

function onRowEditInit(event: any) {
  const data: Client = event.data
  if (data.id != null) {
    clonedClients[data.id] = { ...data }
  }
}

async function onRowEditSave(event: any) {
  const updated: Client = event.newData ?? event.data
  if (clients.value && typeof event.index === 'number') {
    clients.value[event.index] = updated
  }
  await saveClientPlaceholder(updated)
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

async function saveClientPlaceholder(client: Client) {
  // Placeholder for update call, e.g.: await axiosInstance.put(`clients/${client.id}`, client)
  console.log('[ClientsView] Saving client (placeholder):', client)
}

// ---- Create Client (Dialog) ----
const createDialogVisible = ref(false)
const newClient = reactive<{ companyName: string; email: string; phone: string; street: string; buildingNumber: string; zipCode: string; city: string; nip: string }>({
  companyName: '',
  email: '',
  phone: '',
  street: '',
  buildingNumber: '',
  zipCode: '',
  city: '',
  nip: ''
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
}

function openCreateDialog() {
  resetNewClient()
  createDialogVisible.value = true
}

async function createClientPlaceholder(client: Client) {
  // Placeholder for create call, e.g.: await axiosInstance.post('clients', client)
  console.log('[ClientsView] Creating client (placeholder):', client)
}

async function onCreateClient() {
  const tempId = -Date.now()
  const toCreate: Client = {
    id: tempId,
    companyName: newClient.companyName,
    email: newClient.email,
    phone: newClient.phone,
    street: newClient.street,
    buildingNumber: newClient.buildingNumber,
    zipCode: newClient.zipCode,
    city: newClient.city,
    nip: newClient.nip
  }
  await createClientPlaceholder(toCreate)
  if (!clients.value) clients.value = []
  clients.value.push(toCreate)
  createDialogVisible.value = false
  resetNewClient()
}

// ---- Delete (single and multi) ----
const selectedClients = ref<Client[]>([])
const deleteSelectedDialogVisible = ref(false)

async function deleteClientPlaceholder(client: Client) {
  // Placeholder for delete call, e.g.: await axiosInstance.delete(`clients/${client.id}`)
  console.log('[ClientsView] Deleting client (placeholder):', client)
}

function onDeleteClient(client: Client, index?: number) {
  if (!clients.value) return
  if (typeof index === 'number') {
    clients.value.splice(index, 1)
  } else {
    const idx = clients.value.findIndex(c => c.id === client.id)
    if (idx !== -1) clients.value.splice(idx, 1)
  }
  void deleteClientPlaceholder(client)
}

async function deleteClientsPlaceholder(list: Client[]) {
  // Placeholder for batch delete call, e.g.: await axiosInstance.post('clients/delete-batch', list.map(c => c.id))
  console.log('[ClientsView] Deleting selected clients (placeholder):', list)
}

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
  const idsToDelete = new Set(selectedClients.value.map(c => c.id))
  clients.value = clients.value.filter(c => !idsToDelete.has(c.id))
  await deleteClientsPlaceholder(selectedClients.value)
  selectedClients.value = []
  deleteSelectedDialogVisible.value = false
}
</script>

<template>
  <div class="ClientsView">
    <div class="mb-3 flex gap-2">
      <Button label="Dodaj klienta" icon="pi pi-plus" @click="openCreateDialog" />
      <Button label="Usuń zaznaczone" icon="pi pi-trash" severity="danger" outlined @click="openDeleteSelectedDialog" :disabled="!selectedClients || selectedClients.length === 0" />
    </div>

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
        <Button label="Usuń" severity="danger" @click="onConfirmDeleteSelected" :disabled="!selectedClients || selectedClients.length === 0" />
      </template>
    </Dialog>

    <!-- Single table (no category split) -->
    <DataTable
      :value="clients || []"
      dataKey="id"
      editMode="row"
      v-model:editingRows="editingRows"
      v-model:selection="selectedClients"
      selectionMode="multiple"
      @row-edit-init="onRowEditInit"
      @row-edit-save="onRowEditSave"
      @row-edit-cancel="onRowEditCancel"
      class="p-datatable-striped p-datatable-gridlines"
    >
      <Column selectionMode="multiple" headerStyle="width:3rem" :exportable="false"></Column>

      <Column field="companyName" header="Nazwa firmy" :sortable="true" :editable="true" headerStyle="width:18rem" bodyStyle="width:18rem" frozen>
        <template #body="slotProps">
          <RouterLink :to="{ name: 'client-details', params: { id: slotProps.data.id } }" class="text-primary-600 hover:underline">
            {{ slotProps.data.companyName }}
          </RouterLink>
        </template>
        <template #editor="{ data, field }">
          <InputText v-model="data[field]" class="w-full" />
        </template>
      </Column>

      <Column field="email" header="E-mail" :sortable="true" :editable="true" headerStyle="width:18rem" bodyStyle="width:18rem">
        <template #editor="{ data, field }">
          <InputText v-model="data[field]" class="w-full" />
        </template>
      </Column>

      <Column field="phone" header="Telefon" :sortable="true" :editable="true" headerStyle="width:12rem" bodyStyle="width:12rem">
        <template #editor="{ data, field }">
          <InputText v-model="data[field]" class="w-full" />
        </template>
      </Column>

      <Column field="nip" header="NIP" :sortable="true" :editable="true" headerStyle="width:12rem" bodyStyle="width:12rem">
        <template #editor="{ data, field }">
          <InputText v-model="data[field]" class="w-full" />
        </template>
      </Column>

      <Column field="street" header="Ulica" :sortable="true" :editable="true" headerStyle="width:14rem" bodyStyle="width:14rem">
        <template #editor="{ data, field }">
          <InputText v-model="data[field]" class="w-full" />
        </template>
      </Column>

      <Column field="buildingNumber" header="Nr budynku" :sortable="true" :editable="true" headerStyle="width:10rem" bodyStyle="width:10rem">
        <template #editor="{ data, field }">
          <InputText v-model="data[field]" class="w-full" />
        </template>
      </Column>

      <Column field="zipCode" header="Kod" :sortable="true" :editable="true" headerStyle="width:10rem" bodyStyle="width:10rem">
        <template #editor="{ data, field }">
          <InputText v-model="data[field]" class="w-full" />
        </template>
      </Column>

      <Column field="city" header="Miasto" :sortable="true" :editable="true" headerStyle="width:12rem" bodyStyle="width:12rem">
        <template #editor="{ data, field }">
          <InputText v-model="data[field]" class="w-full" />
        </template>
      </Column>

      <Column :rowEditor="true" headerStyle="width:8rem" bodyStyle="text-align:center" />
    </DataTable>
  </div>
</template>

<style>
</style>
