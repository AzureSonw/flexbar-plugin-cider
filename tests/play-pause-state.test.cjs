const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { appearance } = require('./support.cjs')
const source = name => fs.readFileSync(path.join(__dirname, '..', 'src', name), 'utf8').replace(/^import .*\r?\n/gm, '')
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r }); return { promise, resolve } }
const settle = async () => { for (let i = 0; i < 20; i++) await new Promise(r => setImmediate(r)) }

function api(respond) {
  const calls = []
  const fetch = async (url, options) => { calls.push({ url, ...options }); return respond(url, options) }
  const control = new Function('fetch', source('musicControl.js').replace(/export /g, '') + '\nreturn { setCiderToken, getPlaybackState }')(fetch)
  control.setCiderToken('test-token')
  return { ...control, calls }
}

test('getPlaybackState reads the authenticated v2 snapshot without depending on timing', async () => {
  let body = null, status = 200, fail = false
  const a = api(() => {
    if (fail) throw Error('offline')
    return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status })
  })
  for (const state of ['playing', 'paused', 'stopped']) {
    for (const wrap of [v => ({ data: v }), v => v]) {
      body = wrap({ state, time: { currentTime: 1, duration: 100 } })
      assert.equal(await a.getPlaybackState(), state)
      body = wrap({ state }) // Streams without a duration still report a state.
      assert.equal(await a.getPlaybackState(), state)
      body = wrap({ state, time: { currentTime: 0, duration: 0 } })
      assert.equal(await a.getPlaybackState(), state)
    }
  }
  for (const bad of [{ data: { state: '' } }, { data: { state: 1 } }, { data: { state: null } }, { data: {} }, 'invalid JSON']) {
    body = bad
    assert.equal(await a.getPlaybackState(), null)
  }
  body = { data: { state: 'playing' } }
  for (const code of [401, 403, 404, 500]) {
    status = code
    assert.equal(await a.getPlaybackState(), null)
  }
  status = 200; fail = true
  assert.equal(await a.getPlaybackState(), null)
  for (const call of a.calls) {
    assert.equal(call.url, 'http://127.0.0.1:10767/api/v2/playback')
    assert.equal(call.method, 'GET')
    assert.equal(call.headers.apptoken, 'test-token')
  }
  a.setCiderToken('')
  const count = a.calls.length
  assert.equal(await a.getPlaybackState(), null)
  assert.equal(a.calls.length, count, 'no request without credentials')
})

function harness() {
  const handlers = {}, draws = [], actions = [], timers = {}
  let state = 'playing', reads = 0
  const h = { handlers, draws, actions, timers }
  h.read = async () => state
  h.toggle = async () => { state = state === 'playing' ? 'paused' : 'playing'; return true }
  h.drawResult = () => ({ status: 'success' })
  const plugin = {
    on(name, fn) { handlers[name] = fn }, getConfig: async () => ({ ciderToken: 'test-token' }),
    start() {}, transport: { ws: { once() {} } },
    draw: async (serialNumber, key, type, image) => { draws.push({ serialNumber, key, type, image }); return h.drawResult() },
    setSlider: async () => ({ status: 'success' }),
  }
  const params = { ...appearance, plugin, logger: { warn() {} }, setCiderToken() {}, testConnection: async () => true,
    getTrackInfo: async () => ({ title: 'test', isRunning: true }), renderNowPlaying: async () => 'data:image/png;base64,fixture',
    getPlaybackProgress: async () => null,
    getPlaybackState: () => { reads++; return h.read() },
    togglePlayPause: () => { actions.push('playpause'); return h.toggle() },
    nextTrack: async () => { actions.push('next'); return true }, previousTrack: async () => { actions.push('previous'); return true },
    getVolume: async () => 0.5, setVolume: async () => true, getListeningMode: async () => 'off', setListeningMode: async m => m,
    setInterval(callback, ms) { assert.ok([1000, 3000].includes(ms)); assert.ok(!timers[ms]); timers[ms] = callback; return { unref() {} } },
  }
  new Function(...Object.keys(params), source('plugin.js'))(...Object.values(params))
  const key = (name, uid, style = {}) => ({ uid, cid: 'com.sonw.cider.' + name, width: 80,
    style: { width: 80, icon: 'mdi mdi-play-pause', showTitle: false, bgColor: '#121212', ...style } })
  return Object.assign(h, {
    key, reads: () => reads, set: value => { state = value },
    alive: (keys, serialNumber = 'a') => handlers['plugin.alive']({ serialNumber, keys }),
    click: (name, uid = 1) => handlers['plugin.data']({ serialNumber: 'a', data: { key: key(name, uid) } }),
    tick: async () => { timers[1000](); await settle() },
    last: (uid = 1) => draws.findLast(d => d.key.uid === uid),
  })
}

test('the key shows the action a press performs and follows external changes', async () => {
  const h = harness()
  const keys = [h.key('playPause', 1)]
  const original = structuredClone(keys)
  await h.alive(keys)
  const first = h.last()
  assert.equal(first.type, 'draw')
  assert.equal(first.image, undefined)
  assert.equal(first.key.style.icon, 'mdi mdi-pause', 'playing shows Pause')
  assert.equal(first.key.style.showIcon, true)
  assert.equal(first.key.style.showImage, false)
  assert.equal(first.key.style.showTitle, false, 'layout title setting is kept')
  assert.equal(first.key.style.bgColor, '#121212', 'layout background is kept')
  h.set('paused'); await h.tick()
  assert.equal(h.last().key.style.icon, 'mdi mdi-play', 'paused shows Play')
  const count = h.draws.length
  await h.tick(); await h.tick()
  assert.equal(h.draws.length, count, 'an unchanged state does not redraw')
  assert.deepEqual(keys, original, 'drawing must not mutate the live snapshot')
})

test('Play/Pause uses a black background for new keys and older gray layouts in every state', async () => {
  const library = require('../com.sonw.cider.plugin/manifest.json').keyLibrary.children
  assert.equal(library.find(k => k.cid === 'com.sonw.cider.playPause').style.bgColor, '#000000')
  const h = harness()
  const layouts = [undefined, '#424242', '#707070', '#000000', '#345678'].map((bgColor, i) =>
    h.key('playPause', i + 1, { bgColor }))
  const original = structuredClone(layouts)
  await h.alive(layouts)
  for (const state of ['playing', 'paused', 'stopped', null]) {
    h.set(state)
    await h.tick()
    assert.deepEqual(layouts.map(k => h.last(k.uid).key.style.bgColor),
      ['#000000', '#000000', '#000000', '#000000', '#345678'])
  }
  assert.deepEqual(layouts, original)
})

test('stopped, unreadable or offline state falls back to the layout icon', async () => {
  const h = harness()
  await h.alive([h.key('playPause', 1, { icon: 'mdi mdi-music' })])
  assert.equal(h.last().key.style.icon, 'mdi mdi-pause')
  const live = h.read
  for (const [setup, label] of [[() => h.set('stopped'), 'stopped'], [() => h.set(null), 'unknown'],
    [() => { h.read = async () => { throw Error('offline') } }, 'offline']]) {
    h.read = live; h.set('playing'); await h.tick()
    assert.equal(h.last().key.style.icon, 'mdi mdi-pause')
    setup(); await h.tick()
    assert.equal(h.last().key.style.icon, 'mdi mdi-music', label)
  }
  h.read = live; h.set('paused'); await h.tick()
  assert.equal(h.last().key.style.icon, 'mdi mdi-play', 'recovers once Cider answers again')
})

test('unknown state restores custom images and hidden icons exactly as laid out', async () => {
  const h = harness()
  const layouts = [
    h.key('playPause', 1, { showImage: true, image: 'data:image/png;base64,custom', showIcon: false }),
    h.key('playPause', 2, { showIcon: false, showTitle: true }),
    h.key('playPause', 3, { icon: 'data:image/png;base64,png-icon' }),
  ]
  const original = structuredClone(layouts)
  h.set(null)
  await h.alive(layouts)
  for (const [i, layout] of original.entries()) assert.deepEqual(h.last(i + 1).key, layout, 'initial unknown state')
  h.set('playing'); await h.tick()
  for (const uid of [1, 2, 3]) {
    assert.equal(h.last(uid).key.style.icon, 'mdi mdi-pause')
    assert.equal(h.last(uid).key.style.showImage, false)
    assert.equal(h.last(uid).key.style.showIcon, true)
  }
  for (const [setup, label] of [[() => h.set('stopped'), 'stopped'], [() => { h.read = async () => { throw Error('offline') } }, 'offline']]) {
    setup(); await h.tick()
    for (const [i, layout] of original.entries()) assert.deepEqual(h.last(i + 1).key, layout, label)
    h.read = async () => 'playing'; await h.tick()
  }
  assert.deepEqual(layouts, original, 'drawing must not mutate the live snapshot')
})

test('a read sent before a press never draws the old state, in either completion order', async () => {
  for (const order of ['read returns during the press', 'read returns after the press']) {
    const h = harness()
    h.set('paused')
    await h.alive([h.key('playPause', 1)])
    assert.equal(h.last().key.style.icon, 'mdi mdi-play')
    // Playback was resumed in Cider; a poll sent then is still in flight when the key pauses it.
    const old = deferred(), press = deferred()
    h.read = () => old.promise
    h.timers[1000](); await settle()
    h.toggle = () => press.promise
    const start = h.draws.length
    const click = h.click('playPause')
    await settle()
    h.read = async () => 'paused' // Cider has paused.
    if (order === 'read returns during the press') { old.resolve('playing'); await settle(); press.resolve(true) }
    else { press.resolve(true); await settle(); old.resolve('playing') }
    assert.equal((await click).status, 'success'); await settle()
    assert.deepEqual(h.draws.slice(start).map(d => d.key.style.icon), [], `${order}: no Pause frame may flash`)
    assert.equal(h.last().key.style.icon, 'mdi mdi-play')
  }
})

test('slow reads never keep plugin.alive waiting while the timer keeps firing', async () => {
  const h = harness()
  const reads = []
  h.read = () => { const read = deferred(); reads.push(read); return read.promise }
  let done = false
  const alive = h.alive([h.key('playPause', 1)]).then(() => { done = true })
  for (let i = 0; i < 5; i++) {
    await settle()
    h.timers[1000](); h.timers[1000]() // Each read takes longer than the one-second poll.
    await settle()
    reads.at(-1).resolve('playing')
    await settle()
    assert.ok(done, `plugin.alive still waiting after slow read ${i + 1}`)
  }
  await alive
  assert.equal(h.last().key.style.icon, 'mdi mdi-pause')
  // A layout change or press still queues one fresh read behind a slow one.
  const before = reads.length
  h.timers[1000](); await settle()
  const queued = h.handlers['plugin.alive']({ serialNumber: 'a', keys: [h.key('playPause', 1)] })
  await settle()
  reads.at(-1).resolve('playing'); await settle()
  reads.at(-1).resolve('paused'); await queued; await settle()
  assert.equal(reads.length, before + 2)
  assert.equal(h.last().key.style.icon, 'mdi mdi-play')
})

test('Play/Pause and Now Playing presses update the icon without waiting for the timer', async () => {
  const h = harness()
  await h.alive([h.key('playPause', 1), h.key('nowPlaying', 2)])
  assert.equal(h.last(1).key.style.icon, 'mdi mdi-pause')
  assert.equal((await h.click('playPause', 1)).status, 'success'); await settle()
  assert.equal(h.last(1).key.style.icon, 'mdi mdi-play')
  assert.equal((await h.click('nowPlaying', 2)).status, 'success'); await settle()
  assert.equal(h.last(1).key.style.icon, 'mdi mdi-pause')
  assert.deepEqual(h.actions, ['playpause', 'playpause'])
  h.toggle = async () => false // Cider rejected the press; the real state is shown.
  assert.equal((await h.click('playPause', 1)).status, 'error'); await settle()
  assert.equal(h.last(1).key.style.icon, 'mdi mdi-pause')
  assert.ok(h.draws.filter(d => d.key.uid === 1).every(d => d.type === 'draw'), 'artwork is never drawn on Play/Pause')
})

test('a read that started before a press cannot leave the old icon', async () => {
  const h = harness()
  await h.alive([h.key('playPause', 1)])
  const old = deferred()
  h.read = () => old.promise
  h.timers[1000]() // Poll in flight that predates the press.
  await settle()
  h.read = async () => 'paused'
  const click = h.click('playPause')
  old.resolve('playing')
  await click; await settle()
  assert.equal(h.last().key.style.icon, 'mdi mdi-play')
})

test('a credential change discards an in-flight read and redraws from the new connection', async () => {
  const h = harness()
  await h.alive([h.key('playPause', 1)])
  const old = deferred()
  h.read = () => old.promise
  h.timers[1000](); await settle()
  h.read = async () => 'paused'
  const update = h.handlers['plugin.config.updated']({ config: { ciderToken: 'replacement-fixture-token' } })
  await settle()
  old.resolve('playing')
  await update; await settle()
  assert.equal(h.last().key.style.icon, 'mdi mdi-play')
  assert.ok(h.draws.every(d => d.key.style.icon !== 'mdi mdi-pause' || d === h.draws[0]), 'the old read is never drawn')
})

test('only layouts with Play/Pause poll, and replaced or dead keys stop drawing', async () => {
  const h = harness()
  await h.alive([h.key('next', 1), h.key('previous', 2)])
  await h.tick()
  assert.equal(h.reads(), 0, 'no Play/Pause key means no state polling')
  await h.alive([h.key('playPause', 1)])
  assert.equal(h.reads(), 1)
  // FlexDesigner reuses UIDs on upload without plugin.dead.
  h.draws.length = 0
  await h.alive([h.key('previous', 1), h.key('playPause', 2)])
  h.set('paused'); await h.tick()
  assert.ok(h.draws.length)
  assert.ok(h.draws.every(d => d.key.uid === 2 && d.key.cid.endsWith('.playPause')))
  h.handlers['plugin.dead']({ serialNumber: 'a', keys: [h.key('playPause', 2)] })
  h.draws.length = 0
  const reads = h.reads()
  h.set('playing'); await h.tick()
  assert.equal(h.draws.length, 0)
  assert.equal(h.reads(), reads)
})

test('a failed draw is retried on the next tick', async () => {
  const h = harness()
  h.drawResult = () => ({ status: 'error' })
  await h.alive([h.key('playPause', 1)])
  h.drawResult = () => ({ status: 'success' })
  const count = h.draws.length
  await h.tick()
  assert.equal(h.draws.length, count + 1)
  assert.equal(h.last().key.style.icon, 'mdi mdi-pause')
  await h.tick()
  assert.equal(h.draws.length, count + 1)
})
