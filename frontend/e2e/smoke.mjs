// Automatic browser test of the whole app: clicks through every page and feature in headless Chrome
// and reports anything that goes wrong.
//
//   node frontend/e2e/smoke.mjs [baseUrl] [chessComUsername]
//   (defaults: http://localhost:8081 and edward_nova; the app must be running, with some games stored)
//
// What counts as a failure:
//   - a step that throws or times out (something expected didn't appear or didn't work)
//   - a JavaScript error in the page (uncaught exception or console.error)
//   - a server call (/api/...) answering 4xx/5xx, except the ones a step expects
//   - the page scrolling sideways, or (on the board pages, at 1440×900) scrolling at all
//
// It leaves a little data behind (it's a real app): three short games vs the "Pawnie" bot, one
// "White vs Black" game from the analysis board's Review, and an account named e2e_… . Run it against
// a test copy of the database, or delete those afterwards.
//
// No test libraries: Chrome's DevTools protocol over a WebSocket (Node 22 has WebSocket built in).
// Exit code 0 = everything passed, 1 = something failed (the list is printed at the end).

import { spawn } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const BASE = process.argv[2] ?? 'http://localhost:8081'
const PLAYER = process.argv[3] ?? 'edward_nova'
const PORT = 9400 + Math.floor(Math.random() * 400)
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

// ---------------------------------------------------------------- Chrome + DevTools protocol
const profile = mkdtempSync(join(tmpdir(), 'chess-e2e-'))
const chrome = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--window-size=1440,900', '--hide-scrollbars', '--no-first-run', 'about:blank'], { stdio: 'ignore' })
let targets
for (let i = 0; i < 50 && !targets; i++) {
  try { targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json() } catch { await wait(200) }
}
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl)
await new Promise((r) => ws.addEventListener('open', r))
let nextId = 0
const pending = new Map()
const problems = []          // problems seen while the current step runs
let allowStatus = []         // [status, urlPart] pairs the current step expects
ws.addEventListener('message', (e) => {
  const msg = JSON.parse(e.data)
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); return }
  const p = msg.params
  if (msg.method === 'Runtime.exceptionThrown') problems.push(`JS error: ${p.exceptionDetails.exception?.description ?? p.exceptionDetails.text}`)
  if (msg.method === 'Runtime.consoleAPICalled' && p.type === 'error') {
    problems.push(`console.error: ${p.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 200)}`)
  }
  if (msg.method === 'Network.responseReceived' && p.response.url.includes('/api/') && p.response.status >= 400) {
    const { status, url } = p.response
    if (!allowStatus.some(([s, part]) => s === status && url.includes(part))) problems.push(`HTTP ${status} ${url.replace(BASE, '')}`)
  }
})
const send = (method, params = {}) => new Promise((r) => { const n = ++nextId; pending.set(n, r); ws.send(JSON.stringify({ id: n, method, params })) })
/** Runs JavaScript in the page and returns its (JSON) value; throws on an exception. */
async function js(expression) {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
  if (r.result?.exceptionDetails) throw new Error(`in page: ${r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text}`)
  return r.result?.result?.value
}
await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable')
await send('Network.setCacheDisabled', { cacheDisabled: true })
async function viewport(width, height) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 700 })
}
await viewport(1440, 900)

// ---------------------------------------------------------------- helpers used by the steps
async function go(path) {
  await send('Page.navigate', { url: BASE + path })
  await waitFor(`document.readyState === 'complete' && !!document.querySelector('#root > *')`, 10000, `page ${path} to load`)
  await wait(600)
}
/** Waits until the expression is truthy (checked every 150 ms). */
async function waitFor(expression, timeout = 8000, what = expression) {
  const end = Date.now() + timeout
  while (Date.now() < end) {
    try { if (await js(expression)) return } catch { /* not there yet */ }
    await wait(150)
  }
  throw new Error(`timed out waiting for ${what}`)
}
const q = (s) => JSON.stringify(s)
/** Clicks the first element matching the selector whose text contains `text` (or just the first match). */
async function click(selector, text = '') {
  const ok = await js(`(() => { const el = [...document.querySelectorAll(${q(selector)})].find(e => e.innerText.includes(${q(text)}));
    if (!el) return false; el.scrollIntoView({ block: 'center' }); el.click(); return true })()`)
  if (!ok) throw new Error(`nothing to click: ${selector} "${text}"`)
  await wait(250)
}
const text = (selector) => js(`[...document.querySelectorAll(${q(selector)})].map(e => e.innerText).join(' | ')`)
const count = (selector) => js(`document.querySelectorAll(${q(selector)}).length`)
/** Moves a piece by tapping its square and then the target (like a person on a phone). */
async function move(board, from, to) {
  await js(`(async () => { const s = x => document.getElementById(${q(board)} + '-square-' + x);
    s(${q(from)}).click(); await new Promise(r => setTimeout(r, 150)); s(${q(to)}).click(); })()`)
  await wait(400)
}
const keys = (key, times = 1) => js(`(async () => { for (let i = 0; i < ${times}; i++) {
  window.dispatchEvent(new KeyboardEvent('keydown', { key: ${q(key)} })); await new Promise(r => setTimeout(r, 30)) } })()`)
async function hover(selector, index = 0) {
  const [x, y] = await js(`(() => { const r = document.querySelectorAll(${q(selector)})[${index}].getBoundingClientRect(); return [r.x + 30, r.y + r.height / 2] })()`)
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
  await wait(300)
}
function expect(condition, message) { if (!condition) throw new Error(message) }
/** The page must never scroll sideways; board pages on a laptop screen must not scroll at all. */
async function fits(noVerticalScroll) {
  const [sw, iw, sh, ih, ms, mc] = await js(`(() => { const m = document.querySelector('main');
    return [document.documentElement.scrollWidth, innerWidth, document.documentElement.scrollHeight, innerHeight, m.scrollHeight, m.clientHeight] })()`)
  expect(sw <= iw + 1, `page scrolls sideways (${sw} > ${iw})`)
  if (iw > 700) expect(sh <= ih + 2, `the window scrolls (${sh} > ${ih})`)   // never on a computer screen
  if (noVerticalScroll) expect(ms <= mc + 2, `the page area scrolls (${ms} > ${mc})`)
}

// ---------------------------------------------------------------- the test run
const results = []
async function step(name, fn, allow = []) {
  problems.length = 0
  allowStatus = allow
  let error = null
  try { await fn() } catch (e) { error = e.message }
  await wait(300)   // late errors from this step
  const issues = [...(error ? [error] : []), ...problems]
  results.push({ name, issues })
  console.log(`${issues.length ? '✗' : '✓'} ${name}${issues.length ? '\n    ' + issues.join('\n    ') : ''}`)
}

const games = await (await fetch(`${BASE}/api/players/${PLAYER}/games?size=5`)).json()
const gameId = games.content?.[0]?.id

await step('My games: list loads', async () => {
  await go(`/?user=${PLAYER}`)
  await waitFor(`document.querySelectorAll('.game-row').length > 0`, 10000, 'game rows')
  await fits(false)
})

await step('Sidebar: sub-menu opens on hover and its link opens the right tab', async () => {
  await hover('.nav-section', 3)   // Learn
  expect((await text('.nav-section:nth-child(4) .flyout')).includes('Repertoire'), 'Learn sub-menu not shown')
  await click('.nav-section:nth-child(4) .flyout-item', 'Repertoire')
  await waitFor(`location.search.includes('tab=repertoire')`, 4000, 'repertoire link')
  expect((await text('.openings-head .seg.active')).includes('Repertoire'), 'Repertoire tab not active')
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 900, y: 600 })
})

await step('Game review: moves, explain, arrows, graph, fits the screen', async () => {
  expect(gameId, 'no stored game to review')
  await go(`/games/${gameId}`)
  await waitFor(`document.querySelectorAll('#game-board-board [data-square], [id^="game-board-square-"]').length >= 64`, 8000, 'the board')
  await keys('ArrowRight', 8)
  await wait(500)
  expect((await text('.ply-counter')).includes('Move 8'), `didn't step to move 8: ${await text('.ply-counter')}`)
  if (await count('.graph-box')) {
    await click('.graph-toggle', 'Hide graph'); expect(!(await count('.graph-box')), 'graph not hidden')
    await click('.graph-toggle', 'Show graph'); expect(await count('.graph-box'), 'graph not shown again')
  }
  if (await count('.coach-actions .btn')) {
    await click('.coach-actions .btn', 'Explain')
    await waitFor(`!!document.querySelector('.explain') || /Looking ahead|left/.test(document.querySelector('.bubble')?.innerText ?? '')`, 25000, 'the explanation')
    await click('.coach-actions .btn', 'Explain')   // off again
  }
  await keys('End'); await keys('Home')
  await fits(true)
})

await step('Analysis board: menu, new board, a move, tabs, ⋯ menu', async () => {
  await go('/analyze')
  await click('.analysis-menu button, button', 'New Analysis')
  await waitFor(`!!document.getElementById('opening-board-square-e2')`, 6000, 'the analysis board')
  await move('opening-board', 'e2', 'e4')
  await waitFor(`document.querySelector('.analysis-panel')?.innerText.includes('e4')`, 5000, 'e4 in the moves')
  for (const tab of ['Games', 'Explore', 'Analysis']) await click('.analysis-panel .panel-tab', tab)
  await click('.more > button, .footer-btn', '⋯')
  expect((await text('.more-menu')).includes('Copy FEN'), '⋯ menu not open')
  await js(`document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); true`)
  await fits(true)
})

await step('Analysis board: game search, position editor, saved analyses (guest)', async () => {
  await go('/analyze?view=search')
  await waitFor(`/game|result|search/i.test(document.querySelector('.side-column')?.innerText ?? '')`, 6000, 'search panel')
  await go('/analyze?view=setup')
  await waitFor(`!!document.getElementById('editor-board-square-e1')`, 6000, 'position editor')
  await go('/analyze?view=saved')
  await waitFor(`/account|log in|sign up/i.test(document.body.innerText)`, 6000, 'account-needed message')
}, [[401, '/api/'], [403, '/api/']])

await step('Openings: explorer book moves, games tab, other tabs', async () => {
  await go('/openings')
  await waitFor(`document.querySelectorAll('.continuation').length > 0`, 8000, 'book moves')
  await click('.continuation', 'e4')
  await waitFor(`document.querySelector('.opening-name')?.innerText.includes("King's Pawn")`, 5000, 'opening name after e4')
  await click('.panel-tab', 'Games')
  await wait(800)
  await click('.panel-tab', 'Book moves')
  await fits(true)
  for (const tab of ['Practise', 'Repertoire', 'From my games']) await click('.openings-head .seg', tab)
}, [[401, '/api/repertoire']])

await step('Openings: practise a line as White from the explorer', async () => {
  await go('/openings')
  await waitFor(`document.querySelectorAll('.continuation').length > 0`, 8000, 'book moves')
  await click('.continuation', 'e4')
  await waitFor(`[...document.querySelectorAll('.continuation')].some(c => c.innerText.includes('e5'))`, 5000, '1... e5 in the book')
  await click('.continuation', 'e5')
  await click('.btn', 'Practise as White')
  await waitFor(`!!document.getElementById('practice-board-square-e2')`, 6000, 'the practice board')
  await move('practice-board', 'e2', 'e4')
  await waitFor(`/e5|correct|right|well done|✓/i.test(document.querySelector('.side-column')?.innerText ?? '')`, 8000, 'the app to answer')
}, [[401, '/api/repertoire']])

await step('Analysis board: Review turns the moves into a reviewed game', async () => {
  await go('/analyze')
  await click('.analysis-menu button, button', 'New Analysis')
  await waitFor(`!!document.getElementById('opening-board-square-e2')`, 6000, 'the board')
  await move('opening-board', 'e2', 'e4')
  await waitFor(`document.querySelector('.analysis-panel')?.innerText.includes('e4')`, 5000, 'e4')
  await move('opening-board', 'e7', 'e5')
  await waitFor(`document.querySelector('.analysis-panel')?.innerText.includes('e5')`, 5000, 'e5')
  await click('.footer-btn', 'Review')
  await waitFor(`location.pathname.startsWith('/games/')`, 8000, 'the review to open')
  await waitFor(`/Analysing|Move|review/i.test(document.querySelector('.game-panel')?.innerText ?? '')`, 8000, 'the review panel')
})

await step('Play: a finished (mate) position gives a clear message, not an error', async () => {
  const mate = 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3'
  await go(`/play?fen=${encodeURIComponent(mate)}`)
  await click('.practice-pane .btn', 'Play this position')
  await waitFor(`/already over/.test(document.querySelector('.practice-pane')?.innerText ?? '')`, 5000, 'the "game is over" message')
})

await step('Play: a game vs the weakest bot, look back, resign, saved, analyse', async () => {
  await go('/play')
  await click('.bot-card', 'Pawnie')
  await click('.btn', 'Start game')
  await waitFor(`!!document.getElementById('play-board-square-e2')`, 5000, 'the play board')
  for (const [a, b] of [['a2', 'a3'], ['h2', 'h3']]) {
    await waitFor(`!document.querySelector('.player-strip .spinner')`, 15000, 'the bot to move')
    await move('play-board', a, b)
    await waitFor(`document.querySelectorAll('.move-list .move').length >= ${a === 'a2' ? 2 : 4}`, 15000, 'the bot reply')
  }
  expect(!(await count('.eval-bar')), 'evaluation bar shown while playing')
  await click('.nav-btn[aria-label="Previous move"]')
  expect(await count('.back-to-game'), 'no "back to the game" while looking back')
  await click('.back-to-game')
  await click('.panel-links button', 'Resign')
  await waitFor(`document.body.innerText.includes('Saved to your bot games')`, 8000, 'the game to be saved')
  const over = await text('.game-over')
  expect(/Game Review/.test(over) && /New game/.test(over) && /Rematch/.test(over), `game-over box: ${over}`)
  await fits(true)
  await click('.over-row .btn', 'New game')
  expect(await count('.bot-grid'), 'New game did not open the setup')
  await click('.back-link')
  expect(await count('.game-over'), 'Back to the game did not return')
  await click('.review-btn')
  await waitFor(`location.pathname.startsWith('/games/')`, 6000, 'the review to open')
})

await step('Play: assisted game: hint and take back, no evaluation bar', async () => {
  await go('/play?assisted=1')
  await click('.bot-card', 'Pawnie')
  await click('.btn', 'Start game')
  await waitFor(`!!document.getElementById('play-board-square-e2')`, 5000, 'the board')
  expect(!(await count('.eval-bar')), 'evaluation bar shown in an assisted game')
  await click('.panel-links button', 'Hint')
  await waitFor(`/Hint: /.test(document.querySelector('.panel-links')?.innerText ?? '')`, 15000, 'the hint')
  await move('play-board', 'e2', 'e4')
  await waitFor(`document.querySelectorAll('.move-list .move').length >= 2`, 15000, 'the bot reply')
  await click('.panel-links button', 'Take back')
  await waitFor(`document.querySelectorAll('.move-list .move').length === 0`, 4000, 'the take back')
  await click('.panel-links button', 'Resign')
})

await step('Play: learn an opening (Italian Game as White) stays in book', async () => {
  await go('/play?mode=opening')
  await click('.practice-item', 'Italian Game')
  await waitFor(`!!document.querySelector('.trainer-status')`, 6000, 'the trainer')
  const moves = [['e2', 'e4'], ['g1', 'f3'], ['f1', 'c4']]
  for (let i = 0; i < moves.length; i++) {
    await waitFor(`!document.querySelector('.player-strip .spinner')`, 15000, 'the bot')
    await move('play-board', ...moves[i])
    await waitFor(`document.querySelectorAll('.move-list .move').length >= ${2 * (i + 1)}`, 15000, `the bot's book reply ${i + 1}`)
  }
  const status = await text('.trainer-status')
  expect(/Italian|Giuoco|Two Knights|Hungarian|Paris|in book|lines end/.test(status) && !/left the book/.test(status), `trainer status: ${status}`)
  await click('.panel-links button', 'Resign')
})

await step('Play: from a position, playing the side NOT to move (bot moves first)', async () => {
  const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3'
  await go(`/play?fen=${encodeURIComponent(fen)}&side=BLACK`)
  await click('.practice-pane .btn', 'Play this position')
  await waitFor(`document.querySelectorAll('.move-list .move').length >= 1`, 15000, 'the bot to move first')
  await click('.panel-links button', 'Resign')
})

await step('Play: my mistakes and an endgame drill', async () => {
  await go('/play?mode=mistakes')
  await waitFor(`!!document.querySelector('.practice-pane, .practice-list') || /No mistakes/.test(document.body.innerText)`, 8000, 'mistakes list')
  await go('/play?mode=endgames')
  await click('.practice-item', 'Queen vs king')
  await waitFor(`!!document.getElementById('play-board-square-h1')`, 5000, 'the drill')
  expect(!(await count('.eval-bar')), 'evaluation bar shown in a drill')
  await move('play-board', 'h1', 'h5')
  await waitFor(`document.querySelectorAll('.move-list .move').length >= 2`, 15000, 'the bot reply')
  await click('.panel-links button', 'Resign')
})

await step('Puzzles: a puzzle loads, show solution', async () => {
  await go('/puzzles')
  await waitFor(`!!document.getElementById('puzzle-board-square-e1') || /No puzzles|all done|Nothing due/i.test(document.body.innerText)`, 8000, 'a puzzle')
  if (await count('.btn')) { try { await click('.btn', 'Show solution') } catch { /* none due */ } }
  await fits(true)
})

await step('Stats and Import pages', async () => {
  await go(`/stats?user=${PLAYER}`)
  await waitFor(`document.body.innerText.includes('Games')`, 8000, 'stats')
  await fits(false)
  await go('/import')
  await fits(false)
})

await step('Settings: tabs, a layout change, reset', async () => {
  await go('/')
  await click('.settings-btn')
  for (const tab of ['Colours', 'Board', 'Layout', 'General']) await click('.picker-tab', tab)
  await click('.picker-tab', 'Layout')
  await click('.look-row .seg', 'Top bar')
  expect((await js(`document.documentElement.dataset.layout`)) === 'topbar', 'layout did not change')
  await click('.picker-tab', 'General')
  await click('.settings-row .btn', 'Reset')
  expect((await js(`document.documentElement.dataset.layout`)) === 'sidebar', 'reset did not restore the sidebar')
  expect((await js(`document.documentElement.dataset.theme`)) === 'nordic', 'reset did not restore Nordic')
  await js(`document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); true`)
})

const testUser = `e2e_${Date.now().toString(36)}`
await step('Accounts: sign up, name shown, log out', async () => {
  await go('/login')
  await click('.auth-tabs .seg', 'Sign up')
  await js(`(() => { const inputs = document.querySelectorAll('.auth-form input');
    const set = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) };
    set(inputs[0], ${q(testUser)}); set(inputs[1], 'correct-horse-9'); return true })()`)
  await click('.auth-form .btn', 'Create account')
  await waitFor(`document.querySelector('.account')?.innerText.includes(${q(testUser)})`, 6000, 'the name in the menu')
  await click('.settings-btn')
  await click('.settings-row .btn', 'Log out')
  await waitFor(`document.querySelector('.account')?.innerText.includes('Log in')`, 6000, 'logged out')
}, [[401, '/api/auth'], [403, '/api/']])

await step('Other layouts (top bar, hidden menu): pages still fit', async () => {
  for (const layout of ['topbar', 'focus']) {
    await go('/')
    await js(`localStorage.setItem('look', JSON.stringify({ layout: ${q(layout)} })); true`)
    for (const path of [`/games/${gameId}`, '/analyze', '/openings']) {
      await go(path)
      expect((await js(`document.documentElement.dataset.layout`)) === layout, `${layout} not applied`)
      try { await fits(true) } catch (e) { throw new Error(`${layout} ${path}: ${e.message}`) }
    }
    if (layout === 'focus') {
      await click('.menu-fab')
      expect(await js(`getComputedStyle(document.querySelector('.topbar')).display !== 'none'`), 'hidden menu does not open')
      await click('.menu-fab')
    }
  }
  await js(`localStorage.removeItem('look'); true`)
})

await step('Phone (390 px): no page scrolls sideways', async () => {
  await viewport(390, 844)
  for (const path of [`/?user=${PLAYER}`, `/games/${gameId}`, '/analyze', '/openings', '/play', '/puzzles', `/stats?user=${PLAYER}`]) {
    await go(path)
    try { await fits(false) } catch (e) { throw new Error(`${path}: ${e.message}`) }
  }
  await viewport(1440, 900)
})

// ---------------------------------------------------------------- report
ws.close()
chrome.kill()
const failed = results.filter((r) => r.issues.length)
console.log(`\n${results.length - failed.length}/${results.length} steps passed${failed.length ? `; failed: ${failed.map((r) => r.name).join('; ')}` : ''}`)
console.log(`(created test account: ${testUser})`)
process.exit(failed.length ? 1 : 0)
