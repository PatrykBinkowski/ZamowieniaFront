<script setup lang="ts">
import { onMounted, ref, reactive, computed } from 'vue'
import { useProductStore } from '@/stores/productStore.ts'
import { storeToRefs } from 'pinia'
import { axiosInstance, type Product } from '@/main.ts'

const productStore = useProductStore()
const { products } = storeToRefs(productStore)

// track which rows are in edit mode
const editingRows = ref<Product[] | undefined>(undefined)

// keep a clone of original data to restore on cancel
const clonedProducts = reactive<Record<number, Product>>({})

onMounted(async () => {
  const response = await axiosInstance.get('products')
  // Backend returns an object (map-like) of category -> Product[]
  const obj = response.data as Record<string, Product[]>
  products.value = new Map(Object.entries(obj))
})

function onRowEditInit(event: any) {
  const data: Product = event.data
  // clone original row by id
  if (data.id != null) {
    clonedProducts[data.id] = { ...data }
  }
}

function onRowEditCancelFor(categoryKey: string, event: any) {
  const data: Product = event.data
  const index: number = event.index
  if (!products.value) return
  const list = products.value.get(categoryKey)
  if (!list) return
  // restore original row state on cancel within this category list
  if (data.id != null && clonedProducts[data.id] && list) {
    list[index] = clonedProducts[data.id]
    delete clonedProducts[data.id]
  }
}

async function onRowEditSaveFor(categoryKey: string, event: any) {
  const updated: Product = event.newData ?? event.data
  if (products.value && typeof event.index === 'number') {
    const list = products.value.get(categoryKey)
    if (list) {
      list[event.index] = updated
    }
  }
  await saveProductPlaceholder(updated)
  delete clonedProducts[updated.id]
}

async function saveProductPlaceholder(product: Product) {
  // This is a placeholder that would send an update to the backend.
  // Replace with real API call, for example:
  // await axiosInstance.put(`products/${product.id}`, product)
  console.log('[ProductsView] Saving product (placeholder):', product)
}

// -------- Create Product (Dialog) --------
const createDialogVisible = ref(false)

// Model for a new product (without id)
const newProduct = reactive<{
  name: string
  price: number
  description: string
  unit: string
  category: string
  inventoryQuantity: number
}>({
  name: '',
  price: 0,
  description: '',
  unit: '',
  category: '',
  inventoryQuantity: 0,
})

function resetNewProduct() {
  newProduct.name = ''
  newProduct.price = 0
  newProduct.description = ''
  newProduct.unit = ''
  newProduct.category = ''
  newProduct.inventoryQuantity = 0
}

function openCreateDialog() {
  resetNewProduct()
  createDialogVisible.value = true
}

async function createProductPlaceholder(product: Product) {
  // This is a placeholder that would send a create request to the backend.
  // Replace with real API call, for example:
  // await axiosInstance.post('products', product)
  console.log('[ProductsView] Creating product (placeholder):', product)
}

async function onCreateProduct() {
  // Create a temporary negative id for the newly added product
  const tempId = -Date.now()
  const toCreate: Product = {
    id: tempId,
    name: newProduct.name,
    price: newProduct.price,
    description: newProduct.description,
    unit: newProduct.unit,
    category: newProduct.category,
    inventoryQuantity: newProduct.inventoryQuantity,
  }

  await createProductPlaceholder(toCreate)

  // Optimistically add to local Map under its category
  if (!products.value) {
    products.value = new Map<string, Product[]>()
  }
  const current = products.value.get(toCreate.category) || []
  current.push(toCreate)
  products.value.set(toCreate.category, current)

  createDialogVisible.value = false
  resetNewProduct()
}
async function deleteProductPlaceholder(product: Product) {
  // This is a placeholder that would send a delete request to the backend.
  // Replace with real API call, for example:
  // await axiosInstance.delete(`products/${product.id}`)
  console.log('[ProductsView] Deleting product (placeholder):', product)
}

function onDeleteProductFor(categoryKey: string, product: Product, index?: number) {
  if (!products.value) return
  const list = products.value.get(categoryKey)
  if (!list) return
  // Optimistically remove from category list
  if (typeof index === 'number') {
    list.splice(index, 1)
  } else {
    const idx = list.findIndex((p) => p.id === product.id)
    if (idx !== -1) list.splice(idx, 1)
  }
  if (list.length === 0) {
    products.value.delete(categoryKey)
  } else {
    products.value.set(categoryKey, list)
  }
  // Placeholder call
  void deleteProductPlaceholder(product)
}

// -------- Multi-select Delete --------
const selectedProducts = ref<Product[]>([])
const deleteSelectedDialogVisible = ref(false)

async function deleteProductsPlaceholder(list: Product[]) {
  // Placeholder for batch delete request to the backend.
  // Example real call:
  // await axiosInstance.post('products/delete-batch', list.map(p => p.id))
  console.log(list.map((p) => p.id))
  console.log('[ProductsView] Deleting selected products (placeholder):', list);
  await axiosInstance.post('products/delete-batch', list.map(p => p.id))
}

function openDeleteSelectedDialog() {
  deleteSelectedDialogVisible.value = true
}

function onCancelDeleteSelected() {
  deleteSelectedDialogVisible.value = false
}

async function onConfirmDeleteSelected() {
  if (!products.value || selectedProducts.value.length === 0) {
    deleteSelectedDialogVisible.value = false
    return
  }
  const idsToDelete = new Set(selectedProducts.value.map((p) => p.id))
  // Filter each category list and drop empty categories
  for (const [key, list] of products.value.entries()) {
    const next = list.filter((p) => !idsToDelete.has(p.id))
    if (next.length > 0) {
      products.value.set(key, next)
    } else {
      products.value.delete(key)
    }
  }
  // Placeholder backend call
  await deleteProductsPlaceholder(selectedProducts.value)
  // Clear selection and close dialog
  selectedProducts.value = []
  deleteSelectedDialogVisible.value = false
}
// Computed entries for rendering tables per category
const categoryEntries = computed<[string, Product[]][]>(() => {
  if (!products.value) return []
  return Array.from(products.value.entries()).filter(([, list]) => list && list.length > 0)
})
</script>

<template>
  <div class="ClientsView">
    <div class="mb-3 flex gap-2">
      <Button label="Dodaj produkt" icon="pi pi-plus" @click="openCreateDialog" />
      <Button
        label="Usuń zaznaczone"
        icon="pi pi-trash"
        severity="danger"
        outlined
        @click="openDeleteSelectedDialog"
        :disabled="!selectedProducts || selectedProducts.length === 0"
      />
    </div>

    <Dialog
      v-model:visible="createDialogVisible"
      modal
      header="Nowy produkt"
      :style="{ width: '32rem' }"
    >
      <div class="flex flex-col gap-3">
        <div>
          <label class="block mb-1">Nazwa</label>
          <InputText v-model="newProduct.name" class="w-full" />
        </div>
        <div>
          <label class="block mb-1">Cena</label>
          <InputNumber
            v-model="newProduct.price"
            mode="decimal"
            :minFractionDigits="2"
            :maxFractionDigits="2"
            inputClass="w-full"
            class="w-full"
          />
        </div>
        <div>
          <label class="block mb-1">Opis</label>
          <InputText v-model="newProduct.description" class="w-full" />
        </div>
        <div>
          <label class="block mb-1">Jednostka</label>
          <InputText v-model="newProduct.unit" class="w-full" />
        </div>
        <div>
          <label class="block mb-1">Kategoria</label>
          <InputText v-model="newProduct.category" class="w-full" />
        </div>
        <div>
          <label class="block mb-1">Ilość na stanie</label>
          <InputNumber
            v-model="newProduct.inventoryQuantity"
            mode="decimal"
            :minFractionDigits="2"
            :maxFractionDigits="2"
            class="w-full"
          />
        </div>
      </div>
      <template #footer>
        <Button label="Anuluj" severity="secondary" outlined @click="createDialogVisible = false" />
        <Button
          label="Zapisz"
          @click="onCreateProduct"
          :disabled="!newProduct.name || newProduct.price <= 0"
        />
      </template>
    </Dialog>

    <Dialog
      v-model:visible="deleteSelectedDialogVisible"
      modal
      header="Potwierdzenie usunięcia"
      :style="{ width: '28rem' }"
    >
      <div>
        <p v-if="selectedProducts && selectedProducts.length > 0">
          Czy na pewno chcesz usunąć zaznaczone pozycje? Liczba pozycji:
          {{ selectedProducts.length }}
        </p>
        <p v-else>Brak zaznaczonych pozycji.</p>
      </div>
      <template #footer>
        <Button label="Anuluj" severity="secondary" outlined @click="onCancelDeleteSelected" />
        <Button
          label="Usuń"
          severity="danger"
          @click="onConfirmDeleteSelected"
          :disabled="!selectedProducts || selectedProducts.length === 0"
        />
      </template>
    </Dialog>

    <div v-for="([categoryKey, items], idx) in categoryEntries" :key="categoryKey" class="mb-6">
      <h3 class="text-lg font-semibold mb-2">{{ categoryKey }}</h3>
      <DataTable
        :value="items"
        dataKey="id"
        editMode="row"
        v-model:editingRows="editingRows"
        v-model:selection="selectedProducts"
        selectionMode="multiple"
        @row-edit-init="onRowEditInit"
        @row-edit-save="(e) => onRowEditSaveFor(categoryKey, e)"
        @row-edit-cancel="(e) => onRowEditCancelFor(categoryKey, e)"
        class="p-datatable-striped p-datatable-gridlines"
      >
        <Column selectionMode="multiple" headerStyle="width:3rem" :exportable="false"></Column>

        <Column
          field="name"
          header="Nazwa"
          :sortable="true"
          :editable="true"
          headerStyle="width:16rem"
          bodyStyle="width:16rem"
        >
          <template #editor="{ data, field }">
            <InputText v-model="data[field]" class="w-full" />
          </template>
        </Column>

        <Column
          field="purchasePrice"
          header="Cena"
          :sortable="true"
          :editable="true"
          headerStyle="width:10rem"
          bodyStyle="width:10rem"
        >
          <template #editor="{ data, field }">
            <InputNumber
              v-model="data[field]"
              mode="decimal"
              :minFractionDigits="2"
              :maxFractionDigits="2"
              inputClass="w-full"
              class="w-full"
            />
          </template>
        </Column>

        <Column
          field="margin"
          header="Marża (%)"
          :sortable="true"
          :editable="true"
          headerStyle="width:10rem"
          bodyStyle="width:10rem"
        >
          <template #editor="{ data, field }">
            <InputNumber
              v-model="data[field]"
              mode="decimal"
              :minFractionDigits="2"
              :maxFractionDigits="2"
              inputClass="w-full"
              class="w-full"
            />
          </template>
        </Column>

        <Column
          field="description"
          header="Opis"
          :sortable="true"
          :editable="true"
          headerStyle="width:28rem"
          bodyStyle="width:28rem"
        >
          <template #editor="{ data, field }">
            <InputText v-model="data[field]" class="w-full" />
          </template>
        </Column>

        <Column
          field="unit"
          header="Jednostka"
          :sortable="true"
          :editable="true"
          headerStyle="width:10rem"
          bodyStyle="width:10rem"
        >
          <template #editor="{ data, field }">
            <InputText v-model="data[field]" class="w-full" />
          </template>
        </Column>

        <Column
          field="inventoryQuantity"
          header="Ilość na stanie"
          :sortable="true"
          :editable="true"
          headerStyle="width:10rem"
          bodyStyle="width:10rem"
        >
          <template #editor="{ data, field }">
            <InputNumber
              v-model="data[field]"
              mode="decimal"
              :minFractionDigits="2"
              :maxFractionDigits="2"
              class="w-full"
            />
          </template>
        </Column>

        <Column :rowEditor="true" headerStyle="width:8rem" bodyStyle="text-align:center" />
      </DataTable>
    </div>
  </div>
</template>

<style></style>
