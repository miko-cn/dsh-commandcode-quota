// Local smoke test for the Client half: a tiny hook-aware renderer loads
// client.js with stubbed browser globals, paints the settings page and the
// floating widget, and checks the rendered text. Not part of the bundle.
const Fragment = Symbol('Fragment')
const errors = []

let currentCtx = null
const instances = new Map()

const React = {
  Fragment,
  createElement(type, props, ...children) {
    return { type, props: { ...(props || {}), children: children.flat() } }
  },
  useState(initial) {
    const ctx = currentCtx
    const index = ctx.index++
    const key = `state:${ctx.id}:${index}`
    if (!instances.has(key)) instances.set(key, typeof initial === 'function' ? initial() : initial)
    const setter = (next) => {
      const value = typeof next === 'function' ? next(instances.get(key)) : next
      instances.set(key, value)
    }
    return [instances.get(key), setter]
  },
  useEffect(fn) {
    const ctx = currentCtx
    ctx.index += 1
    ctx.effects.push(fn)
  },
  useRef(initial) {
    const ctx = currentCtx
    const index = ctx.index++
    const key = `ref:${ctx.id}:${index}`
    if (!instances.has(key)) instances.set(key, { current: initial })
    return instances.get(key)
  },
}

const created = []
const portals = []
const storage = new Map()
const documentStub = {
  visibilityState: 'visible',
  addEventListener() {},
  removeEventListener() {},
  getElementById: () => null,
  createElement: () => {
    const node = { id: '', textContent: '', remove() {} }
    created.push(node)
    return node
  },
  head: { appendChild() {} },
  body: { tag: 'body' },
}

// The capsule is portaled to document.body so it escapes the host shell's
// `shell.overlay` stacking context (that layer is z-index:20). Record the
// portals and flatten their children so the tree stays paintable below.
const ReactDOM = {
  createPortal(children, container) {
    portals.push(container)
    return { type: Fragment, props: { children } }
  },
}

const sampleReport = {
  ok: true,
  fetchedAt: new Date().toISOString(),
  keySource: 'test',
  account: { userName: 'demo', name: 'Demo User', email: 'x@example.com' },
  org: null,
  plan: { id: 'individual-goat', name: 'GOAT', credits: 70, fiveHourCap: 14, weeklyCap: 35, source: 'detected', known: true },
  credits: { remaining: 68.17, used: 1.83, purchased: 0, free: 0, total: 70, percent: 2.6, belowThreshold: false },
  windows: {
    limited: true,
    fiveHour: { used: 0.75, cap: 14, exceeded: false, resetAt: Date.now() + 3600000, percent: 5.3 },
    weekly: { used: 1.83, cap: 35, exceeded: false, resetAt: Date.now() + 86400000, percent: 5.2 },
  },
  summary: {
    count: 2261,
    successRate: 100,
    cost: 1.81,
    tokensIn: 230280561,
    tokensOut: 1177496,
    tokens: 231458057,
    avgCost: 0.0008,
    // Relative to now so the elapsed-time tick stays mid-cycle whenever the
    // suite runs; a fixed date silently ages past the ahead-of-clock checks.
    periodStart: new Date(Date.now() - 10 * 86400000).toISOString(),
    periodEnd: new Date(Date.now() + 20 * 86400000).toISOString(),
    periodBasis: 'billing-period',
    failed: 0,
  },
  subscription: { status: 'active', cancelAtPeriodEnd: false },
  failures: [],
}
const sampleKey = {
  ok: true,
  configured: true,
  source: 'credential COMMAND_CODE_API_KEY',
  writable: true,
  candidates: [{ name: 'COMMAND_CODE_API_KEY', configured: true, source: 'credential COMMAND_CODE_API_KEY', writable: true }],
  storedName: 'COMMAND_CODE_API_KEY',
  configKey: false,
}

let fetchCalls = 0
let reportMode = 'no-key'
const requests = []
globalThis.fetch = async (url, options) => {
  fetchCalls += 1
  requests.push({ url: String(url), method: (options && options.method) || 'GET' })
  const target = String(url)
  if (target.includes('/api/key')) return { ok: true, status: 200, json: async () => sampleKey }
  if (reportMode === 'no-key') return { ok: true, status: 200, json: async () => ({ ok: false, code: 'no-key', error: 'no key' }) }
  return { ok: true, status: 200, json: async () => sampleReport }
}

let loaded = null
globalThis.window = {
  __ModuleLoader__: { load(entry) { loaded = entry } },
  innerWidth: 1200,
  innerHeight: 800,
  addEventListener() {},
  removeEventListener() {},
  localStorage: {
    getItem: (key) => (storage.has(key) ? storage.get(key) : null),
    setItem: (key, value) => storage.set(key, value),
  },
}
globalThis.document = documentStub

await import(new URL('../client.js', import.meta.url).href)
if (!loaded || loaded.id !== '@yumiku/dsh-commandcode-quota') throw new Error('module did not register with the expected id')

const registrations = []
const ctx = {
  locale: {
    register() {
      return () => {}
    },
    bind() {
      return (key) => key
    },
  },
  slots: {
    inject(_key, callback) { callback() },
    register(options, component) { registrations.push({ options, component }) },
  },
  effect(fn) { fn() },
}
const mod = loaded.factory((name) => {
  if (name === 'react') return React
  if (name === 'react-dom') return ReactDOM
  throw new Error(`unexpected require(${name})`)
})
mod.apply(ctx)

const slots = registrations.map((r) => `${r.options.name}#${r.options.id}`)
console.log('registered slots:', slots)
for (const expected of ['settings.section#commandcode-quota', 'settings.section.icon#commandcode-quota', 'shell.overlay#commandcode-quota-float']) {
  if (!slots.includes(expected)) throw new Error(`missing slot ${expected}`)
}
console.log('styles injected:', created.length === 1 && created[0].id === 'dcq-style')

const settings = registrations.find((r) => r.options.name === 'settings.section').component
const floating = registrations.find((r) => r.options.name === 'shell.overlay').component

// ---- paint helpers: hook-aware expansion of a React element tree ----
// Rect reported by the stub capsule ref; tests move it to check popover placement.
let capsuleRect = { left: 900, top: 740, bottom: 774, right: 1060, width: 160, height: 34 }
// Size reported by the stub capsule ref; tests change it to mimic mini <-> normal.
let capsuleSize = { w: 160, h: 34 }
function expand(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return null
  if (typeof node === 'string' || typeof node === 'number') return { text: String(node) }
  if (Array.isArray(node)) return { children: node.map(expand).filter(Boolean) }
  const { type, props } = node
  if (type === Fragment) return { children: [].concat(props.children || []).map(expand).filter(Boolean) }
  if (typeof type === 'function') {
    const componentCtx = { id: type.name || 'anon', index: 0, effects: [] }
    const previous = currentCtx
    currentCtx = componentCtx
    let out
    try {
      out = type(props)
    } catch (error) {
      errors.push(error)
      throw error
    } finally {
      currentCtx = previous
    }
    for (const effect of componentCtx.effects) {
      try {
        effect()
      } catch (error) {
        errors.push(error)
        throw error
      }
    }
    return expand(out)
  }
  if (typeof type === 'string') {
    if (props && props.ref && typeof props.ref === 'object') {
      props.ref.current = {
        offsetWidth: capsuleSize.w,
        offsetHeight: capsuleSize.h,
        getBoundingClientRect: () => ({ ...capsuleRect }),
      }
    }
    return { tag: type, props, children: [].concat(props.children || []).map(expand).filter(Boolean) }
  }
  return null
}

function paint(component) {
  return expand({ type: component, props: {} })
}

function collectText(tree) {
  if (!tree) return ''
  if (tree.text !== undefined) return tree.text
  return (tree.children || []).map(collectText).join(' ')
}

function findNodes(tree, predicate, found = []) {
  if (!tree) return found
  if (tree.tag && predicate(tree)) found.push(tree)
  for (const child of tree.children || []) findNodes(child, predicate, found)
  return found
}

// ---- first run: with no key, the popover must offer the field itself ----
// The old empty state said "enter one below" while the popover had no field
// below it; a new user could not tell where the key went.
const clickEvent = { button: 0, clientX: 10, clientY: 10, pointerId: 1, currentTarget: { setPointerCapture() {}, releasePointerCapture() {} } }
paint(floating)
await new Promise((resolve) => setTimeout(resolve, 30))
let firstRunTree = paint(floating)
const firstRunCapsule = findNodes(firstRunTree, (node) => node.props && node.props.className === 'dcq-float')[0]
if (!firstRunCapsule) throw new Error('capsule did not paint on the no-key path')
firstRunCapsule.props.onPointerDown(clickEvent)
firstRunCapsule.props.onPointerUp(clickEvent)
await new Promise((resolve) => setTimeout(resolve, 30))
firstRunTree = paint(floating)
const firstRunText = collectText(firstRunTree)
if (!firstRunText.includes('还没配置 Command Code API key')) throw new Error('no-key popover did not explain the missing key')
if (!firstRunText.includes('设置 → Command Code')) throw new Error('no-key popover does not point at Settings')
const firstRunInput = findNodes(firstRunTree, (node) => node.tag === 'input' && node.props && node.props.className === 'dcq-input')[0]
if (!firstRunInput) throw new Error('no-key popover has no key field')

// Fill the field in the popover and save: the POST must happen, and the report
// must load afterwards, so the first-run flow really is self-service.
firstRunInput.props.onChange({ target: { value: 'test_key_1234567890' } })
await new Promise((resolve) => setTimeout(resolve, 40))
const filledTree = paint(floating)
const saveKeyButton = findNodes(
  filledTree,
  (node) => node.tag === 'button' && node.props && String(node.props.className || '').includes('dcq-btn-primary'),
)[0]
if (!saveKeyButton) throw new Error('no-key popover has no save button')
reportMode = 'report'
saveKeyButton.props.onClick()
await new Promise((resolve) => setTimeout(resolve, 80))
const savedTree = paint(floating)
const savedText = collectText(savedTree)
if (!savedText.includes('套餐额度')) throw new Error('saving the key from the popover did not load the report')
if (!requests.some((entry) => entry.method === 'POST' && entry.url.includes('/api/key'))) {
  throw new Error('the popover save did not POST to /api/key')
}
const savedCapsule = findNodes(savedTree, (node) => node.props && node.props.className === 'dcq-float')[0]
savedCapsule.props.onPointerDown(clickEvent)
savedCapsule.props.onPointerUp(clickEvent)
await new Promise((resolve) => setTimeout(resolve, 30))

// Settings page: mount, let the effects' fetches settle, repaint.
paint(settings)
await new Promise((resolve) => setTimeout(resolve, 60))
const settingsTree = paint(settings)
const settingsText = collectText(settingsTree)
console.log('settings text:', settingsText)
for (const expected of ['套餐额度', 'GOAT', '68.17', '2.3K', '100%', '$1.81', '230.3M', '用量窗口', 'API key', '浮窗', '在 GitHub 上 Star', '自动刷新间隔']) {
  if (!settingsText.includes(expected)) throw new Error(`settings page is missing ${expected}`)
}
// The same bar carries usage and cycle time: an elapsed band plus a tick at
// the elapsed fraction, on the credit bar and both window bars.
const timeTicks = findNodes(settingsTree, (node) => node.props && node.props.className === 'dcq-bar-time')
if (timeTicks.length < 3) throw new Error(`expected time ticks on the credit bar and both windows, got ${timeTicks.length}`)
for (const tick of timeTicks) {
  const left = parseFloat(String(tick.props.style && tick.props.style.left))
  if (!(left >= 0 && left <= 100)) throw new Error(`time tick out of range: ${left}`)
}
if (!findNodes(settingsTree, (node) => node.props && node.props.className === 'dcq-bar-elapsed').length) {
  throw new Error('elapsed band not rendered')
}

// A window right after a rollover can arrive without `resetAt`. The row must
// keep its reset line (a dash) instead of collapsing, so an empty window does
// not look like missing data.
const savedResetAt = sampleReport.windows.fiveHour.resetAt
sampleReport.windows.fiveHour.resetAt = null
const rolledTree = paint(settings)
const rolledText = collectText(rolledTree)
if (!rolledText.includes('重置 —')) throw new Error('a window without resetAt dropped its reset line instead of showing a dash')
if (!rolledText.includes('0.75 / 14')) throw new Error('a window without resetAt lost its usage numbers')
sampleReport.windows.fiveHour.resetAt = savedResetAt

// Ahead of the clock: the fill takes the softer warn tone and the tick turns
// red, so "spending faster than time" is visible without reading numbers.
sampleReport.credits.percent = 80
const hotTree = paint(settings)
const hotFill = findNodes(hotTree, (node) => node.props && node.props.className === 'dcq-bar-fill' && node.props['data-tone'] === 'warn')[0]
if (!hotFill) throw new Error('an 80% fill did not switch to the warn tone')
const hotTick = findNodes(hotTree, (node) => node.props && node.props.className === 'dcq-bar-time' && node.props['data-ahead'] === '1')[0]
if (!hotTick) throw new Error('a fill ahead of the tick did not turn the tick red')
sampleReport.credits.percent = 2.6

const starButton = findNodes(settingsTree, (node) => node.props && node.props.className === 'dcq-star-btn')[0]
if (!starButton) throw new Error('star card button not found')
if (starButton.props.href !== 'https://github.com/miko-cn/dsh-commandcode-quota') throw new Error(`star card links to ${starButton.props.href}`)

// Widget card: a DSH-shaped switch for visibility and a slider for the
// capsule's background refresh interval in whole minutes (1..30).
// It sits right under the account card, above the credit numbers, so the mini
// capsule is the first thing a reader sees rather than the last.
const settingsTextFlat = collectText(settingsTree)
const miniAt = settingsTextFlat.indexOf('紧凑胶囊')
const creditAt = settingsTextFlat.indexOf('套餐额度')
if (miniAt === -1) throw new Error('mini capsule row not rendered')
if (creditAt === -1) throw new Error('credits section not rendered')
if (!(miniAt < creditAt)) throw new Error(`floating-widget card should precede the credits card (mini at ${miniAt}, credits at ${creditAt})`)
if (!settingsTextFlat.includes('NEW')) throw new Error('the floating-widget card is missing its NEW badge')
if (!settingsTextFlat.includes('只留图标和 5 小时 / 每周两条进度条')) throw new Error('mini capsule hint should stay visible even while mini mode is off')
const widgetToggle = findNodes(settingsTree, (node) => node.tag === 'button' && node.props && node.props.className === 'dcq-toggle')[0]
if (!widgetToggle) throw new Error('floating-widget toggle not found')
if (widgetToggle.props['aria-checked'] !== 'true') throw new Error('floating-widget toggle should start on')
const refreshRange = findNodes(settingsTree, (node) => node.tag === 'input' && node.props && node.props.className === 'dcq-range')[0]
if (!refreshRange) throw new Error('refresh-interval slider not found')
if (String(refreshRange.props.value) !== '5') throw new Error(`refresh slider starts at ${refreshRange.props.value}, expected 5`)
if (String(refreshRange.props.min) !== '1' || String(refreshRange.props.max) !== '10') throw new Error(`refresh slider range is ${refreshRange.props.min}..${refreshRange.props.max}, expected 1..10`)
refreshRange.props.onChange({ target: { value: '10' } })
const settingsTree2 = paint(settings)
const range2 = findNodes(settingsTree2, (node) => node.tag === 'input' && node.props && node.props.className === 'dcq-range')[0]
if (String(range2.props.value) !== '10') throw new Error(`refresh slider did not take 10, got ${range2.props.value}`)

// Floating widget: the mount effect places it, the second paint renders the pill.
paint(floating)
await new Promise((resolve) => setTimeout(resolve, 30))
const floatTree = paint(floating)
const floatText = collectText(floatTree)
console.log('capsule text:', floatText)
for (const expected of ['5h', 'W', '5%']) {
  if (!floatText.includes(expected)) throw new Error(`capsule is missing ${expected}`)
}
// The capsule bars carry the same cycle-time tick as the panel bars.
const capsuleTicks = findNodes(floatTree, (node) => node.props && node.props.className === 'dcq-float-time')
if (capsuleTicks.length !== 2) throw new Error(`expected time ticks on both capsule bars, got ${capsuleTicks.length}`)

// Compact capsule: a Settings switch swaps the two-row pill for a smaller pill
// that keeps the 5-hour and weekly bars plus the logo and the severity dot —
// only the labels and percentages are gone, and nothing rotates.
const miniToggle = findNodes(paint(settings), (node) => node.props && node.props['data-mini-toggle'] === '1')[0]
if (!miniToggle) throw new Error('compact-capsule switch not found')
if (miniToggle.props['aria-checked'] !== 'false') throw new Error('compact capsule should start off')
miniToggle.props.onClick()
await new Promise((resolve) => setTimeout(resolve, 30))
const miniTree = paint(floating)
const miniPill = findNodes(miniTree, (node) => node.props && node.props.className === 'dcq-float')[0]
if (miniPill.props['data-mini'] !== '1') throw new Error('capsule did not switch to compact mode')
const miniMark = findNodes(miniTree, (node) => node.props && node.props.className === 'dcq-float-mark')[0]
if (!miniMark) throw new Error('compact capsule lost the logo')
const miniLogo = findNodes(miniMark, (node) => node.tag === 'img')[0]
if (!miniLogo) throw new Error('compact capsule logo has no image')
if (Number(miniLogo.props.width) !== 20) throw new Error(`compact capsule logo is ${miniLogo.props.width}px, expected 20px`)
const miniRows = findNodes(miniTree, (node) => node.props && String(node.props.className || '').includes('dcq-float-row'))
if (miniRows.length !== 2) throw new Error(`compact capsule has ${miniRows.length} rows, expected 2`)
if (findNodes(miniTree, (node) => node.props && node.props.className === 'dcq-float-tag').length) {
  throw new Error('compact capsule still renders a gauge label')
}
if (findNodes(miniTree, (node) => node.props && node.props.className === 'dcq-float-pct').length) {
  throw new Error('compact capsule still renders a percentage')
}
const miniTracks = findNodes(miniTree, (node) => node.props && String(node.props.className || '').includes('dcq-float-track'))
if (miniTracks.length !== 2) throw new Error(`compact capsule has ${miniTracks.length} bars, expected 2`)
for (const track of miniTracks) {
  if (!findNodes(track, (node) => node.props && node.props.className === 'dcq-float-fill').length) {
    throw new Error('compact capsule bar has no fill')
  }
}
if (!findNodes(miniTree, (node) => node.props && node.props.className === 'dcq-float-dot').length) {
  throw new Error('compact capsule must render the status dot')
}
if (String(created[0].textContent || '').includes('dcq-float-mini')) {
  throw new Error('compact capsule still carries the rotating-gauge animation class')
}
const miniCss = created[0].textContent || ''
if (!miniCss.includes('[data-mini="1"]')) throw new Error('compact capsule styles are missing')
// Both ends of both rows stay fully rounded, including a 1-3% fill.
if (!miniCss.includes('[data-mini="1"] .dcq-float-fill{border-radius:999px')) {
  throw new Error('compact capsule fills lost their rounded caps')
}
if (!miniCss.includes('[data-mini="1"] .dcq-float-track{') || !miniCss.includes('border-radius:999px')) {
  throw new Error('compact capsule track lost its rounded caps')
}
// A true zero draws no fill at all. The old minimum-width floor left a stub
// that, with no percentage text in compact mode, read as "a little used".
sampleReport.windows.fiveHour.percent = 0
sampleReport.windows.fiveHour.used = 0
const zeroFills = findNodes(paint(floating), (node) => node.props && node.props.className === 'dcq-float-fill')
if (zeroFills.length !== 2) throw new Error(`expected two compact fills, got ${zeroFills.length}`)
if (String(zeroFills[0].props.style.width) !== '0%') {
  throw new Error(`a 0% compact bar fills ${zeroFills[0].props.style.width}, expected 0%`)
}
if (String(zeroFills[1].props.style.width) === '0%') throw new Error('the weekly compact bar lost its fill')
// Sub-1% usage still keeps a visible nub.
sampleReport.windows.fiveHour.percent = 0.4
sampleReport.windows.fiveHour.used = 0.06
const nubFill = findNodes(paint(floating), (node) => node.props && node.props.className === 'dcq-float-fill')[0]
if (String(nubFill.props.style.width) !== '3%') throw new Error(`a 0.4% compact bar fills ${nubFill.props.style.width}, expected a 3% nub`)
sampleReport.windows.fiveHour.percent = 5.3
sampleReport.windows.fiveHour.used = 0.75
miniToggle.props.onClick()
await new Promise((resolve) => setTimeout(resolve, 30))
if (findNodes(paint(floating), (node) => node.props && node.props['data-mini'] === '1').length) {
  throw new Error('capsule did not switch back to the full pill')
}

const capsule = findNodes(floatTree, (node) => node.props && node.props.className === 'dcq-float')[0]
if (!capsule) throw new Error('capsule element not found')

// Threshold tint: the capsule carries the worst gauge's severity — amber from
// 70%, red from 90% — and the stylesheet carries both tints.
const severityCss = created[0].textContent || ''
for (const selector of ['data-severity="warn"', 'data-severity="danger"']) {
  if (!severityCss.includes(selector)) throw new Error(`missing severity style ${selector}`)
}
if (capsule.props['data-severity'] !== 'ok') throw new Error(`capsule starts at severity ${capsule.props['data-severity']}`)
sampleReport.credits.percent = 75
const warnCapsule = findNodes(paint(floating), (node) => node.props && node.props.className === 'dcq-float')[0]
if (warnCapsule.props['data-severity'] !== 'warn') throw new Error(`capsule did not turn amber at 75% (${warnCapsule.props['data-severity']})`)
sampleReport.credits.percent = 95
const dangerCapsule = findNodes(paint(floating), (node) => node.props && node.props.className === 'dcq-float')[0]
if (dangerCapsule.props['data-severity'] !== 'danger') throw new Error(`capsule did not turn red at 95% (${dangerCapsule.props['data-severity']})`)
sampleReport.credits.percent = 2.6

// Regression guard for the stacking-context bug: the shell's `shell.overlay`
// layer is z-index:20, so the capsule must be portaled out to document.body and
// carry a z-index above the app's own layers (its highest are ~1250).
console.log('portal targets:', portals.map((container) => container.tag || 'unknown').join(','))
if (portals.length === 0) throw new Error('capsule was not portaled to document.body')
if (portals.some((container) => container !== documentStub.body)) throw new Error('capsule must portal to document.body, not another container')
const cssText = created[0].textContent || ''
for (const z of [2147483000, 2147483001]) {
  if (!cssText.includes(`z-index:${z}`)) throw new Error(`missing top-layer z-index ${z}`)
}

// Click (pointer down + up without movement) opens the popover.
const fakeEvent = { button: 0, clientX: 10, clientY: 10, pointerId: 1, currentTarget: { setPointerCapture() {}, releasePointerCapture() {} } }
capsule.props.onPointerDown(fakeEvent)
capsule.props.onPointerUp(fakeEvent)
await new Promise((resolve) => setTimeout(resolve, 60))
const popTree = paint(floating)
const popText = collectText(popTree)
console.log('popover text:', popText)
for (const expected of ['在 Studio 打开', '套餐额度', '5 小时']) {
  if (!popText.includes(expected)) throw new Error(`popover is missing ${expected}`)
}
// Popover placement: near the bottom it opens above the pill and anchors by
// its bottom edge; near the top it flips below and anchors by its top edge, so
// a tall panel can never grow back up over the capsule (the old fixed-height
// guess did exactly that).
let popEl = findNodes(popTree, (node) => node.props && node.props.className === 'dcq-pop')[0]
if (!popEl) throw new Error('popover element not found')
if (popEl.props.style.top !== undefined) throw new Error('a bottom-half popover should be anchored by its bottom edge')
if (popEl.props.style.bottom !== 68) throw new Error(`bottom-half popover bottom is ${popEl.props.style.bottom}, expected 68 (8px above the pill)`)
if (popEl.props.style.maxHeight !== 540) throw new Error(`popover maxHeight is ${popEl.props.style.maxHeight}, expected 540`)
capsuleRect = { left: 400, top: 100, bottom: 134, right: 560, width: 160, height: 34 }
popEl = findNodes(paint(floating), (node) => node.props && node.props.className === 'dcq-pop')[0]
if (!popEl) throw new Error('popover element not found in the upper half')
if (popEl.props.style.top !== 142) throw new Error(`upper-half popover top is ${popEl.props.style.top}, expected 142 (8px below the pill)`)
if (popEl.props.style.bottom !== undefined) throw new Error('an upper-half popover must not anchor by its bottom edge')
if (!(popEl.props.style.top >= capsuleRect.bottom)) throw new Error('popover overlaps the capsule')
capsuleRect = { left: 900, top: 740, bottom: 774, right: 1060, width: 160, height: 34 }

// The popover carries a one-line pointer to the mini capsule, and that pointer
// retires itself once mini mode is on (no dismissed flag, no permanent nag).
if (!popText.includes('迷你胶囊')) throw new Error('popover is missing the mini-capsule tip')
const tipToggle = findNodes(paint(settings), (node) => node.props && node.props['data-mini-toggle'] === '1')[0]
if (!tipToggle) throw new Error('compact-capsule switch not found while checking the tip')
tipToggle.props.onClick()
await new Promise((resolve) => setTimeout(resolve, 30))
if (collectText(paint(floating)).includes('迷你胶囊')) throw new Error('mini-capsule tip should disappear once mini mode is on')
tipToggle.props.onClick()
await new Promise((resolve) => setTimeout(resolve, 30))
// The tip can also be dismissed for good: the close button hides it and the
// choice is persisted, so it does not return after a reload.
const tipClose = findNodes(paint(floating), (node) => node.props && node.props.className === 'dcq-tip-close')[0]
if (!tipClose) throw new Error('mini-capsule tip has no dismiss button')
if (tipClose.props['aria-label'] !== '关闭') throw new Error(`tip dismiss should be labelled 关闭, got ${tipClose.props['aria-label']}`)
tipClose.props.onClick()
await new Promise((resolve) => setTimeout(resolve, 30))
if (collectText(paint(floating)).includes('迷你胶囊')) throw new Error('dismissed mini-capsule tip still renders')
if (storage.get('dcq.miniTip.dismissed') !== 'true') throw new Error('tip dismissal was not persisted')
const backdrop = findNodes(popTree, (node) => node.props && node.props.style && node.props.style.zIndex === 2147482999)[0]
if (!backdrop) throw new Error('popover backdrop is missing its top-layer z-index')

// ---- edge docking: left, right and bottom snap and auto-hide ----
for (const rule of [
  '[data-edge="left"][data-edge-hidden="1"]{transform:translateX(calc(-100% + 10px))}',
  '[data-edge="right"][data-edge-hidden="1"]{transform:translateX(calc(100% - 10px))}',
  '[data-edge="bottom"][data-edge-hidden="1"]{transform:translateY(calc(100% - 10px))}',
]) {
  if (!cssText.includes(rule)) throw new Error(`missing edge-hide style ${rule}`)
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const getCapsule = () => findNodes(paint(floating), (node) => node.props && node.props.className === 'dcq-float')[0]
const pe = (x, y) => ({ button: 0, clientX: x, clientY: y, pointerId: 1, currentTarget: { setPointerCapture() {}, releasePointerCapture() {} } })
const dragTo = async (fromX, fromY, toX, toY) => {
  // One paint for the whole gesture: the stub renderer re-runs effects on
  // every paint, while React runs the mount effect only once.
  const c = getCapsule()
  c.props.onPointerDown(pe(fromX, fromY))
  c.props.onPointerMove(pe(toX, toY))
  c.props.onPointerUp(pe(toX, toY))
  await sleep(30)
  return getCapsule()
}
backdrop.props.onClick()
await sleep(30)

// Right edge: released within 16px of the right edge -> docked flush, then hidden.
let docked = await dragTo(500, 400, 1300, 400)
if (docked.props['data-edge'] !== 'right') throw new Error(`right-edge drop docked as ${docked.props['data-edge']}`)
if (docked.props['data-edge-hidden'] !== '0') throw new Error('pill should stay visible right after docking')
if (docked.props.style.left !== 1040) throw new Error(`right-docked capsule left is ${docked.props.style.left}, expected 1040`)
await sleep(900)
docked = getCapsule()
if (docked.props['data-edge-hidden'] !== '1') throw new Error('right-docked pill did not tuck away after the drop delay')
if (storage.get('dcq.capsule.dock') !== '"right"') throw new Error(`dock state not persisted: ${storage.get('dcq.capsule.dock')}`)

// Hover the sliver: comes back out. Leaving: tucks away again after the leave delay.
docked.props.onPointerEnter()
await sleep(30)
docked = getCapsule()
if (docked.props['data-edge-hidden'] !== '0') throw new Error('hovering the docked sliver did not reveal the pill')
docked.props.onPointerLeave()
await sleep(500)
docked = getCapsule()
if (docked.props['data-edge-hidden'] !== '1') throw new Error('leaving the docked pill did not hide it again')

// Bottom edge.
docked = await dragTo(600, 500, 100, 800)
if (docked.props['data-edge'] !== 'bottom') throw new Error(`bottom-edge drop docked as ${docked.props['data-edge']}`)
if (docked.props.style.top !== 766) throw new Error(`bottom-docked capsule top is ${docked.props.style.top}, expected 766`)

// Left edge.
docked = await dragTo(500, 400, -80, 200)
if (docked.props['data-edge'] !== 'left') throw new Error(`left-edge drop docked as ${docked.props['data-edge']}`)
if (docked.props.style.left !== 0) throw new Error(`left-docked capsule left is ${docked.props.style.left}, expected 0`)
if (storage.get('dcq.capsule.dock') !== '"left"') throw new Error(`left dock not persisted: ${storage.get('dcq.capsule.dock')}`)

// The top edge is not a dock target: a drop there leaves the pill free.
const topDrop = await dragTo(100, 400, 400, -400)
if (topDrop.props['data-edge'] !== 'none') throw new Error(`top-edge drop docked as ${topDrop.props['data-edge']}`)
if (topDrop.props.style.top !== 8) throw new Error(`top-edge drop clamped to ${topDrop.props.style.top}, expected 8`)
if (topDrop.props['data-edge-hidden'] !== '0') throw new Error('an undocked pill must stay visible')

// ---- size change while docked: the pill must re-pin to its edge ----
// (mini <-> normal changes the pill's width and height; without re-pinning the
// bigger pill hangs past the edge and, once tucked away, its sliver is gone.)
capsuleSize = { w: 119, h: 36 }
let resized = await dragTo(500, 400, 500, 1200)
if (resized.props['data-edge'] !== 'bottom') throw new Error(`bottom dock (mini size) became ${resized.props['data-edge']}`)
if (resized.props.style.top !== 764) throw new Error(`mini bottom-docked top is ${resized.props.style.top}, expected 764`)
capsuleSize = { w: 160, h: 46 }
// The stub ref picks up the new size during a paint and effects run before
// that in this renderer, so it takes two more paints: one for the effect to
// see the new size, one for the render to show the re-pinned position.
paint(floating)
getCapsule()
resized = getCapsule()
if (resized.props.style.top !== 754) throw new Error(`after growing while bottom-docked the top is ${resized.props.style.top}, expected 754`)
if (storage.get('dcq.capsule.position') !== JSON.stringify({ left: 300, top: 754 })) {
  throw new Error(`re-pinned position not persisted: ${storage.get('dcq.capsule.position')}`)
}

// Right edge: grow (mini -> normal) and shrink back.
resized = await dragTo(500, 400, 1400, 400)
if (resized.props['data-edge'] !== 'right') throw new Error(`right dock before resize became ${resized.props['data-edge']}`)
if (resized.props.style.left !== 1040) throw new Error(`normal right-docked left is ${resized.props.style.left}, expected 1040`)
capsuleSize = { w: 119, h: 36 }
paint(floating)
getCapsule()
resized = getCapsule()
if (resized.props.style.left !== 1081) throw new Error(`after shrinking while right-docked the left is ${resized.props.style.left}, expected 1081`)

if (errors.length > 0) throw new Error(`render errors: ${errors.map((error) => error.message).join('; ')}`)
console.log('fetch calls:', fetchCalls)
console.log('client smoke test passed')
// The components keep refresh intervals alive; the stub renderer never runs
// their cleanups, so end the process explicitly.
process.exit(0)
