import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sidebarWorkspaceDrop, startTabPointerDrag } from '../src/client/tabDrag.ts'

test('legacy sidebar drops get the rendered workspace ID even when labels match', () => {
  const sidebar = { contains: () => true }
  const legacyRow = id => {
    const section = {}
    section.__reactFiber$test = { key: id, stateNode: section }
    return {
      textContent: 'Same workspace name',
      parentElement: { closest: () => section },
      closest(selector) {
        if (selector === '[data-slot="sidebar.workspaces"]') return sidebar
        if (selector === '[role="treeitem"][aria-expanded][draggable="true"]') return this
        return null
      },
    }
  }
  const first = legacyRow('first')
  const second = legacyRow('second')
  for (const row of [second, first]) {
    assert.deepEqual(sidebarWorkspaceDrop(row), { id: row === first ? 'first' : 'second', element: row })
  }
})

function dragRail(t, items) {
  let pendingFrame
  let resize
  const globals = {
    document: new EventTarget(),
    window: new EventTarget(),
    MutationObserver: class { observe() {} disconnect() {} },
    ResizeObserver: class {
      constructor(callback) { resize = callback }
      observe() {}
      disconnect() { resize = undefined }
    },
    requestAnimationFrame: callback => { pendingFrame = callback; return 1 },
    cancelAnimationFrame: () => { pendingFrame = undefined },
    getComputedStyle: () => ({ getPropertyValue: () => '0' }),
    matchMedia: () => ({ matches: true }),
  }
  for (const [key, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { configurable: true, value })
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, key, previous)
      else delete globalThis[key]
    })
  }
  const rail = Object.assign(new EventTarget(), {
    getBoundingClientRect: () => ({ left: 0, right: 600, top: 0, bottom: 40 }),
    dataset: {}, clientWidth: 600, scrollWidth: 600, scrollLeft: 0, isConnected: true,
  })
  rail.children = items.map(({ dataset, left, width = 100 }) => ({
    dataset,
    querySelector: () => null,
    getBoundingClientRect: () => ({ left, width }),
    style: { removeProperty(key) { delete this[key] } },
    parentElement: rail, isConnected: true,
    hasPointerCapture: () => false, setPointerCapture() {},
  }))

  function press(index, clientX, options = {}) {
    const commits = []
    const stop = startTabPointerDrag({
      isPrimary: true, button: 0, pointerType: 'mouse', pointerId: 1, clientX, clientY: 20,
    }, rail, rail.children[index], {
      onStart() {}, onCommit: to => commits.push(to), ...options,
    })
    t.after(stop)
    function dispatch(type, x, { target, ...fields } = {}) {
      const event = Object.assign(new Event(type, { cancelable: true }), {
        pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1,
        clientX: x, clientY: 20, ...fields,
      })
      // Simulate the original DOM target as seen by the listener on window.
      if (target) Object.defineProperty(event, 'target', { value: target })
      window.dispatchEvent(event)
    }
    return {
      commits, dispatch,
      move(x, paint = true) {
        dispatch('pointermove', x)
        if (!paint) return
        const frame = pendingFrame
        pendingFrame = undefined
        frame?.(performance.now())
      },
      release(x) { dispatch('pointerup', x) },
    }
  }
  return { items: rail.children, press, notifyResize: () => resize?.() }
}

test('a conversation dragged over another group or outside the rail cancels the drop', t => {
  const { press } = dragRail(t, ['first', 'first', 'second', 'second'].map((workspace, index) => ({
    dataset: { tabWorkspace: workspace }, left: 20 + index * 100,
  })))
  const drop = x => {
    const drag = press(0, 50)
    drag.move(x)
    drag.release(x)
    return drag.commits
  }
  assert.deepEqual(drop(180), [1])
  assert.deepEqual(drop(325), [])
  assert.deepEqual(drop(625), [])
})

function workspaceTabs(t) {
  return dragRail(t, [
    { dataset: { workspaceId: 'jizhang' }, left: 10, width: 58 },
    ...[75, 175, 275].map(left => ({ dataset: { tabWorkspace: 'jizhang' }, left })),
  ])
}

test('a previewed swap survives a one-pixel reversal at release in either direction', t => {
  const { items, press } = workspaceTabs(t)
  for (const [source, start, preview, release, shift] of [
    [3, 325, 274.5, 275.5, 'translateX(100px)'],
    [1, 125, 175.5, 174.5, 'translateX(-100px)'],
  ]) {
    const drag = press(source, start)
    drag.move(preview)
    assert.equal(items[2].style.transform, shift)
    drag.move(release)
    assert.equal(items[2].style.transform, shift)
    drag.release(release)
    assert.deepEqual(drag.commits, [1])
  }
})

test('moving deliberately back across the swap point restores the original slot', t => {
  const { items, press } = workspaceTabs(t)
  const drag = press(3, 325)
  drag.move(269)
  assert.equal(items[2].style.transform, 'translateX(100px)')
  drag.move(290)
  assert.equal(items[2].style.transform, '')
  drag.release(290)
  assert.deepEqual(drag.commits, [2])
})

test('releasing the middle tab while its neighbor makes room commits the displayed first slot', t => {
  const { items, press } = workspaceTabs(t)
  const drag = press(2, 225)
  drag.move(169)
  assert.equal(items[1].style.transform, 'translateX(100px)')
  // No frame has displayed a different gap between the last move and pointerup.
  drag.release(190)
  assert.deepEqual(drag.commits, [0])
})

test('a quick release before the first frame still resolves a destination', t => {
  const { press } = workspaceTabs(t)
  const drag = press(2, 225)
  drag.move(169, false)
  drag.release(169)
  assert.deepEqual(drag.commits, [0])
})

test('a final pointermove can advance past a previewed slot before the next frame', t => {
  const { items, press } = workspaceTabs(t)
  const drag = press(1, 125)
  drag.move(225)
  assert.equal(items[2].style.transform, 'translateX(-100px)')
  drag.move(325, false)
  // Only the release coordinate moves back. The last real move already reached slot three.
  drag.release(315)
  assert.deepEqual(drag.commits, [2])
})

test('releasing over another group cancels even after a neighbor has made room', t => {
  const { items, press } = dragRail(t, ['first', 'first', 'second'].map((workspace, index) => ({
    dataset: { tabWorkspace: workspace }, left: index * 100,
  })))
  const drag = press(1, 150)
  drag.move(90)
  assert.equal(items[0].style.transform, 'translateX(100px)')
  drag.release(250)
  assert.deepEqual(drag.commits, [])
})

test('the first slot extends across the workspace heading and its gap', t => {
  const { items, press } = workspaceTabs(t)
  for (const x of [72, 39]) {
    const drag = press(3, 325)
    drag.move(120)
    assert.equal(items[1].style.transform, 'translateX(100px)')
    drag.release(x)
    assert.deepEqual(drag.commits, [0])
  }
})

function previewWorkspaceDrop(t) {
  const { items, press, notifyResize } = dragRail(t, [
    { dataset: { tabWorkspace: 'W1' }, left: 0 },
    { dataset: { tabWorkspace: 'W2' }, left: 100 },
  ])
  const [source, target] = items
  target.setAttribute = () => {}
  target.removeAttribute = () => {}
  const drops = []
  const drag = press(0, 50, {
    workspaceAt: (_x, _y, hit) => hit === target ? { id: 'W2', element: target } : undefined,
    onWorkspaceCommit: async id => { drops.push(id) },
  })
  drag.move(150)
  assert.equal(source.dataset.dragging, '')
  const loseCapture = buttons => drag.dispatch('lostpointercapture', 150, { target: source, button: -1, buttons })
  return { drag, drops, source, target, loseCapture, notifyResize }
}

for (const [name, widthDelta, expected] of [
  ['translation rounding preserves the drop', 0.00001525878906, ['W2']],
  ['a real subpixel resize cancels the drop', 0.125, []],
]) {
  test(name, t => {
    const { drag, drops, source, notifyResize } = previewWorkspaceDrop(t)
    const rect = source.getBoundingClientRect()
    source.getBoundingClientRect = () => ({ ...rect, width: rect.width + widthDelta })
    notifyResize()
    drag.release(150)
    assert.deepEqual(drops, expected)
  })
}

test('a zero-button capture loss followed by a move and pointerup commits the cross-group drop once', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { drag, drops, source, loseCapture } = previewWorkspaceDrop(t)
  loseCapture(0)
  t.mock.timers.tick(8)
  drag.dispatch('pointermove', 151, { button: -1, buttons: 0 })
  t.mock.timers.tick(3)
  drag.dispatch('pointerup', 151, { pointerId: 2 })
  assert.equal(source.dataset.dragging, '')
  assert.deepEqual(drops, [])
  drag.release(151)
  drag.release(151)
  assert.deepEqual(drops, ['W2'])
})

test('a late pointerup outside the drop target discards the preview', t => {
  const { drag, drops, source, loseCapture } = previewWorkspaceDrop(t)
  loseCapture(0)
  drag.release(650)
  assert.deepEqual(drops, [])
  assert.equal(source.dataset.dragging, undefined)
})

test('capture loss while the primary button is held still cancels immediately', t => {
  const { drag, drops, source, loseCapture } = previewWorkspaceDrop(t)
  loseCapture(1)
  assert.equal(source.dataset.dragging, undefined)
  drag.release(150)
  assert.deepEqual(drops, [])
})

for (const [reason, interrupt] of [
  ['pointercancel', ({ drag }) => drag.dispatch('pointercancel', 150, { buttons: 0 })],
  ['a fresh press', ({ drag }) => drag.dispatch('pointerdown', 150)],
  ['capture transfer', ({ drag, target }) => drag.dispatch('gotpointercapture', 150, { target })],
  ['timeout', (_gesture, t) => t.mock.timers.tick(1000)],
]) {
  test(`a pending release cancels on ${reason}`, t => {
    t.mock.timers.enable({ apis: ['setTimeout'] })
    const gesture = previewWorkspaceDrop(t)
    gesture.loseCapture(0)
    assert.equal(gesture.source.dataset.dragging, '')
    interrupt(gesture, t)
    assert.equal(gesture.source.dataset.dragging, undefined)
    gesture.drag.release(150)
    assert.deepEqual(gesture.drops, [])
  })
}
