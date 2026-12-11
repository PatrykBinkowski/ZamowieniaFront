<script setup lang="ts">
import { ref, reactive, computed } from 'vue'
import { useQuery, useMutation, useQueryCache } from '@pinia/colada'
import { axiosInstance, extractErrorMessage, formatLocalDate, type Product } from '@/main.ts'
import ProgressSpinner from 'primevue/progressspinner'

const queryCache = useQueryCache()
const errorMessage = ref<string | null>(null)

const { data: productsData, isLoading } = useQuery({
  key: ['products'],
  query: async () => {
    const response = await axiosInstance.get('products')
    const obj = response.data as Record<string, Product[]>
    return new Map(Object.entries(obj))
  },
})

function serializeProduct(product: Product): Product {
  return {
    ...product,
    purchaseDate: product.purchaseDate ? formatLocalDate(product.purchaseDate) : null,
  }
}

const createMutation = useMutation({
  mutation: (product: Product) => axiosInstance.post('products', serializeProduct(product)),
  onSuccess: () => {
    errorMessage.value = null
    queryCache.invalidateQueries({ key: ['products'] })
  },
  onError: (e) => {
    errorMessage.value = extractErrorMessage(e, 'Nie udało się utworzyć produktu.')
  },
})

const updateMutation = useMutation({
  mutation: (product: Product) =>
    axiosInstance.put(`products/${product.id}`, serializeProduct(product)),
  onSuccess: () => {
    errorMessage.value = null
    queryCache.invalidateQueries({ key: ['products'] })
  },
  onError: (e) => {
    errorMessage.value = extractErrorMessage(e, 'Nie udało się zaktualizować produktu.')
  },
})

const deleteBatchMutation = useMutation({
  mutation: (ids: number[]) => axiosInstance.delete('products/bulk-delete', { data: ids }),
  onSuccess: () => {
    errorMessage.value = null
    queryCache.invalidateQueries({ key: ['products'] })
  },
  onError: (e) => {
    errorMessage.value = extractErrorMessage(e, 'Nie udało się usunąć zaznaczonych produktów.')
  },
})

const editingRows = ref<Product[] | undefined>(undefined)
const clonedProducts = reactive<Record<number, Product>>({})

function onRowEditInit(event: any) {
  const data: Product = event.data
  if (data.id != null) {
    clonedProducts[data.id] = { ...data }
  }
}

function onRowEditCancelFor(categoryKey: string, event: any) {
  const data: Product = event.data
  const index: number = event.index
  if (!productsData.value) return
  const list = productsData.value.get(categoryKey)
  if (!list) return
  if (data.id != null && clonedProducts[data.id] && list) {
    list[index] = clonedProducts[data.id]
    delete clonedProducts[data.id]
  }
}

async function onRowEditSaveFor(_categoryKey: string, event: any) {
  const updated: Product = event.newData ?? event.data
  await updateMutation.mutateAsync(updated)
  if (updated.id != null) delete clonedProducts[updated.id]
}

// -------- Create Product (Dialog) --------
const createDialogVisible = ref(false)
const newProductPurchaseDate = ref<Date | null>(new Date())

const newProduct = reactive<Product>({
  name: '',
  description: '',
  inventoryQuantity: 0,
  purchasePrice: 0,
  margin: 0,
  unit: '',
  category: '',
  purchaseDate: formatLocalDate(new Date()),
  isActive: true,
})

function resetNewProduct() {
  newProduct.name = ''
  newProduct.description = ''
  newProduct.inventoryQuantity = 0
  newProduct.purchasePrice = 0
  newProduct.margin = 0
  newProduct.unit = ''
  newProduct.category = ''
  newProductPurchaseDate.value = new Date()
  newProduct.purchaseDate = formatLocalDate(newProductPurchaseDate.value)
  newProduct.isActive = true
}

function openCreateDialog() {
  resetNewProduct()
  createDialogVisible.value = true
}

async function onCreateProduct() {
  const toCreate: Product = {
    ...newProduct,
    purchaseDate: newProductPurchaseDate.value
      ? formatLocalDate(newProductPurchaseDate.value)
      : null,
  }
  await createMutation.mutateAsync(toCreate)

  createDialogVisible.value = false
  resetNewProduct()
}

// -------- Multi-select Delete --------
const selectedProducts = ref<Product[]>([])
const deleteSelectedDialogVisible = ref(false)

function openDeleteSelectedDialog() {
  deleteSelectedDialogVisible.value = true
}

function onCancelDeleteSelected() {
  deleteSelectedDialogVisible.value = false
}

async function onConfirmDeleteSelected() {
  if (!productsData.value || selectedProducts.value.length === 0) {
    deleteSelectedDialogVisible.value = false
    return
  }
  const idsToDelete = selectedProducts.value
    .map((p) => p.id)
    .filter((id): id is number => id != null)
  if (idsToDelete.length > 0) {
    await deleteBatchMutation.mutateAsync(idsToDelete)
  }

  selectedProducts.value = []
  deleteSelectedDialogVisible.value = false
}

const categoryEntries = computed<[string, Product[]][]>(() => {
  if (!productsData.value) return []
  return Array.from(productsData.value.entries()).filter(([, list]) => list && list.length > 0)
})
</script>

<template>
  <div class="ProductsView">
    <div class="mb-3 flex flex-wrap gap-2">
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

    <Message v-if="errorMessage" severity="error" class="mb-3">{{ errorMessage }}</Message>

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
          <label class="block mb-1">Opis</label>
          <Textarea v-model="newProduct.description" rows="3" class="w-full" />
        </div>
        <div>
          <label class="block mb-1">Ilość magazynowa</label>
          <InputNumber
            v-model="newProduct.inventoryQuantity"
            mode="decimal"
            :minFractionDigits="2"
            :maxFractionDigits="2"
            inputClass="w-full"
            class="w-full"
          />
        </div>
        <div>
          <label class="block mb-1">Cena zakupu</label>
          <InputNumber
            v-model="newProduct.purchasePrice"
            mode="decimal"
            :minFractionDigits="2"
            :maxFractionDigits="2"
            inputClass="w-full"
            class="w-full"
          />
        </div>
        <div>
          <label class="block mb-1">Marża</label>
          <InputNumber
            v-model="newProduct.margin"
            mode="decimal"
            :minFractionDigits="2"
            :maxFractionDigits="2"
            inputClass="w-full"
            class="w-full"
          />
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
          <label class="block mb-1">Data zakupu</label>
          <DatePicker v-model="newProductPurchaseDate" dateFormat="yy-mm-dd" showIcon class="w-full" />
        </div>
        <div class="flex items-center gap-2">
          <Checkbox v-model="newProduct.isActive" inputId="new-product-active" binary />
          <label for="new-product-active">Aktywny</label>
        </div>
      </div>
      <template #footer>
        <Button label="Anuluj" severity="secondary" outlined @click="createDialogVisible = false" />
        <Button
          label="Zapisz"
          @click="onCreateProduct"
          :disabled="!newProduct.name || !newProduct.category || newProduct.purchasePrice < 0"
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

    <div v-if="isLoading" class="flex justify-center p-8">
      <ProgressSpinner />
    </div>
    <div v-else v-for="([categoryKey, items]) in categoryEntries" :key="categoryKey" class="mb-6">
      <h3 class="text-lg font-semibold mb-2">{{ categoryKey }}</h3>
      <DataTable
        :value="items"
        dataKey="id"
        editMode="row"
        size="small"
        v-model:editingRows="editingRows"
        v-model:selection="selectedProducts"
        selectionMode="multiple"
        @row-edit-init="onRowEditInit"
        @row-edit-save="(e) => onRowEditSaveFor(categoryKey, e)"
        @row-edit-cancel="(e) => onRowEditCancelFor(categoryKey, e)"
        class="p-datatable-striped p-datatable-gridlines"
      >
        <Column selectionMode="multiple" headerStyle="width:2.5rem" :exportable="false"></Column>

        <Column
          field="name"
          header="Nazwa"
          :sortable="true"
          :editable="true"
        >
          <template #editor="{ data, field }">
            <InputText v-model="data[field]" class="w-full" />
          </template>
        </Column>

        <Column
          field="description"
          header="Opis"
          :sortable="true"
          :editable="true"
        >
          <template #editor="{ data, field }">
            <Textarea v-model="data[field]" rows="2" class="w-full" />
          </template>
        </Column>

        <Column
          field="inventoryQuantity"
          header="Ilość magazynowa"
          :sortable="true"
          :editable="true"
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
          field="purchasePrice"
          header="Cena zakupu"
          :sortable="true"
          :editable="true"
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
          header="Marża"
          :sortable="true"
          :editable="true"
        >
          <template #body="{ data }">{{ data.margin }}%</template>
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
          field="unit"
          header="Jednostka"
          :sortable="true"
          :editable="true"
        >
          <template #editor="{ data, field }">
            <InputText v-model="data[field]" class="w-full" />
          </template>
        </Column>

        <Column
          field="category"
          header="Kategoria"
          :sortable="true"
          :editable="true"
        >
          <template #editor="{ data, field }">
            <InputText v-model="data[field]" class="w-full" />
          </template>
        </Column>

        <Column
          field="purchaseDate"
          header="Data zakupu"
          :sortable="true"
          :editable="true"
        >
          <template #body="{ data }">{{ data.purchaseDate ? formatLocalDate(data.purchaseDate) : '' }}</template>
          <template #editor="{ data, field }">
            <InputText v-model="data[field]" placeholder="YYYY-MM-DD" class="w-full" />
          </template>
        </Column>

        <Column :rowEditor="true" headerStyle="width:5.5rem" bodyStyle="text-align:center" />
      </DataTable>
    </div>
  </div>
</template>

<style></style>
