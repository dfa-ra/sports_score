<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import api from '../../api/client'
import { adminTabFromQuery, type AdminTab } from '../../lib/adminTabs'
import { takeTournamentDeletedToast } from '../../lib/deleteTournament'
import { labelOf, roleLabel } from '../../lib/format'
import { apiError } from '../../lib/errors'
import { loadAllReferees, refereeTitle } from '../../lib/referees'
import { registeredName } from '../../lib/playerTitle'
import { useTeamDirectory } from '../../lib/useTeamDirectory'
import CreateMatchForm from '../../components/CreateMatchForm.vue'
import PlayerSearch from '../../components/PlayerSearch.vue'
import CreateTeamForm from '../../components/CreateTeamForm.vue'
import CreateTournamentForm from '../../components/CreateTournamentForm.vue'
import MatchStageNote from '../../components/MatchStageNote.vue'
import StatusBadge from '../../components/StatusBadge.vue'

const ASSIGNABLE_ROLES = [
  { id: 'FAN', label: 'Зритель' },
  { id: 'PLAYER', label: 'Игрок' },
  { id: 'CAPTAIN', label: 'Капитан' },
  { id: 'REFEREE', label: 'Судья' },
  { id: 'ANALYST', label: 'Аналитик' },
] as const

const users = ref<any[]>([])
const userQuery = ref('')
let userSearchTimer = 0
const refereeUsers = ref<any[]>([])
const refereeQuery = ref('')
let refereeSearchTimer = 0
const tournaments = ref<any[]>([])
const matches = ref<any[]>([])
const teams = ref<any[]>([])
const route = useRoute()
const router = useRouter()
const tab = computed<AdminTab>({
  get: () => adminTabFromQuery(route.query.tab),
  set: (next) => {
    if (adminTabFromQuery(route.query.tab) === next && (next === 'users' ? route.query.tab == null || route.query.tab === 'users' : route.query.tab === next)) return
    const query = { ...route.query }
    if (next === 'users') delete query.tab
    else query.tab = next
    void router.replace({ name: 'admin', query })
  },
})
const roleRequests = ref<any[]>([])
const gallery = ref<any>({ photos: [], vkAlbumUrl: '' })
const galleryPreviews = ref<Record<string, string>>({})
const photoUrl = ref('')
const photoTitle = ref('')
const photoCaption = ref('')
const photoSlot = ref<'HERO' | 'STORY' | 'GALLERY'>('HERO')
const photoLink = ref('')
const photoLinkLabel = ref('')
const photoSort = ref(0)
const photoFileName = ref('')
const photoUploading = ref(false)
const galleryLoaded = ref(false)
const vkAlbumUrl = ref('')
const slotLabel: Record<string, string> = { HERO: 'Герой', STORY: 'Сюжет', GALLERY: 'Галерея' }
const galleryPhotos = computed(() => {
  const order: Record<string, number> = { HERO: 0, STORY: 1, GALLERY: 2 }
  return [...(gallery.value.photos || [])].sort((a, b) => {
    const bySlot = (order[a.slot] ?? 9) - (order[b.slot] ?? 9)
    return bySlot || (Number(a.sortOrder) - Number(b.sortOrder))
  })
})
const teamStats = ref<any[]>([])
const playerStats = ref<any[]>([])
const error = ref('')
const ok = ref('')
const pending = ref(false)
const toast = ref('')
let toastTimer = 0
const names = useTeamDirectory()

const tabs = [
  { id: 'users', label: 'Пользователи' },
  { id: 'tournaments', label: 'Турниры' },
  { id: 'matches', label: 'Матчи' },
  { id: 'teams', label: 'Команды' },
  { id: 'players', label: 'Игроки' },
  { id: 'referees', label: 'Судьи' },
  { id: 'statistics', label: 'Статистика' },
  { id: 'gallery', label: 'Фото' },
] as const

function userListParams() {
  const params: Record<string, string | number> = { size: 100 }
  const q = userQuery.value.trim()
  if (q) params.q = q
  return params
}

async function loadUsers() {
  const { data } = await api.get('/admin/users', { params: userListParams() })
  users.value = hydrateUsers(data.content ?? [])
}

async function loadReferees() {
  refereeUsers.value = await loadAllReferees(refereeQuery.value)
}

function onRefereeQueryInput() {
  window.clearTimeout(refereeSearchTimer)
  refereeSearchTimer = window.setTimeout(() => {
    loadReferees().catch((e: any) => {
      error.value = apiError(e, 'Поиск судей не сработал.')
    })
  }, 250)
}

function onUserQueryInput() {
  window.clearTimeout(userSearchTimer)
  userSearchTimer = window.setTimeout(() => {
    loadUsers().catch((e: any) => {
      error.value = apiError(e, 'Поиск не сработал.')
    })
  }, 250)
}

async function load() {
  const [u, t, m, tm, rr, g, refs] = await Promise.all([
    api.get('/admin/users', { params: userListParams() }),
    api.get('/tournaments', { params: { size: 50 } }),
    api.get('/matches', { params: { size: 50 } }),
    api.get('/teams', { params: { size: 50, includeDisbanded: true } }),
    api.get('/admin/role-requests'),
    api.get('/admin/gallery'),
    loadAllReferees(refereeQuery.value),
  ])
  users.value = hydrateUsers(u.data.content)
  refereeUsers.value = refs
  tournaments.value = t.data.content
  matches.value = m.data.content
  teams.value = tm.data.content
  roleRequests.value = rr.data
  gallery.value = g.data
  galleryLoaded.value = true
  vkAlbumUrl.value = g.data.vkAlbumUrl || ''
  await loadGalleryPreviews(g.data.photos || [])
  if (tab.value === 'statistics') await loadStats()
  await names.load()
}

async function loadStats() {
  const [ts, ps] = await Promise.all([
    api.get('/statistics/teams'),
    api.get('/statistics/players'),
  ])
  teamStats.value = ts.data
  playerStats.value = ps.data
}

watch(tab, (value) => {
  if (value === 'statistics' && !playerStats.value.length && !teamStats.value.length) loadStats()
})

function showDeletedToast() {
  const text = takeTournamentDeletedToast()
  if (!text) return
  toast.value = text
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => {
    toast.value = ''
  }, 4000)
}

onMounted(() => {
  showDeletedToast()
  void load()
})
onUnmounted(() => {
  window.clearTimeout(toastTimer)
  revokeGalleryPreviews()
})

function revokeGalleryPreviews() {
  for (const url of Object.values(galleryPreviews.value)) {
    if (url.startsWith('blob:')) URL.revokeObjectURL(url)
  }
  galleryPreviews.value = {}
}

async function loadGalleryPreviews(photos: any[]) {
  revokeGalleryPreviews()
  const next: Record<string, string> = {}
  for (const photo of photos) {
    const url = String(photo?.url || '')
    if (photo?.enabled === false && url.startsWith('/media/')) {
      try {
        const { data } = await api.get(`/admin/gallery/${photo.id}/file`, { responseType: 'blob' })
        next[photo.id] = URL.createObjectURL(data)
      } catch (e: any) {
        error.value = apiError(e, 'Скрытый кадр не открылся.')
      }
      continue
    }
    if (url) next[photo.id] = url
  }
  galleryPreviews.value = next
}

function previewOf(photo: any) {
  return galleryPreviews.value[photo.id] || ''
}

function approvedRolesOf(user: any): string[] {
  const from = (user.roles ?? [])
    .filter((item: any) => item.status === 'APPROVED')
    .map((item: any) => item.role as string)
  if (from.length) return from
  return user.role ? [user.role] : []
}

function hydrateUsers(list: any[]) {
  return list.map((user) => ({
    ...user,
    selectedRoles: approvedRolesOf(user).filter((role) => role !== 'ADMIN'),
  }))
}

function isAdminUser(user: any) {
  return user.role === 'ADMIN' || approvedRolesOf(user).includes('ADMIN')
}

function hasSelected(user: any, role: string) {
  return (user.selectedRoles ?? []).includes(role)
}

function onRoleToggle(user: any, role: string, event: Event) {
  const on = (event.target as HTMLInputElement).checked
  const next = new Set<string>(user.selectedRoles ?? [])
  if (on) next.add(role)
  else next.delete(role)
  user.selectedRoles = [...next]
}

function pendingRolesOf(user: any): string[] {
  return (user.roles ?? [])
    .filter((item: any) => item.status === 'PENDING')
    .map((item: any) => item.role as string)
}

function userById(id: string) {
  return users.value.find((item) => item.id === id)
}

async function updateUser(user: any) {
  error.value = ''
  ok.value = ''
  pending.value = true
  try {
    await api.patch(`/admin/users/${user.id}`, {
      roles: user.selectedRoles,
      enabled: user.enabled,
    })
    ok.value = `${user.email} обновлён.`
    await load()
  } catch (e: any) {
    error.value = apiError(e)
  } finally {
    pending.value = false
  }
}

async function approveRole(req: any) {
  pending.value = true
  try {
    await api.post(`/admin/users/${req.userId}/roles/${req.role}/approve`)
    ok.value = 'Роль подтверждена.'
    await load()
  } catch (e: any) {
    error.value = apiError(e)
  } finally {
    pending.value = false
  }
}

async function addPhoto() {
  pending.value = true
  try {
    await api.post('/admin/gallery', {
      url: photoUrl.value,
      title: photoTitle.value || undefined,
      caption: photoCaption.value || undefined,
      slot: photoSlot.value,
      linkUrl: photoLink.value || undefined,
      linkLabel: photoLinkLabel.value || undefined,
      sortOrder: photoSort.value,
      source: photoUrl.value.startsWith('/media/') ? 'UPLOAD' : 'URL',
    })
    photoUrl.value = ''
    photoTitle.value = ''
    photoCaption.value = ''
    photoLink.value = ''
    photoLinkLabel.value = ''
    photoSort.value = 0
    photoFileName.value = ''
    ok.value = 'Слайд добавлен на главную.'
    await load()
  } catch (e: any) {
    error.value = apiError(e)
  } finally {
    pending.value = false
  }
}

function slideTitle(photo: any) {
  return photo.title || photo.caption || 'Без подписи'
}

async function uploadPhoto(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  photoFileName.value = file.name
  photoUploading.value = true
  pending.value = true
  error.value = ''
  try {
    const form = new FormData()
    form.append('file', file)
    const { data } = await api.post('/uploads/admin/gallery', form)
    photoUrl.value = data.url
  } catch (e: any) {
    error.value = apiError(e, 'Файл не загрузился.')
  } finally {
    photoUploading.value = false
    pending.value = false
    input.value = ''
  }
}

async function removePhoto(id: string) {
  if (!confirm('Убрать этот кадр с сайта?')) return
  pending.value = true
  try {
    await api.delete(`/admin/gallery/${id}`)
    await load()
  } catch (e: any) {
    error.value = apiError(e)
  } finally {
    pending.value = false
  }
}

async function saveVkAlbum() {
  pending.value = true
  try {
    await api.put('/admin/gallery/vk-album', { url: vkAlbumUrl.value })
    ok.value = 'Ссылка на альбом ВК сохранена.'
    await load()
  } catch (e: any) {
    error.value = apiError(e)
  } finally {
    pending.value = false
  }
}

async function deleteMatch(match: any) {
  const home = names.name(match.homeTeamId)
  const away = names.name(match.awayTeamId)
  if (!confirm(`Удалить матч ${home} — ${away}? Протокол, составы и назначения тоже сотрутся.`)) return
  error.value = ''
  ok.value = ''
  pending.value = true
  try {
    await api.delete(`/matches/${match.id}`)
    ok.value = 'Матч удалён.'
    await load()
  } catch (e: any) {
    error.value = apiError(e, 'Матч не удалился.')
  } finally {
    pending.value = false
  }
}

async function disbandTeam(team: any) {
  if (team.disbanded) return
  if (!confirm(`Расформировать «${team.name}»? Состав снимут, заявки на турниры снимут.`)) return
  error.value = ''
  ok.value = ''
  pending.value = true
  try {
    await api.delete(`/teams/${team.id}`)
    ok.value = `${team.name} расформирована.`
    await load()
  } catch (e: any) {
    error.value = apiError(e)
  } finally {
    pending.value = false
  }
}

async function deleteTeam(team: any) {
  if (!team.disbanded) return
  if (!confirm(`Удалить «${team.name}»? Это можно, только если у команды нет матчей.`)) return
  error.value = ''
  ok.value = ''
  pending.value = true
  try {
    await api.delete(`/teams/${team.id}`, { params: { purge: true } })
    ok.value = `${team.name} удалена.`
    await load()
  } catch (e: any) {
    error.value = apiError(e)
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <section class="stack">
    <div class="page-title">
      <p class="eyebrow">Служебный вход</p>
      <h1>Админ-панель</h1>
    </div>
    <div class="tabs">
      <button
        v-for="t in tabs"
        :key="t.id"
        class="btn secondary"
        :class="{ on: tab === t.id }"
        @click="tab = t.id"
      >{{ t.label }}</button>
    </div>
    <p v-if="error" class="form-error">{{ error }}</p>
    <p v-if="ok" class="form-ok">{{ ok }}</p>
    <Teleport to="body">
      <div class="toast-live" aria-live="polite" role="status">
        <p v-if="toast" class="toast">{{ toast }}</p>
      </div>
    </Teleport>

    <div v-if="tab === 'users'" class="stack">
      <div class="panel" v-if="roleRequests.length">
        <h2>Заявки на роли</h2>
        <div v-for="req in roleRequests" :key="req.id" class="row">
          <span>
            {{ registeredName(userById(req.userId)) || userById(req.userId)?.email || req.userId }}
            · {{ labelOf(roleLabel, req.role) }}
          </span>
          <button class="btn" :disabled="pending" @click="approveRole(req)">Подтвердить</button>
        </div>
      </div>
      <div class="panel users-board">
      <h2>Пользователи</h2>
      <p class="muted">Несколько ролей сразу можно: игрок и судья, капитан и зритель. Админа через форму не назначают — он из .env.</p>
      <label class="field search">Поиск
        <input
          v-model="userQuery"
          type="search"
          placeholder="Почта, имя или фамилия"
          @input="onUserQueryInput"
        />
      </label>
      <p v-if="userQuery.trim() && !users.length" class="muted">Никого не нашли.</p>
      <table class="table">
        <thead><tr><th>Email</th><th>Роли</th><th>Активен</th><th></th></tr></thead>
        <tbody>
          <tr v-for="u in users" :key="u.id">
            <td>
              {{ u.email }}
              <small v-if="u.firstName || u.lastName" class="muted name">{{ [u.lastName, u.firstName].filter(Boolean).join(' ') }}</small>
            </td>
            <td>
              <div v-if="isAdminUser(u)" class="roles">
                <span class="badge">Админ</span>
              </div>
              <div v-else class="roles">
                <label v-for="r in ASSIGNABLE_ROLES" :key="r.id" class="check">
                  <input
                    type="checkbox"
                    :checked="hasSelected(u, r.id)"
                    @change="onRoleToggle(u, r.id, $event)"
                  />
                  {{ r.label }}
                </label>
                <p v-if="pendingRolesOf(u).length" class="muted pending">
                  Заявка: {{ pendingRolesOf(u).map((role) => labelOf(roleLabel, role)).join(', ') }}
                </p>
              </div>
            </td>
            <td>
              <label class="check">
                <input v-model="u.enabled" type="checkbox" :disabled="isAdminUser(u)" />
                {{ u.enabled ? 'да' : 'нет' }}
              </label>
            </td>
            <td>
              <button v-if="!isAdminUser(u)" class="btn" :disabled="pending" @click="updateUser(u)">Сохранить</button>
            </td>
          </tr>
        </tbody>
      </table>
      <div class="user-cards">
        <article v-for="u in users" :key="u.id" class="user-card">
          <div class="who">
            <p class="user-email">{{ u.email }}</p>
            <p v-if="u.firstName || u.lastName" class="user-name">{{ [u.lastName, u.firstName].filter(Boolean).join(' ') }}</p>
          </div>
          <div v-if="isAdminUser(u)" class="roles">
            <span class="badge">Админ</span>
          </div>
          <template v-else>
            <div class="role-block">
              <div class="role-group" role="group" :aria-label="`Роли: ${u.email}`">
                <label
                  v-for="r in ASSIGNABLE_ROLES"
                  :key="r.id"
                  class="role-chip"
                >
                  <input
                    type="checkbox"
                    :checked="hasSelected(u, r.id)"
                    @change="onRoleToggle(u, r.id, $event)"
                  />
                  {{ r.label }}
                </label>
              </div>
              <p v-if="pendingRolesOf(u).length" class="muted pending">
                Заявка: {{ pendingRolesOf(u).map((role) => labelOf(roleLabel, role)).join(', ') }}
              </p>
            </div>
            <label class="active-row">
              <span>Активен <span class="yn">{{ u.enabled ? 'да' : 'нет' }}</span></span>
              <input
                v-model="u.enabled"
                class="switch"
                type="checkbox"
                role="switch"
                :aria-checked="u.enabled ? 'true' : 'false'"
              />
            </label>
            <button class="btn user-save" type="button" :disabled="pending" @click="updateUser(u)">Сохранить</button>
          </template>
        </article>
      </div>
      </div>
    </div>

    <div v-else-if="tab === 'tournaments'" class="grid two">
      <div class="panel stack">
        <h2>Новый турнир</h2>
        <CreateTournamentForm @created="load" />
      </div>
      <div class="panel">
        <h2>Уже идут</h2>
        <div v-for="t in tournaments" :key="t.id" class="row">
          <RouterLink :to="`/tournaments/${t.id}`">{{ t.name }}</RouterLink>
          <StatusBadge :status="t.status" scope="tournament" />
        </div>
      </div>
    </div>

    <div v-else-if="tab === 'matches'" class="grid two">
      <div class="panel stack">
        <h2>Назначить матч</h2>
        <CreateMatchForm @created="load" />
      </div>
      <div class="panel">
        <h2>Сетка</h2>
        <p class="muted">Протокол правится в карточке матча, в блоке «Для админа».</p>
        <div v-for="m in matches" :key="m.id" class="row">
          <RouterLink :to="`/matches/${m.id}`">
            {{ names.name(m.homeTeamId) }} {{ m.homeScore }}:{{ m.awayScore }} {{ names.name(m.awayTeamId) }}
          </RouterLink>
          <span class="match-actions">
            <MatchStageNote :match="m" />
            <StatusBadge :status="m.status" :at="m.scheduledAt ?? null" :third-place="!!m.thirdPlace" />
            <button class="btn danger" type="button" :disabled="pending" @click="deleteMatch(m)">Удалить</button>
          </span>
        </div>
      </div>
    </div>

    <div v-else-if="tab === 'teams'" class="grid two">
      <div class="panel stack">
        <h2>Новая команда</h2>
        <CreateTeamForm @created="load" />
      </div>
      <div class="panel stack">
      <h2>Клубы</h2>
      <p class="muted">Название, лого, капитан и дата основания. Расформирование — только отсюда.</p>
      <div v-for="t in teams" :key="t.id" class="row">
        <RouterLink :to="`/teams/${t.id}`">{{ t.name }}</RouterLink>
        <button v-if="t.disbanded" class="btn danger" :disabled="pending" @click="deleteTeam(t)">Удалить</button>
        <button v-else class="btn danger" :disabled="pending" @click="disbandTeam(t)">Расформировать</button>
      </div>
      </div>
    </div>

    <div v-else-if="tab === 'players'" class="panel">
      <h2>Игроки</h2>
      <PlayerSearch />
    </div>

    <div v-else-if="tab === 'referees'" class="panel stack">
      <h2>Судьи</h2>
      <p class="muted">Все, кому отмечена роль «Судья», а не только первая страница пользователей. Назначение — в карточке матча.</p>
      <label class="field search">Поиск
        <input
          v-model="refereeQuery"
          type="search"
          placeholder="Почта, имя или фамилия"
          @input="onRefereeQueryInput"
        />
      </label>
      <p v-if="refereeQuery.trim() && !refereeUsers.length" class="muted">Никого не нашли.</p>
      <p v-else-if="!refereeUsers.length" class="muted">Судей пока нет. Роль ставится во вкладке «Пользователи».</p>
      <div v-for="u in refereeUsers" :key="u.id" class="row">
        <span>
          {{ refereeTitle(u) }}
        </span>
      </div>
    </div>

    <div v-else-if="tab === 'gallery'" class="panel stack gallery-board">
      <h2>Главная: слайды и фото</h2>
      <p class="muted">
        <strong>Герой</strong> — большая карусель. <strong>Сюжет</strong> — круглые сторис сверху, по нажатию открывается кадр.
        <strong>Галерея</strong> — блок «Моменты» внизу.
        Файлы: JPEG, PNG, WebP, GIF, до 8 МБ.
      </p>
      <label class="field">Слот
        <select v-model="photoSlot">
          <option value="HERO">Герой (карусель)</option>
          <option value="STORY">Сюжет (кружок)</option>
          <option value="GALLERY">Галерея / моменты</option>
        </select>
      </label>
      <div class="field">Загрузить файл
        <label class="upload-zone">
          <input
            class="upload-file"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,.jpg,.jpeg,.png,.webp,.gif"
            :disabled="photoUploading"
            @change="uploadPhoto"
          />
          <span class="upload-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="18" height="18">
              <path d="M12 16V6M8 9.5 12 5.5 16 9.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M6 19h12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
            </svg>
          </span>
          <template v-if="photoUploading">
            <span class="upload-name">{{ photoFileName }}</span>
            <span class="upload-state">Загружаем…</span>
          </template>
          <template v-else>
            <span class="upload-pick">Выбрать файл</span>
            <span class="upload-hint">JPEG, PNG, WebP, GIF до 8 МБ</span>
            <span v-if="photoFileName" class="upload-name">{{ photoFileName }}</span>
          </template>
        </label>
      </div>
      <label class="field">Или URL картинки
        <input v-model="photoUrl" placeholder="/media/gallery/... или https://..." />
      </label>
      <label class="field">Заголовок
        <input v-model="photoTitle" maxlength="200" placeholder="Как лига помогает кампусу" />
      </label>
      <label class="field">Подпись
        <input v-model="photoCaption" maxlength="300" />
      </label>
      <label class="field">Ссылка (необязательно)
        <input v-model="photoLink" placeholder="/calendar или https://..." />
      </label>
      <label class="field">Текст кнопки
        <input v-model="photoLinkLabel" maxlength="80" placeholder="Подробнее" />
      </label>
      <label class="field">Порядок в карусели
        <input v-model.number="photoSort" type="number" min="0" />
      </label>
      <button class="btn publish" :disabled="pending || !photoUrl" @click="addPhoto">Опубликовать</button>
      <label class="field">Альбом ВК
        <input v-model="vkAlbumUrl" placeholder="https://vk.com/album-..." />
      </label>
      <button class="btn secondary" :disabled="pending" @click="saveVkAlbum">Сохранить ссылку ВК</button>
      <p v-if="galleryLoaded && !galleryPhotos.length" class="muted">Слайдов пока нет</p>
      <div v-else class="slide-list">
        <article v-for="photo in galleryPhotos" :key="photo.id" class="slide-row">
          <div class="slide-thumb">
            <img v-if="previewOf(photo)" :src="previewOf(photo)" alt="" />
            <span class="slot-badge">{{ slotLabel[photo.slot] || photo.slot }}</span>
          </div>
          <div class="slide-copy">
            <strong class="slide-line">{{ slotLabel[photo.slot] || photo.slot }} · {{ slideTitle(photo) }}</strong>
            <strong class="slide-title">{{ slideTitle(photo) }}</strong>
            <p class="muted">{{ photo.sortOrder }} · {{ photo.url }}</p>
          </div>
          <button class="btn danger slide-del" type="button" :disabled="pending" aria-label="Удалить" @click="removePhoto(photo.id)">
            <svg class="trash" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M7 7l1 13h8l1-13M10 11v6M14 11v6"/>
            </svg>
            <span class="trash-label">Удалить</span>
          </button>
        </article>
      </div>
    </div>

    <div v-else class="panel stack">
      <h2>Статистика</h2>
      <p>Топ игроков по голам:</p>
      <div v-for="p in playerStats.slice(0, 10)" :key="p.playerId" class="row">
        {{ registeredName(p) || 'Игрок' }} · G{{ p.goals }} A{{ p.assists }}
      </div>
      <p>Команды:</p>
      <div v-for="t in teamStats.slice(0, 10)" :key="t.teamId" class="row">
        {{ t.teamName }} · {{ t.points }} очков
      </div>
    </div>
  </section>
</template>

<style scoped>
.tabs { display: flex; flex-wrap: wrap; gap: 0.5rem; min-width: 0; max-width: 100%; }
.btn.on { background: var(--accent); color: var(--navy); border-color: transparent; }
h2 { font-size: 1.15rem; margin-bottom: 0.55rem; }
section.stack,
.stack,
.panel,
.grid.two,
.grid.two > * { min-width: 0; }
.row {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.65rem 0;
  border-bottom: 1px solid var(--line);
  min-width: 0;
}
.row > * { min-width: 0; overflow-wrap: anywhere; }
.users-board,
.gallery-board { container-type: inline-size; }
.user-cards { display: none; }
.user-card {
  display: grid;
  gap: 12px;
  min-width: 0;
  border: 1px solid #e1e8f0;
  border-radius: 14px;
  padding: 14px;
  background: #fff;
}
.who { display: grid; gap: 2px; min-width: 0; }
.user-email {
  margin: 0;
  color: #00205b;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.35;
  word-break: break-all;
}
.user-name { margin: 0; color: #5c6d82; font-size: 12px; line-height: 1.35; }
.role-block { display: grid; gap: 8px; min-width: 0; }
.role-group { display: flex; flex-wrap: wrap; gap: 8px; }
.role-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  box-sizing: border-box;
  height: 36px;
  margin: 0;
  padding: 0 12px;
  border: 1px solid #c9d6e3;
  border-radius: 18px;
  background: #fff;
  color: #00205b;
  font-size: 13px;
  font-weight: 600;
  line-height: 1;
  cursor: pointer;
}
.role-chip input {
  width: 16px;
  height: 16px;
  margin: 0;
  accent-color: #00205b;
  flex: 0 0 auto;
}
.role-chip:has(input:checked) {
  background: #4cb4e5;
  border-color: #4cb4e5;
  color: #00205b;
}
.role-chip:focus-within { outline: 2px solid #00205b; outline-offset: 2px; }
.user-card .pending { margin: 0; }
.active-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
  color: #00205b;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}
.active-row .yn { color: #5c6d82; font-weight: 600; margin-left: 6px; }
.switch {
  appearance: none;
  -webkit-appearance: none;
  width: 48px;
  height: 28px;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 14px;
  background: #c9d6e3;
  position: relative;
  cursor: pointer;
  flex: 0 0 48px;
}
.switch::after {
  content: "";
  position: absolute;
  top: 3px;
  left: 3px;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #fff;
  transition: transform 160ms ease;
}
.switch:checked { background: #4cb4e5; }
.switch:checked::after { transform: translateX(20px); }
.switch:focus-visible { outline: 2px solid #00205b; outline-offset: 2px; }
.user-save {
  width: 100%;
  height: 44px;
  min-height: 44px;
  box-sizing: border-box;
  border-radius: 12px;
  background: #4cb4e5;
  color: #00205b;
}
.gallery-board .field { min-width: 0; max-width: 100%; }
.gallery-board .field input:not(.upload-file),
.gallery-board .field select {
  width: 100%;
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
}
.upload-zone {
  position: relative;
  display: grid;
  justify-items: center;
  align-content: center;
  gap: 8px;
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  border: 2px dashed #9fb8d0;
  border-radius: 14px;
  background: #f4f8fb;
  padding: 18px 14px;
  text-align: center;
  cursor: pointer;
}
.upload-zone:focus-within {
  border-color: #4cb4e5;
  box-shadow: 0 0 0 3px rgba(76, 180, 229, 0.35);
}
.upload-file {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}
.upload-mark {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: #e7f4fb;
  color: #00205b;
}
.upload-pick {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  min-height: 36px;
  padding: 0 14px;
  border: 1px solid #4cb4e5;
  border-radius: 10px;
  background: #fff;
  color: #00205b;
  font-size: 14px;
  font-weight: 700;
}
.upload-hint,
.upload-state { color: #5c6d82; font-size: 12px; line-height: 16px; }
.upload-name {
  max-width: 100%;
  color: #00205b;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.35;
  word-break: break-all;
}
.slide-list { display: grid; min-width: 0; }
.slide-row {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr) auto;
  grid-template-areas: "thumb copy del";
  gap: 0.8rem;
  align-items: center;
  min-width: 0;
  padding: 0.65rem 0;
  border-bottom: 1px solid var(--line);
}
.slide-thumb {
  grid-area: thumb;
  position: relative;
  width: 72px;
  height: 48px;
  border-radius: 8px;
  overflow: hidden;
  background: #d7e3ee;
}
.slide-thumb img { width: 72px; height: 48px; object-fit: cover; border-radius: 8px; display: block; }
.slide-copy { grid-area: copy; min-width: 0; }
.slide-line { display: block; }
.slide-title,
.slot-badge,
.trash { display: none; }
.slide-row p { margin: 0; overflow-wrap: anywhere; }
.slide-del { grid-area: del; position: relative; }
.slot-badge {
  position: absolute;
  top: 8px;
  left: 8px;
  z-index: 1;
  max-width: calc(100% - 16px);
  box-sizing: border-box;
  padding: 2px 8px;
  border-radius: 999px;
  background: #00205b;
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  line-height: 16px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.grid.two { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; align-items: start; }
.search { max-width: 28rem; margin: 0.6rem 0 0.8rem; }
.match-actions { display: flex; align-items: center; gap: 0.55rem; min-width: 0; flex-wrap: wrap; justify-content: flex-end; }
.check { display: inline-flex; align-items: center; gap: 0.4rem; }
.roles { display: flex; flex-wrap: wrap; gap: 0.45rem 0.85rem; align-items: center; }
.name, .pending { display: block; margin-top: 0.2rem; }
.panel :deep(input),
.panel :deep(select),
.panel :deep(textarea) {
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
}
@container (max-width: 719px) {
  .users-board > .table { display: none; }
  .user-cards { display: grid; gap: 12px; }
  .publish { width: 100%; }
  .slide-list {
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    align-items: start;
  }
  .slide-row {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas:
      "thumb"
      "copy";
    gap: 8px;
    align-items: start;
    padding: 0;
    border-bottom: 0;
  }
  .slide-thumb,
  .slide-thumb img {
    width: 100%;
    height: auto;
    aspect-ratio: 4 / 3;
    border-radius: 12px;
  }
  .slide-thumb img { object-fit: cover; }
  .slot-badge { display: inline-block; }
  .slide-line { display: none; }
  .slide-title {
    display: -webkit-box;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    color: #00205b;
    font-size: 13px;
    font-weight: 700;
    line-height: 1.25;
  }
  .slide-row p {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    overflow-wrap: normal;
  }
  .slide-del {
    grid-area: thumb;
    justify-self: end;
    align-self: end;
    z-index: 1;
    width: 36px;
    height: 36px;
    min-height: 36px;
    margin: 0 8px 8px 0;
    padding: 0;
    border-radius: 10px;
  }
  .trash { display: block; }
  .trash-label {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }
}
@media (max-width: 719px) {
  .row { flex-wrap: wrap; align-items: flex-start; }
}
@media (max-width: 860px) {
  .grid.two { grid-template-columns: 1fr; }
}
.toast-live { position: absolute; width: 0; height: 0; overflow: visible; }
.toast {
  position: fixed;
  left: 50%;
  bottom: 24px;
  z-index: 90;
  transform: translateX(-50%);
  box-sizing: border-box;
  width: max-content;
  max-width: 360px;
  margin: 0;
  background: #00205b;
  color: #fff;
  font-size: 14px;
  line-height: 1.35;
  font-weight: 650;
  border-radius: 12px;
  padding: 12px 16px;
}
@media (max-width: 599px) {
  .toast {
    left: 16px;
    right: 16px;
    transform: none;
    width: auto;
    max-width: none;
  }
}
</style>
