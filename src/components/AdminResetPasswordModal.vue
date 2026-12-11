<script setup lang="ts">
import { ref, watch } from 'vue'

const props = defineProps<{
  visible: boolean
}>()

const emit = defineEmits<{
  close: []
  confirm: [password: string]
}>()

const password = ref('')

watch(
  () => props.visible,
  (val) => {
    if (!val) password.value = ''
  },
)

function submit() {
  if (!password.value) return
  emit('confirm', password.value)
  password.value = ''
}
</script>

<template>
  <Dialog
    :visible="visible"
    @update:visible="(val) => { if (!val) emit('close') }"
    modal
    header="Resetuj hasło użytkownika"
    :style="{ width: '26rem' }"
  >
    <div class="mb-4">
      <label class="block mb-1 font-medium">Nowe hasło</label>
      <Password v-model="password" placeholder="Nowe hasło" :feedback="false" toggleMask class="w-full" inputClass="w-full" />
    </div>

    <template #footer>
      <Button label="Anuluj" severity="secondary" outlined @click="emit('close')" />
      <Button label="Resetuj hasło" :disabled="!password" @click="submit" />
    </template>
  </Dialog>
</template>
