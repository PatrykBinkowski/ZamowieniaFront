<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useAdminStore } from '@/stores/adminStore'

const router = useRouter()
const adminStore = useAdminStore()

const items = computed(() => {
  const baseItems = [
    {
      label: 'Zamówienia',
      icon: 'pi pi-fw pi-shopping-cart',
      command: () => {
        router.push('/orders')
      },
    },
    {
      label: 'Klienci',
      icon: 'pi pi-fw pi-user',
      command: () => {
        router.push('/clients')
      },
    },
    {
      label: 'Produkty',
      icon: 'pi pi-fw pi-tags',
      command: () => {
        router.push('/products')
      },
    },
    {
      label: 'Raport',
      icon: 'pi pi-fw pi-file-pdf',
      command: () => {
        router.push('/report')
      },
    },
    {
      label: 'Zmień hasło',
      icon: 'pi pi-fw pi-key',
      command: () => {
        router.push('/change-password')
      },
    },
  ]

  if (adminStore.isLoggedIn && adminStore.canManageUsers) {
    baseItems.push({
      label: 'Użytkownicy',
      icon: 'pi pi-fw pi-users',
      command: () => {
        router.push('/admin/users')
      },
    })
  }

  return baseItems
})

function onLogout() {
  adminStore.logout()
  router.push('/login')
}
</script>

<template>
  <div class="pb-8 no-print">
    <Menubar
      :model="items"
      breakpoint="1280px"
      :pt="{ rootList: { class: 'flex-nowrap' }, itemLink: { class: 'whitespace-nowrap !px-2.5 !py-2 text-sm' } }"
    >
      <template #start>
        <RouterLink v-ripple class="flex items-center mr-2 min-w-0" to="/">
          <h1 class="font-bold font-mono text-base sm:text-lg xl:text-xl sm:whitespace-nowrap">
            Skup warzyw i owoców
          </h1>
        </RouterLink>
      </template>
      <template #end>
        <div class="flex items-center gap-2 shrink-0">
          <template v-if="adminStore.isLoggedIn">
            <span
              v-if="adminStore.currentUser?.username"
              class="hidden sm:inline max-w-32 truncate text-sm opacity-80"
            >
              {{ adminStore.currentUser.username }}
            </span>
            <Button
              label="Wyloguj"
              icon="pi pi-sign-out"
              size="small"
              severity="secondary"
              outlined
              @click="onLogout"
            />
          </template>
          <RouterLink v-else to="/login">
            <Button label="Zaloguj" size="small" severity="secondary" outlined />
          </RouterLink>
        </div>
      </template>
    </Menubar>
  </div>
</template>

<style scoped>
:deep(.p-menubar) {
  max-width: 100%;
}
:deep(.p-menubar-root-list) {
  flex-wrap: nowrap;
}
:deep(.p-menubar-mobile .p-menubar-root-list) {
  z-index: 50;
}
:deep(.p-menubar-item-link) {
  padding: 0.45rem 0.6rem;
  white-space: nowrap;
  font-size: 0.9rem;
}
@media print {
  .no-print {
    display: none !important;
  }
}
</style>
