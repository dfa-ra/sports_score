<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import api from '../api/client'
import {
  DELETE_CONFLICT_TITLE,
  DELETE_FORBIDDEN_TEXT,
  DELETE_MISSING_TEXT,
  DELETE_RETRY_TEXT,
  TOURNAMENT_DELETED_STATE,
  classifyDeleteError,
  deleteConfirmEnabled,
  deletedTournamentToast,
  tournamentNameMatches,
} from '../lib/deleteTournament'

const props = defineProps<{
  tournamentId: string
  tournamentName: string
  impact: string
}>()

const emit = defineEmits<{ matches: [] }>()

const router = useRouter()
const open = ref(false)
const typed = ref('')
const pending = ref(false)
const retry = ref(false)
const blocked = ref<'conflict' | 'forbidden' | 'missing' | null>(null)
const serverText = ref('')
const restoreFocus = ref(true)
const opener = ref<HTMLButtonElement | null>(null)
const nameInput = ref<HTMLInputElement | null>(null)
const dialogRoot = ref<HTMLElement | null>(null)

const nameOk = computed(() => tournamentNameMatches(typed.value, props.tournamentName))
const canDelete = computed(() => deleteConfirmEnabled(typed.value, props.tournamentName, pending.value))

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

function focusableControls(root: HTMLElement) {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => {
    if (el.getAttribute('aria-hidden') === 'true') return false
    const style = window.getComputedStyle(el)
    return style.display !== 'none' && style.visibility !== 'hidden'
  })
}

function focusDialogField() {
  const root = dialogRoot.value
  if (!root) return
  if (nameInput.value && !nameInput.value.disabled) {
    nameInput.value?.focus()
    return
  }
  const first = focusableControls(root)[0]
  ;(first || root).focus()
}

function onDialogTab(event: KeyboardEvent) {
  if (event.key !== 'Tab' || !open.value) return
  const root = dialogRoot.value
  if (!root) return
  const items = focusableControls(root)
  if (!items.length) {
    event.preventDefault()
    root.focus()
    return
  }
  const active = document.activeElement
  const index = active instanceof HTMLElement ? items.indexOf(active) : -1
  if (event.shiftKey) {
    if (index <= 0) {
      event.preventDefault()
      items[items.length - 1].focus()
    }
    return
  }
  if (index < 0 || index === items.length - 1) {
    event.preventDefault()
    items[0].focus()
  }
}

function onKey(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !open.value || pending.value) return
  event.preventDefault()
  closeDialog()
}

function bindDialogKeys() {
  window.addEventListener('keydown', onKey)
  document.addEventListener('keydown', onDialogTab, true)
}

function unbindDialogKeys() {
  window.removeEventListener('keydown', onKey)
  document.removeEventListener('keydown', onDialogTab, true)
}

function lockBackground() {
  document.body.style.overflow = 'hidden'
  const root = document.getElementById('app')
  if (!root) return
  root.setAttribute('inert', '')
  root.setAttribute('aria-hidden', 'true')
}

function releaseBackground() {
  document.body.style.overflow = ''
  const root = document.getElementById('app')
  if (!root) return
  root.removeAttribute('inert')
  root.removeAttribute('aria-hidden')
}

function openDialog() {
  blocked.value = null
  retry.value = false
  serverText.value = ''
  typed.value = ''
  restoreFocus.value = true
  open.value = true
}

function closeDialog() {
  if (pending.value) return
  restoreFocus.value = true
  open.value = false
}

watch(open, (value) => {
  unbindDialogKeys()
  if (!value) {
    releaseBackground()
    if (restoreFocus.value) opener.value?.focus()
    return
  }
  bindDialogKeys()
  lockBackground()
  focusDialogField()
}, { flush: 'post' })

onUnmounted(() => {
  unbindDialogKeys()
  releaseBackground()
})

async function submit() {
  if (!deleteConfirmEnabled(typed.value, props.tournamentName, pending.value)) return
  pending.value = true
  retry.value = false
  const name = props.tournamentName
  const id = props.tournamentId
  let left = false
  let failed = false
  try {
    await api.delete(`/tournaments/${id}`)
    left = true
    restoreFocus.value = false
    await router.push({
      name: 'admin',
      query: { tab: 'tournaments' },
      state: { [TOURNAMENT_DELETED_STATE]: deletedTournamentToast(name) },
    })
  } catch (error) {
    if (left) return
    failed = true
    const outcome = classifyDeleteError(error)
    if (outcome.kind === 'retry') {
      retry.value = true
    } else if (outcome.kind === 'conflict') {
      blocked.value = 'conflict'
      serverText.value = outcome.message
    } else {
      blocked.value = outcome.kind
    }
  } finally {
    if (!left) pending.value = false
  }
  if (failed) {
    await nextTick()
    focusDialogField()
  }
}

function openMatches() {
  if (pending.value) return
  restoreFocus.value = false
  open.value = false
  emit('matches')
}

function goToList() {
  restoreFocus.value = false
  void router.push({ name: 'admin', query: { tab: 'tournaments' } })
}
</script>

<template>
  <section class="danger-zone" aria-labelledby="danger-zone-title">
    <h2 id="danger-zone-title" class="zone-title">Опасная зона</h2>
    <div class="danger-row">
      <div>
        <strong>Удалить турнир</strong>
        <p>Только если ни один матч не сыгран. Действие необратимо.</p>
      </div>
      <button ref="opener" class="btn zone-open" type="button" @click="openDialog">Удалить турнир</button>
    </div>

    <Teleport to="body">
      <div v-if="open" class="overlay" @click.self="closeDialog">
        <div
          ref="dialogRoot"
          class="dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-tournament-title"
          tabindex="-1"
        >
          <h2 id="delete-tournament-title">Удалить «{{ tournamentName }}»?</h2>
          <p class="sub">Это действие нельзя отменить.</p>

          <template v-if="!blocked">
            <p class="plate">{{ impact }}</p>
            <form @submit.prevent="submit">
              <label class="field">Введите название турнира, чтобы подтвердить
                <input
                  ref="nameInput"
                  v-model="typed"
                  type="text"
                  autocomplete="off"
                  :disabled="pending"
                />
              </label>
              <p v-if="retry" class="retry" role="alert">{{ DELETE_RETRY_TEXT }}</p>
              <div class="actions">
                <button class="btn secondary" type="button" :disabled="pending" @click="closeDialog">Отмена</button>
                <button class="btn forever lead" :class="{ ready: nameOk }" type="submit" :disabled="!canDelete" :aria-busy="pending">
                  <span v-if="pending" class="spinner" aria-hidden="true"></span>
                  {{ pending ? 'Удаляем…' : 'Удалить навсегда' }}
                </button>
              </div>
            </form>
          </template>

          <template v-else-if="blocked === 'conflict'">
            <div class="fail" role="alert">
              <strong>{{ DELETE_CONFLICT_TITLE }}</strong>
              <p v-if="serverText">{{ serverText }}</p>
            </div>
            <div class="actions">
              <button class="btn secondary" type="button" @click="closeDialog">Закрыть</button>
              <button class="btn lead" type="button" @click="openMatches">Открыть матчи</button>
            </div>
          </template>

          <template v-else-if="blocked === 'forbidden'">
            <div class="fail" role="alert">
              <strong>{{ DELETE_FORBIDDEN_TEXT }}</strong>
            </div>
            <div class="actions">
              <button class="btn secondary lead" type="button" @click="closeDialog">Закрыть</button>
            </div>
          </template>

          <template v-else>
            <div class="fail" role="alert">
              <strong>{{ DELETE_MISSING_TEXT }}</strong>
            </div>
            <div class="actions">
              <button class="btn lead" type="button" @click="goToList">К списку турниров</button>
            </div>
          </template>
        </div>
      </div>
    </Teleport>
  </section>
</template>

<style scoped>
.danger-zone {
  background: #fff8f7;
  border: 1.5px solid #f2c4c0;
  border-radius: 16px;
  padding: 1rem 1.1rem 1.05rem;
}
.zone-title {
  margin: 0 0 0.85rem;
  color: #c0392b;
  font-size: 1.2rem;
  font-weight: 800;
}
.danger-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
}
.danger-row strong {
  display: block;
  color: var(--text-strong);
  font-weight: 800;
}
.danger-row p {
  margin: 0.25rem 0 0;
  color: #5c6d82;
  font-size: 13px;
}
.zone-open {
  background: #fff;
  border: 1.5px solid #e3a19c;
  color: #c0392b;
  box-shadow: none;
  white-space: nowrap;
}
.zone-open:hover {
  background: #fff;
  border-color: #e3a19c;
  color: #c0392b;
  transform: none;
}
.overlay {
  position: fixed;
  inset: 0;
  z-index: 80;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  background: rgba(0, 20, 51, 0.55);
}
.dialog {
  width: 440px;
  max-width: 100%;
  background: #fff;
  border-radius: 16px;
  padding: 24px;
  display: grid;
  gap: 0.75rem;
  outline: none;
}
.dialog h2 {
  margin: 0;
  color: var(--navy);
  font-size: 1.25rem;
  font-weight: 800;
  letter-spacing: 0;
  text-transform: none;
}
.sub { margin: -0.35rem 0 0; color: #5c6d82; }
.plate {
  margin: 0;
  background: #f5f8fb;
  border-radius: 12px;
  padding: 0.75rem 0.85rem;
  color: var(--text);
  font-weight: 650;
}
.fail {
  background: #fdecea;
  border: 1.5px solid #f2c4c0;
  border-radius: 12px;
  padding: 0.75rem 0.85rem;
  color: #8e2a23;
}
.fail strong { display: block; font-weight: 800; }
.fail p { margin: 0.3rem 0 0; color: #8e2a23; }
.retry { margin: 0.65rem 0 0; color: #8e2a23; font-weight: 700; }
form { display: grid; gap: 0.75rem; }
.actions { display: flex; justify-content: flex-end; gap: 0.5rem; }
.forever {
  background: #c8d1dc;
  color: #fff;
  border-color: transparent;
  box-shadow: none;
}
.forever.ready,
.forever.ready:hover,
.forever.ready:disabled {
  background: #d6453d;
  color: #fff;
}
.forever:hover,
.forever:disabled {
  background: #c8d1dc;
  color: #fff;
  transform: none;
  opacity: 1;
  box-shadow: none;
}
.forever.ready:disabled { cursor: wait; }
@media (max-width: 375px) {
  .danger-zone {
    box-sizing: border-box;
    justify-self: start;
    width: calc(100vw - 2 * var(--page-gutter) - 2rem);
    max-width: calc(100vw - 2 * var(--page-gutter) - 2rem);
  }
  .danger-row { flex-direction: column; align-items: stretch; }
  .zone-open { width: 100%; }
}
@media (max-width: 599px) {
  .overlay { align-items: flex-end; padding: 0; }
  .dialog {
    width: 100%;
    max-width: none;
    border-radius: 16px 16px 0 0;
    padding: 24px;
    padding-bottom: calc(24px + env(safe-area-inset-bottom));
    max-height: 90vh;
    overflow: auto;
  }
  .actions { flex-direction: column; align-items: stretch; }
  .actions .lead { order: -1; }
  .actions .btn { width: 100%; }
}
</style>
