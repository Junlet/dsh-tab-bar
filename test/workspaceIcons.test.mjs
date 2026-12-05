import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { resolveWorkspaceIcons } from '../src/client/workspaceIcons.ts'

// The host supplies its own primitives at runtime, independently of the version used to build the plugin.
const oldHost = {
  ReferenceIcon: ({ kind }) => 'old-' + kind,
  IconPlusOutline16: () => 'old-plus',
}
const newHost = {
  ReferenceIconRegular: ({ kind }) => 'regular-' + kind,
  IconPlusOutlineRegular: () => 'regular-plus',
}

function renderIcons(host) {
  const { ReferenceIcon, PlusIcon } = resolveWorkspaceIcons(host)
  return [
    renderToStaticMarkup(createElement(ReferenceIcon, { kind: 'folder', size: 14 })),
    renderToStaticMarkup(createElement(ReferenceIcon, { kind: 'session', size: 16 })),
    renderToStaticMarkup(createElement(PlusIcon, { size: 16 })),
  ]
}

test('workspace header and preview icons render on both host generations', () => {
  assert.deepEqual(renderIcons(oldHost), ['old-folder', 'old-session', 'old-plus'])
  assert.deepEqual(renderIcons(newHost), ['regular-folder', 'regular-session', 'regular-plus'])
  assert.deepEqual(renderIcons({ ...oldHost, ...newHost }), ['regular-folder', 'regular-session', 'regular-plus'])
})

test('missing decorative icons render independently without an invalid React element', () => {
  assert.deepEqual(renderIcons({ ReferenceIcon: oldHost.ReferenceIcon }), ['old-folder', 'old-session', ''])
  assert.deepEqual(renderIcons({ IconPlusOutlineRegular: newHost.IconPlusOutlineRegular }), ['', '', 'regular-plus'])
  assert.deepEqual(renderIcons({}), ['', '', ''])
})
