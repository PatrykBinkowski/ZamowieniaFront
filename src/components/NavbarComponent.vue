<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from 'vue-router';

const router = useRouter();

const items = ref([
  {
    label: 'Zamówienia',
    icon: 'pi pi-fw pi-shopping-cart',
    command: () => {
      router.push('/orders');
    }
  },
  {
    label: 'Klienci',
    icon: 'pi pi-fw pi-user',
    command: () => {
      router.push('/clients');
    }
  },
  {
    label: 'Produkty',
    icon: 'pi pi-fw pi-tags',
    command: () => {
      router.push('/products');
    }
  }
]);
</script>

<template>
  <div class="pb-8">
    <Menubar :model="items">
      <template #start>
        <RouterLink v-ripple class="flex items-center" to="/">
          <h1 class="font-bold font-mono text-2xl">Skup warzyw i owoców</h1>
        </RouterLink>
      </template>
      <template #end>
        <div class="flex items-center gap-2">
          <RouterLink to="/login">
            <Button label="Zaloguj" size="small" severity="secondary" outlined />
          </RouterLink>
        </div>
      </template>
    </Menubar>
  </div>
</template>

<style scoped>

</style>