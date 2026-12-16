import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const src = readFileSync(new URL('../src/views/admin/AdminDashboard.vue', import.meta.url), 'utf8')

function containerBlock() {
  const marker = '@container (max-width: 719px) {'
  const start = src.indexOf(marker)
  assert.notEqual(start, -1, `missing ${marker}`)
  let depth = 0
  for (let i = src.indexOf('{', start); i < src.length; i++) {
    if (src[i] === '{') depth++
    else if (src[i] === '}') {
      depth--
      if (depth === 0) return src.slice(src.indexOf('{', start) + 1, i)
    }
  }
  throw new Error(`unclosed ${marker}`)
}

test('narrow admin users become cards and the wide table stays', () => {
  assert.match(src, /container-type: inline-size/)
  assert.match(src, /class="panel users-board"/)
  assert.match(src, /class="table"/)
  assert.match(src, /class="user-cards"/)
  assert.match(src, /role="group" :aria-label="`Роли: \$\{u\.email\}`"/)
  assert.match(src, /role="switch"/)
  assert.match(src, /api\.patch\(`\/admin\/users\/\$\{user\.id\}`/)
  assert.match(src, /Никого не нашли\./)
  assert.match(src, /<span class="badge">Админ<\/span>/)
  const narrow = containerBlock()
  assert.match(narrow, /\.users-board > \.table \{ display: none; \}/)
  assert.match(narrow, /\.user-cards \{ display: grid; gap: 12px; \}/)
  assert.doesNotMatch(src, /overflow-x:\s*auto/)
  assert.match(src, /\.tabs \{ display: flex; flex-wrap: wrap;/)
})

test('photo keeps the upload call, the extra fields, and a narrow slide grid', () => {
  assert.match(src, /accept="image\/jpeg,image\/png,image\/webp,image\/gif,\.jpg,\.jpeg,\.png,\.webp,\.gif"/)
  assert.match(src, /api\.post\('\/uploads\/admin\/gallery', form\)/)
  assert.match(src, /Выбрать файл/)
  assert.match(src, /JPEG, PNG, WebP, GIF до 8 МБ/)
  assert.match(src, /Загружаем…/)
  assert.match(src, />Опубликовать</)
  assert.match(src, /Текст кнопки/)
  assert.match(src, /Порядок в карусели/)
  assert.match(src, /Альбом ВК/)
  assert.match(src, /Сохранить ссылку ВК/)
  assert.match(src, /Слайдов пока нет/)
  assert.match(src, /Убрать этот кадр с сайта\?/)
  assert.match(src, /aria-label="Удалить"/)
  const narrow = containerBlock()
  assert.match(narrow, /grid-template-columns: 1fr 1fr/)
  assert.match(narrow, /aspect-ratio: 4 \/ 3/)
  assert.doesNotMatch(src, /grid-template-columns:\s*repeat\(4/)
})
