<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { googleClientId, mountGoogleSignInButton } from '../lib/googleIdentity'

const emit = defineEmits<{ success: [idToken: string]; error: [message: string] }>()
const host = ref<HTMLElement | null>(null)

onMounted(() => {
  const parent = host.value
  if (!googleClientId || !parent) return
  void mountGoogleSignInButton(parent, {
    onSuccess: (idToken) => emit('success', idToken),
    onError: (message) => emit('error', message),
  })
})
</script>

<template>
  <div v-if="googleClientId" ref="host" class="google-host"></div>
</template>

<style scoped>
.google-host { min-height: 44px; width: 100%; }
</style>
