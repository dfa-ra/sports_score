<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { GOOGLE_SIGN_IN_LOAD_ERROR, googleClientId, mountGoogleSignInButton } from '../lib/googleIdentity'

const emit = defineEmits<{ success: [idToken: string]; error: [message: string]; unavailable: [] }>()
const host = ref<HTMLElement | null>(null)
const hidden = ref(false)

function hideGoogle() {
  hidden.value = true
  emit('unavailable')
}

onMounted(() => {
  const parent = host.value
  if (!googleClientId || !parent) {
    hideGoogle()
    return
  }
  void mountGoogleSignInButton(parent, {
    onSuccess: (idToken) => emit('success', idToken),
    onError: (message) => {
      if (message === GOOGLE_SIGN_IN_LOAD_ERROR) {
        hideGoogle()
        return
      }
      emit('error', message)
    },
  }).catch(() => {
    hideGoogle()
  })
})
</script>

<template>
  <div v-if="googleClientId && !hidden" ref="host" class="google-host"></div>
</template>

<style scoped>
.google-host { min-height: 40px; width: 100%; }
.google-host :deep(iframe) { display: block; max-width: 100%; }
</style>
