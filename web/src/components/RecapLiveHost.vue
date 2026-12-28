<script setup lang="ts">
import { computed, nextTick, shallowRef, watch, type Component } from 'vue'

const props = defineProps<{
  view?: Component | object | null
  path: string
  pageKey: string
}>()

const emit = defineEmits<{
  live: [path: string]
}>()

const frozen = shallowRef<Component | null>(null)
const frozenKey = shallowRef('')

watch(
  () => [props.path, props.view, props.pageKey] as const,
  () => {
    if (props.path === '/recap/2026' || !props.view) return
    frozen.value = props.view as Component
    frozenKey.value = props.pageKey
    void nextTick(() => emit('live', props.path))
  },
  { immediate: true },
)

const shown = computed(() => (props.path === '/recap/2026' ? frozen.value : props.view || null))
const shownKey = computed(() => (props.path === '/recap/2026' ? frozenKey.value : props.pageKey))
</script>

<template>
  <component :is="shown" v-if="shown" :key="shownKey" />
</template>
