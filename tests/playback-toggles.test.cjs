const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { appearance } = require('./support.cjs')
const source = name => fs.readFileSync(path.join(__dirname, '..', 'src', name), 'utf8').replace(/^import .*\r?\n/gm, '')
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r }); return { promise, resolve } }
const settle = async () => { for (let i = 0; i < 20; i++) await new Promise(r => setImmediate(r)) }
const endpoints = {
  Shuffle: '/playback/shuffle',
  Repeat: '/playback/repeat',
  SmartQueue: '/queue/smart-optimizer',
  Autoplay: '/playback/autoplay',
}

function api(respond) {
  const calls = []
  const fetch = async (url, options) => { calls.push({ url, ...options }); return respond(url, options) }
  const methods = ['setCiderToken', ...Object.keys(endpoints).flatMap(name => ['get' + name, 'toggle' + name])]
  const control = new Function('fetch', source('musicControl.js').replace(/export /g, '') + '\nreturn {' + methods.join(',') + '}')(fetch)
  control.setCiderToken('test-token')
  return { ...control, calls }
}

test('GET reads both envelopes, validates values, and uses authenticated v2 paths', async () => {
  let body = null, status = 200
  const a = api(() => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }))
  for (const enabled of [true, false]) {
    for (const wrap of [v => ({ data: v }), v => v]) {
      body = wrap({ enabled })
      assert.equal(await a.getShuffle(), enabled)
      assert.equal(await a.getAutoplay(), enabled)
      body = wrap({ enabled, busy: true, pending: false })
      assert.deepEqual(await a.getSmartQueue(), { enabled, busy: true, pending: false })
    }
  }
  for (const mode of ['none', 'one', 'all']) {
    body = { data: { mode } }
    assert.equal(await a.getRepeat(), mode)
  }
  for (const bad of [{ data: { enabled: 'true' } }, { data: { enabled: 1 } }, { data: {} }, 'invalid JSON']) {
    body = bad
    assert.equal(await a.getShuffle(), null)
    assert.equal(await a.getSmartQueue(), null)
  }
  for (const mode of ['off', 'ALL', 2, null]) {
    body = { data: { mode } }
    assert.equal(await a.getRepeat(), null)
  }
  body = { data: { enabled: true } }
  for (const code of [401, 403, 404, 500]) {
    status = code
    assert.equal(await a.getAutoplay(), null)
  }
  for (const call of a.calls) {
    assert.ok(Object.values(endpoints).some(e => call.url === 'http://127.0.0.1:10767/api/v2' + e), call.url)
    assert.equal(call.method, 'GET')
    assert.equal(call.headers.apptoken, 'test-token')
  }
  a.setCiderToken('')
  const count = a.calls.length
  assert.equal(await a.getShuffle(), null)
  assert.deepEqual(await a.toggleShuffle(), { success: false, state: null })
  assert.equal(a.calls.length, count, 'no request without credentials')
})

test('toggle POSTs /toggle, uses returned state, falls back to GET, and never fakes success', async () => {
  for (const [name, endpoint] of Object.entries(endpoints)) {
    const value = name === 'Repeat' ? 'one' : name === 'SmartQueue' ? { enabled: true, busy: false, pending: false } : true
    const body = name === 'Repeat' ? { mode: 'one' } : { enabled: true }
    let post = () => Response.json({ data: body }), get = () => Response.json({ data: body })
    const a = api((url, options) => options.method === 'POST' ? post() : get())
    assert.deepEqual(await a['toggle' + name](), { success: true, state: value })
    assert.equal(a.calls.length, 1)
    assert.equal(a.calls[0].url, 'http://127.0.0.1:10767/api/v2' + endpoint + '/toggle')
    assert.equal(a.calls[0].method, 'POST')
    assert.equal(a.calls[0].headers.apptoken, 'test-token')
    post = () => new Response(null, { status: 204 })
    assert.deepEqual(await a['toggle' + name](), { success: true, state: value })
    assert.equal(a.calls.at(-1).method, 'GET', 'empty acknowledgement re-reads Cider')
    get = () => new Response('', { status: 500 })
    assert.deepEqual(await a['toggle' + name](), { success: true, state: null }, 'unknown state stays unknown')
    for (const code of [400, 403, 409, 500]) {
      post = () => Response.json({ data: body }, { status: code })
      assert.deepEqual(await a['toggle' + name](), { success: false, state: null })
    }
  }
})

function harness() {
  const handlers = {}, draws = [], writes = []
  const states = { shuffle: false, repeat: 'none', smartQueue: { enabled: false, busy: false, pending: false }, autoplay: false }
  const next = { shuffle: v => !v, repeat: v => ({ none: 'all', all: 'one', one: 'none' })[v], smartQueue: v => ({ ...v, enabled: !v.enabled }), autoplay: v => !v }
  const getters = {}, togglers = {}
  for (const name of Object.keys(states)) {
    getters[name] = async () => states[name]
    togglers[name] = async () => { states[name] = next[name](states[name]); return { success: true, state: states[name] } }
  }
  let timer
  const plugin = {
    on(name, fn) { handlers[name] = fn }, getConfig: async () => ({ ciderToken: 'test-token' }),
    start() {}, transport: { ws: { once() {} } },
    draw: async (serialNumber, key, type) => { draws.push({ serialNumber, key, type }); return { status: 'success' } },
    setSlider: async () => ({ status: 'success' }),
  }
  const cap = s => s[0].toUpperCase() + s.slice(1)
  const params = { ...appearance, plugin, logger: { warn() {} }, setCiderToken() {}, testConnection: async () => true,
    getTrackInfo: async () => ({ title: 'test' }), renderNowPlaying: async () => 'data:image/png;base64,fixture',
    getPlaybackProgress: async () => null, togglePlayPause: async () => true, nextTrack: async () => true, previousTrack: async () => true,
    getVolume: async () => 0.5, setVolume: async () => true, getListeningMode: async () => 'off', setListeningMode: async m => m,
    setInterval(callback, ms) { if (ms === 3000) timer = callback; return { unref() {} } },
  }
  for (const name of Object.keys(states)) {
    const api = name === 'repeat' ? 'Repeat' : cap(name)
    params['get' + api] = () => getters[name]()
    params['toggle' + api] = () => { writes.push(name); return togglers[name]() }
  }
  new Function(...Object.keys(params), source('plugin.js'))(...Object.values(params))
  const key = (name, uid) => ({ uid, cid: 'com.sonw.cider.' + name, width: 120, style: { width: 120, bgColor: '#121212' } })
  return { handlers, draws, writes, states, getters, togglers, key,
    alive: (keys, serialNumber = 'a') => handlers['plugin.alive']({ serialNumber, keys }),
    click: name => handlers['plugin.data']({ serialNumber: 'a', data: { key: key(name, 1) } }),
    tick: async () => { timer(); await settle() },
  }
}
const names = ['shuffle', 'repeat', 'smartQueue', 'autoplay']
const last = (h, name) => h.draws.findLast(d => d.key.cid === 'com.sonw.cider.' + name)

test('keys draw Cider state natively, toggle immediately, and follow external changes', async () => {
  const h = harness()
  const keys = names.map(h.key)
  const original = structuredClone(keys)
  await h.alive(keys)
  assert.equal(last(h, 'shuffle').key.style.icon, 'mdi mdi-shuffle-disabled')
  assert.equal(last(h, 'repeat').key.title, 'Loop Off')
  for (const name of names) {
    assert.equal(last(h, name).type, 'draw')
    assert.equal(last(h, name).key.style.bgColor, '#121212')
  }
  for (const name of names) assert.equal((await h.click(name)).status, 'success')
  assert.deepEqual(h.writes, names)
  assert.equal(last(h, 'shuffle').key.style.icon, 'mdi mdi-shuffle-variant')
  assert.equal(last(h, 'repeat').key.title, 'Loop All')
  for (const name of names) assert.equal(last(h, name).key.style.bgColor, '#244a66')
  await h.click('repeat')
  assert.equal(last(h, 'repeat').key.title, 'Loop One')
  assert.equal(last(h, 'repeat').key.style.icon, 'mdi mdi-repeat-once')
  h.states.autoplay = false
  h.states.smartQueue = { enabled: true, busy: true, pending: false }
  await h.tick()
  assert.equal(last(h, 'autoplay').key.style.bgColor, '#121212')
  assert.equal(last(h, 'smartQueue').key.title, 'Optimizing')
  const count = h.draws.length
  await h.tick()
  assert.equal(h.draws.length, count, 'unchanged states should not redraw')
  assert.deepEqual(keys, original, 'native rendering must not mutate the live snapshot')
})

test('a rejected toggle reports error and redraws the real Cider state', async () => {
  const h = harness()
  await h.alive(names.map(h.key))
  h.togglers.smartQueue = async () => ({ success: false, state: null }) // e.g. Automix off
  assert.equal((await h.click('smartQueue')).status, 'error')
  await settle()
  assert.equal(last(h, 'smartQueue').key.style.bgColor, '#121212')
  h.togglers.shuffle = async () => { throw Error('offline') }
  assert.equal((await h.click('shuffle')).status, 'error')
  h.togglers.autoplay = async () => ({ success: true, state: null })
  await h.click('autoplay')
  assert.equal(last(h, 'autoplay').key.style.bgColor, '#121212', 'unknown is not shown as enabled')
  h.states.autoplay = true
  await h.tick()
  assert.equal(last(h, 'autoplay').key.style.bgColor, '#244a66')
})

test('only used endpoints are polled and an old GET cannot roll back a toggle', async () => {
  const h = harness()
  const polled = []
  for (const name of names) { const get = h.getters[name]; h.getters[name] = () => { polled.push(name); return get() } }
  await h.alive([h.key('shuffle', 1)])
  assert.deepEqual(polled, ['shuffle'])
  const read = deferred()
  h.getters.shuffle = () => read.promise
  const tick = h.tick()
  await h.click('shuffle')
  assert.equal(last(h, 'shuffle').key.style.bgColor, '#244a66')
  read.resolve(false)
  await tick
  await settle()
  assert.equal(last(h, 'shuffle').key.style.bgColor, '#244a66')
})

test('rapid presses serialize and credential changes discard in-flight results', async () => {
  const h = harness()
  await h.alive(names.map(h.key))
  await Promise.all([h.click('repeat'), h.click('repeat'), h.click('repeat')])
  assert.equal(last(h, 'repeat').key.title, 'Loop Off')
  const write = deferred()
  h.togglers.shuffle = () => write.promise
  const click = h.click('shuffle')
  await settle()
  await h.handlers['plugin.config.updated']({ config: { ciderToken: 'replacement-fixture-token' } })
  write.resolve({ success: true, state: true })
  assert.equal((await click).status, 'error')
  await h.tick()
  assert.equal(last(h, 'shuffle').key.style.icon, 'mdi mdi-shuffle-disabled')
})

test('layout replacement drops reused UIDs and dead keys stop drawing', async () => {
  const h = harness()
  await h.alive(names.map(h.key))
  const latest = [h.key('previous', 0), h.key('volume', 1), h.key('autoplay', 2), h.key('listeningMode', 3)]
  h.draws.length = 0
  await h.alive(latest)
  h.states.autoplay = true
  await h.tick()
  assert.ok(h.draws.length)
  assert.ok(h.draws.every(d => d.key.cid === latest.find(k => k.uid === d.key.uid)?.cid))
  h.handlers['plugin.dead']({ serialNumber: 'a', keys: latest })
  h.draws.length = 0
  h.states.autoplay = false
  await h.tick()
  assert.equal(h.draws.filter(d => d.key.cid.endsWith('.autoplay')).length, 0)
})
