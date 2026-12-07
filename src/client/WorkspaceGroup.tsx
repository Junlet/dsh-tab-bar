import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type Dispatch, type HTMLAttributes, type KeyboardEvent, type SetStateAction } from 'react'
import { createPortal, flushSync } from 'react-dom'
import * as primitives from '@deepseek-ai/dsh-client-ui-primitives'
import type { MenuEntry } from '@deepseek-ai/dsh-client-ui-primitives'
import type { Translate } from '@deepseek-ai/dsh-client-ui-slots'
import type { SessionTab, TabController } from './controller.ts'
import type { TabKey } from './locales.ts'
import { resolveWorkspaceIcons } from './workspaceIcons.ts'
import tabs from './tabs.module.css'
import css from './workspaceGroup.module.css'

const { Menu } = primitives
const { PlusIcon, ReferenceIcon } = resolveWorkspaceIcons(primitives)
const windowSize = 40
const overscan = 8

type TriggerProps = Pick<HTMLAttributes<HTMLButtonElement>, 'onContextMenu' | 'onKeyDown' | 'tabIndex'>

// The shared menu bindings are supplied by the 0.2 host as a root slot prop.
export interface WorkspaceContextMenu {
  getTriggerProps(target: () => {
    kind: 'workspace'
    value: { workspaceId: string, path: string, displayTitle: string }
  }, handlers: TriggerProps): TriggerProps
}

interface WorkspaceGroupProps {
  workspaceId: string
  name: string
  path?: string
  contextMenu?: WorkspaceContextMenu
  isContextMenuOpen: () => boolean
  openTabs: readonly SessionTab[]
  collapsed: boolean
  activeId: string | null
  controller: TabController
  t: Translate<TabKey>
  previewOpen: boolean
  setPreviewOpen: Dispatch<SetStateAction<string | null>>
  onToggle: () => void
  onOpen: (id: string) => void
  onCreate: (workspaceId: string) => Promise<void>
}

function WorkspaceMenu({ controller, workspaceId, openTabs, activeId, t, onOpen, title, titleId, creating, onCreate, onClose, returnFocus }:
Pick<WorkspaceGroupProps, 'controller' | 'workspaceId' | 'openTabs' | 'activeId' | 't' | 'onOpen'> & {
  title: string, titleId: string,
  creating: boolean, onCreate: () => void, onClose: () => void, returnFocus: () => HTMLElement | null
}) {
  const sessions = useSyncExternalStore(controller.subscribeWorkspaceSessions, () => controller.getWorkspaceSessions(workspaceId))
  const root = useRef<HTMLDivElement>(null)
  const stride = useRef(0)
  const [offset, setOffset] = useState(0)
  const [focusedId, setFocusedId] = useState<string | null>(null)
  const focusedIndex = useMemo(() => focusedId === null ? -1 : sessions.findIndex(row => row.id === focusedId), [sessions, focusedId])
  const maxStart = Math.max(0, sessions.length - windowSize)
  const start = Math.min(maxStart, offset)
  const visibleIndices = Array.from({ length: Math.min(windowSize, sessions.length) }, (_, i) => start + i)
  // Keep the focused DOM button mounted when the mouse scrolls away or history reorders.
  if (focusedIndex >= 0 && focusedIndex < start) visibleIndices.unshift(focusedIndex)
  if (focusedIndex >= start + windowSize) visibleIndices.push(focusedIndex)
  const openIds = useMemo(() => new Set(openTabs.map(tab => tab.id)), [openTabs])
  const items: MenuEntry[] = visibleIndices.map(index => {
    const { id, title } = sessions[index]!
    const label = title || t('tab.untitled')
    const tone = openIds.has(id) ? css.openSession : css.closedSession
    return {
      id, icon: <ReferenceIcon kind="session" size={16} className={tone} />,
      label: <span className={tone} data-dsh-tab-bar="workspace-session" data-session-id={id} data-history-index={index} title={label}
        aria-current={activeId === id ? 'true' : undefined}>{label}</span>,
    }
  })
  if (!items.length) items.push({ type: 'label', id: 'empty', text: t('group.empty') })

  useLayoutEffect(() => {
    const setPosition = (label: Element | null | undefined, index: number) => {
      const button = label?.closest('button')
      button?.setAttribute('aria-posinset', String(index + 1))
      button?.setAttribute('aria-setsize', String(sessions.length + 1))
    }
    const viewport = root.current?.querySelector('[data-history-index]')?.closest<HTMLElement>('[role="presentation"]')
    if (viewport) {
      viewport.toggleAttribute('data-windowed-history', maxStart > 0)
      if (maxStart > 0) {
        // Native dense rows differ between host versions. Measure the actual row wrapper.
        const row = viewport.firstElementChild!
        stride.current = row.getBoundingClientRect().height + (parseFloat(getComputedStyle(viewport).rowGap) || 0)
        viewport.style.setProperty('--history-height', sessions.length * stride.current + 'px')
      }
      for (const item of viewport.children) {
        const label = item.querySelector<HTMLElement>('[data-history-index]')
        if (!label) continue
        const index = Number(label.dataset.historyIndex)
        setPosition(label, index)
        if (maxStart > 0 && item instanceof HTMLElement) item.style.setProperty('--history-top', index * stride.current + 'px')
      }
    } else {
      root.current?.querySelector('[data-windowed-history]')?.removeAttribute('data-windowed-history')
    }
    setPosition(root.current?.querySelector('[data-dsh-tab-bar="workspace-new"]'), sessions.length)
    if (focusedId !== null && document.activeElement === document.body) {
      // A live deletion returns to the trigger. A live reorder keeps the same conversation.
      const focusTarget = root.current?.querySelector('[data-history-index="' + focusedIndex + '"]')?.closest('button') ?? returnFocus()
      focusTarget?.focus({ preventScroll: true })
    }
  })

  function navigateRows(event: KeyboardEvent<HTMLDivElement>) {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key) || !(event.target instanceof Element)) return
    const button = event.target.closest('button')
    if (!button) return
    const count = sessions.length + (creating ? 0 : 1)
    if (count === 0) return
    event.preventDefault()
    event.stopPropagation()
    const index = Number(button.querySelector<HTMLElement>('[data-history-index]')?.dataset.historyIndex ?? sessions.length)
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? count - 1
      : (index + (event.key === 'ArrowDown' ? 1 : -1) + count) % count
    if (next < sessions.length && (next < start || next >= start + windowSize)) {
      flushSync(() => setOffset(Math.max(0, Math.min(maxStart, next - overscan))))
    }
    const selector = next === sessions.length ? '[data-dsh-tab-bar="workspace-new"]' : '[data-history-index="' + next + '"]'
    root.current?.querySelector(selector)?.closest('button')?.focus()
  }

  // 0.2 handles Escape in document capture and needs the actual trigger for focus restoration.
  const menuProps = { returnFocus, onClose }
  // Session IDs are nonempty. The footer action stays visible as history scrolls.
  const heading = <span className={css.heading} id={titleId} role="heading" aria-level={2} title={title}>{title}</span>
  return <div ref={root} onKeyDown={navigateRows}
    onFocusCapture={event => {
      const label = event.target.closest('button')?.querySelector<HTMLElement>('[data-history-index]')
      setFocusedId(label?.dataset.sessionId ?? null)
    }}
    onScrollCapture={event => {
      const viewport = event.target
      if (viewport instanceof HTMLElement && viewport.hasAttribute('data-windowed-history') && stride.current > 0) {
        setOffset(Math.max(0, Math.min(maxStart, Math.floor(viewport.scrollTop / stride.current) - overscan)))
      }
    }}>
    <Menu {...menuProps} open dense className={css.menu} anchor={heading} items={items} selectedId={activeId ?? undefined}
      footer={[{ id: '', icon: <PlusIcon size={16} />, disabled: creating,
        label: <span data-dsh-tab-bar="workspace-new">{t('tab.create')}</span> }]}
      onSelect={id => { if (id) onOpen(id); else onCreate() }} />
  </div>
}

export function WorkspaceGroup({ workspaceId, name, path, contextMenu, isContextMenuOpen, openTabs, collapsed, activeId, controller, t, previewOpen,
  setPreviewOpen, onToggle, onOpen, onCreate }: WorkspaceGroupProps) {
  const count = openTabs.length
  const anchor = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const timer = useRef<number | undefined>(undefined)
  const enterWithKeyboard = useRef(false)
  const panelId = useId()
  const titleId = panelId + '-title'
  const [creating, setCreating] = useState(false)
  const returnFocus = useCallback(() => anchor.current, [])

  const dismiss = useCallback(() => {
    window.clearTimeout(timer.current)
    enterWithKeyboard.current = false
    setPreviewOpen(current => current === workspaceId ? null : current)
  }, [setPreviewOpen, workspaceId])

  useEffect(() => dismiss, [dismiss])

  const place = useCallback(() => {
    const button = anchor.current
    const card = panel.current
    const rail = button?.closest('[role="tablist"]')
    if (!button || !card || !rail) return
    const rect = button.getBoundingClientRect()
    const clip = rail.getBoundingClientRect()
    if (!button.isConnected || rect.right <= clip.left || rect.left >= clip.right ||
      rect.bottom <= 0 || rect.top >= window.innerHeight || rail.hasAttribute('data-reordering')) {
      dismiss()
      return
    }
    const margin = 8
    const gap = 8
    const below = window.innerHeight - rect.bottom - gap - margin
    const above = rect.top - gap - margin
    const useAbove = below < 180 && above > below
    card.dataset.side = useAbove ? 'top' : 'bottom'
    card.style.setProperty('--available-height', Math.max(0, useAbove ? above : below) + 'px')
    card.style.top = useAbove ? 'auto' : Math.round(rect.bottom + gap) + 'px'
    card.style.bottom = useAbove ? Math.round(window.innerHeight - rect.top + gap) + 'px' : 'auto'
    const left = Math.round(Math.max(margin, Math.min(rect.left, window.innerWidth - card.offsetWidth - margin)))
    card.style.left = left + 'px'
    // A scrolled rail may expose only part of the group button.
    const visibleCenter = (Math.max(rect.left, clip.left, 0) + Math.min(rect.right, clip.right, window.innerWidth)) / 2
    card.style.setProperty('--arrow-x', (visibleCenter - left) + 'px')
  }, [dismiss])

  // Group widths and order can change as other tabs open or close.
  useLayoutEffect(() => { if (previewOpen) place() })
  useLayoutEffect(() => {
    if (!previewOpen || !anchor.current) return
    if (enterWithKeyboard.current) {
      panel.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true })
      enterWithKeyboard.current = false
    }
    const observer = new ResizeObserver(place)
    observer.observe(anchor.current)
    const rail = anchor.current.closest('[role="tablist"]')
    if (rail) observer.observe(rail)
    const handleScroll = (event: Event) => {
      if (!(event.target instanceof Node && panel.current?.contains(event.target))) place()
    }
    window.addEventListener('scroll', handleScroll, true)
    window.addEventListener('resize', place)
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', handleScroll, true)
      window.removeEventListener('resize', place)
    }
  }, [previewOpen, place])

  useEffect(() => {
    if (!previewOpen) return
    const focusOutside = (event: FocusEvent) => {
      const target = event.target
      if (target instanceof Node && !anchor.current?.contains(target) && !panel.current?.contains(target)) dismiss()
    }
    document.addEventListener('focusin', focusOutside)
    window.addEventListener('blur', dismiss)
    return () => {
      document.removeEventListener('focusin', focusOutside)
      window.removeEventListener('blur', dismiss)
    }
  }, [previewOpen, dismiss])

  function show(keyboard: boolean) {
    const button = anchor.current
    if (!button?.isConnected || button.closest('[data-reordering]') || isContextMenuOpen()) return
    if (keyboard && previewOpen) {
      panel.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()
    } else {
      enterWithKeyboard.current = keyboard
      setPreviewOpen(workspaceId)
    }
  }

  function leave() {
    window.clearTimeout(timer.current)
    if (previewOpen && !panel.current?.contains(document.activeElement)) {
      timer.current = window.setTimeout(dismiss, 180)
    }
  }

  function dismissFromPanel() {
    // Restore the tab order before the focused menu item is unmounted.
    if (panel.current?.contains(document.activeElement)) anchor.current?.focus({ preventScroll: true })
    dismiss()
  }

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      dismissFromPanel()
      return
    }
    if (event.key === 'Tab') {
      // Continue the document tab order from the trigger instead of the body portal.
      dismissFromPanel()
      return
    }
  }

  async function create() {
    if (creating) return
    dismissFromPanel()
    setCreating(true)
    try { await onCreate(workspaceId) } finally { setCreating(false) }
  }

  const action = collapsed ? t('group.expand', { name, count: String(count) }) : t('group.collapse', { name })
  const previewKeys: TriggerProps = {
    onKeyDown(event) {
      if (event.key !== 'ArrowDown') return
      event.preventDefault()
      event.stopPropagation()
      window.clearTimeout(timer.current)
      show(true)
    },
  }
  const hasContextMenu = contextMenu !== undefined && path !== undefined
  const triggerProps = hasContextMenu ? contextMenu.getTriggerProps(() => {
    // Capture the clicked group and dismiss any session preview when the host accepts the gesture.
    window.clearTimeout(timer.current)
    setPreviewOpen(null)
    return { kind: 'workspace', value: { workspaceId, path, displayTitle: name } }
  }, previewKeys) : previewKeys
  return <>
    <button ref={anchor} className={tabs.groupHeader} type="button" data-dsh-tab-bar="group"
      aria-expanded={previewOpen} aria-label={action} aria-haspopup="dialog" aria-controls={previewOpen ? panelId : undefined}
      aria-keyshortcuts={hasContextMenu ? 'ArrowDown Shift+F10 ContextMenu' : 'ArrowDown'}
      {...triggerProps}
      onPointerEnter={event => {
        window.clearTimeout(timer.current)
        if (event.pointerType === 'mouse' && !event.buttons && !previewOpen) {
          timer.current = window.setTimeout(() => show(false), 350)
        }
      }}
      onPointerLeave={leave} onPointerDown={dismiss}
      onClick={() => { dismiss(); onToggle() }}>
      <span className={tabs.groupName}>{name}</span>
      {collapsed && <span className={tabs.groupCount} data-group-count="">{count}</span>}
    </button>
    {previewOpen && createPortal(
      <div id={panelId} ref={panel} className={css.panel} role="dialog" aria-labelledby={titleId}
        data-dsh-tab-bar="workspace-sessions" data-workspace-id={workspaceId}
        onPointerEnter={() => window.clearTimeout(timer.current)} onPointerLeave={leave} onKeyDown={navigate}>
        <svg className={css.arrow} data-dsh-tab-bar="workspace-arrow" width="16" height="9" viewBox="0 0 16 9"
          aria-hidden="true" focusable="false">
          <path d="M0 9 7.2 1.8Q8 1 8.8 1.8L16 9" />
        </svg>
        <WorkspaceMenu controller={controller} workspaceId={workspaceId} openTabs={openTabs} activeId={activeId} t={t}
          title={t('group.title', { name })} titleId={titleId}
          creating={creating} onCreate={() => { void create() }} onClose={dismiss} returnFocus={returnFocus}
          onOpen={id => { dismissFromPanel(); onOpen(id) }} />
      </div>,
      document.body,
    )}
  </>
}
