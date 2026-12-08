import type { Context } from '@deepseek-ai/cordis'
import type { NavigationTabs } from './navigationTabs.tsx'

export const EMPTY_PANEL_ID = 'dsh-tab-bar-empty'
const STORAGE_KEY = 'dsh-tab-bar.window.v1'
// Sessions the reader explicitly broke out of their tree into a tab of their
// own. Kept per window: closing the tab (or restarting the browser) puts the
// Session back under its main conversation's single tab.
const DETACHED_KEY = 'dsh-tab-bar.detached.v1'
const PANEL_RESTORE_WAIT_MS = 500
const PANEL_CATALOG_WAIT_LIMIT_MS = 3000

export interface WorkspaceSession {
  readonly id: string
  readonly title: string
}

export interface SessionTab extends WorkspaceSession {
  readonly running: boolean
  /** The session itself is idle but a subagent is still running. */
  readonly subagentRunning?: boolean
  readonly pendingInteraction?: 'approval' | 'plan-review' | 'question'
  readonly workspaceId: string
  /** An unread completion or a session the user marked unread. */
  readonly unread?: 'done' | 'failed'
}

/** The subset of the 0.2 `uiSession.sessionStatus` table read here. */
export type SessionStatusSource = Observable<ReadonlyMap<string, {
  readonly running?: boolean
  readonly pendingInteraction?: { readonly kind: string }
  readonly completionUnread: boolean
  readonly completionFailed?: boolean
}>>

type PendingInteractionSource = Observable<ReadonlyMap<string, { readonly kind: string }>>

export interface TabWorkspace {
  readonly id: string
  readonly name: string
  readonly path: string
}

export interface TabSnapshot {
  /** Cached sessions waiting for the first grouped display. */
  readonly restoringTabIds: ReadonlySet<string> | null
  readonly restoringPanelIds: ReadonlySet<string> | null
  readonly tabs: readonly SessionTab[]
  readonly activeId: string | null
  readonly refreshableId: string | null
  readonly workspaces: readonly TabWorkspace[]
  /** Each open group's place among the groups of the strip, left to right. */
  readonly workspaceColorSlots: ReadonlyMap<string, number>
  readonly collapsedWorkspaceIds: readonly string[]
}

export interface TabController {
  subscribe(notify: () => void): () => void
  getSnapshot(): TabSnapshot
  subscribeWorkspaceSessions(notify: () => void): () => void
  getWorkspaceSessions(workspaceId: string): readonly WorkspaceSession[]
  observePanel(id: string | null): void
  /** A newly forked session joins its tree's single tab (replacing the visible branch). */
  open(id: string, forkedFrom?: string): void
  /** Show a Session in the page already on screen instead of growing another tab. */
  openInCurrentTab(id: string): void
  /** Break one Session out into a tab page of its own. */
  openDetached(id: string): void
  /** Close the page representing one Session, if it has one. */
  closeForSession(id: string): void
  canRefresh(id: string): boolean
  refresh(id: string): Promise<void>
  close(id: string): void
  /** Close every tab after `id` in strip order, or only those in its own group. */
  closeToRight(id: string, sameGroup: boolean): void
  move(id: string, toIndex: number): void
  canMoveBlank(id: string, workspaceId?: string): boolean
  moveBlank(id: string, workspaceId: string, beforeLanding?: (targetId: string) => void, beforeId?: string | null): Promise<void>
  toggleGroup(workspaceId: string): void
  create(workspaceId?: string): Promise<void>
  /** Follow the host's shared read state instead of the window's own record. */
  followStatus(source: SessionStatusSource): () => void
  followPendingInteractions(source: PendingInteractionSource): () => void
  dispose(): void
}

interface Observable<T> {
  getSnapshot(): T
  subscribe(notify: () => void): () => void
}

interface DraftState {
  draft: string
  phase: string
  queue: readonly unknown[]
  attachmentIds: readonly string[]
  occurrences?: readonly unknown[]
}

interface DraftDocument {
  readonly text: string
  readonly references: readonly unknown[]
  readonly command?: unknown
  readonly quotes?: readonly unknown[]
}

interface DraftInput {
  state: Observable<DraftState>
  // Newer InputShells expose the editor-independent document alongside plain text.
  readonly draftSnapshot?: DraftDocument
  setDraft(draft: string | DraftDocument): void
  addAttachments(ids: readonly string[]): boolean
  removeAttachment(id: string): void
}

interface ScopedSession {
  getSnapshot(): {
    blank: boolean, running: boolean, removed?: boolean,
    awaitingFirstTurn?: boolean, pendingSubmissions?: readonly unknown[]
    openState?: 'cold' | 'loading' | 'open' | 'error'
  }
  subscribe?(notify: () => void): () => void
  // Both supported host generations implement this on their live Session,
  // but do not include it in the public SessionFace.
  resync?(): Promise<void>
}

interface RefreshTarget {
  session: ScopedSession
  input: Observable<DraftState> | undefined
  resync(): Promise<void>
}

interface SessionReference {
  ready: Promise<unknown>
  release(): void
}

interface SessionRow {
  id: string
  title?: string
  updatedAt: number
  displayTitle?: string
  blank?: boolean
  running?: boolean
  completed?: boolean
  parentId?: string
  origin?: string
  retainedBy?: { mainView?: number }
}

interface SessionList {
  state?: 'idle' | 'loading' | 'error'
  phase: string
  current?: string
  byId: Record<string, SessionRow>
  projectionsBySession?: Readonly<Record<string, {
    readonly values: { readonly subagentCatalog?: readonly { readonly id: string }[] }
  }>>
}

interface Workspace {
  workspaceId: string
  title?: string
  path: string
  createdAt: string
  sessionIds: readonly string[]
}

interface WorkspaceList {
  state?: 'idle' | 'loading' | 'error'
  items: readonly Workspace[]
  archivedSessionIds: readonly string[]
  phase?: string
}

// DSH 0.1 exposes the selected id and clear(). In 0.2 the workspace owns
// the main view reference. Both generations navigate via uiWorkspace.openSession.
interface Host {
  sessions: {
    list: Observable<SessionList>
    clear?(): void
    create(options: { workspaceId?: string }): Promise<string>
    retain?(id: string, options: { source: string }): SessionReference
    binding?(id: string): { ctx: Context, session: ScopedSession } | undefined
    scope?(id: string): Context | undefined
    sessionOf?(scope: Context): ScopedSession | undefined
  }
  conversation?: {
    input: { for(scope: Context): DraftInput }
    rebindDraftFiles?(id: string, attachments: readonly string[], uploadImages: boolean): void
  }
  workspaces: {
    list: Observable<WorkspaceList>
  }
  uiWorkspace: {
    openSession(id: string): void
  }
  layout: {
    selectPanel(id: string | null): void
    panelInfo?: Observable<{ activePanelId: string | null }>
    beginNavigation(): AbortSignal
  }
}

interface SavedWindow {
  ids: string[]
  empty: boolean
  restoreSelection: boolean
  recent: string[]
  collapsedWorkspaceIds: string[]
  pendingOwners: Map<string, string>
  unread: Set<string>
}

function readWindow(): SavedWindow {
  try {
    const saved = sessionStorage.getItem(STORAGE_KEY)
    const value: unknown = JSON.parse(saved ?? 'null')
    if (value && typeof value === 'object' && 'ids' in value && Array.isArray(value.ids)) {
      const ids = [...new Set(value.ids.filter((id): id is string => typeof id === 'string' && id !== ''))]
      // A previous workspace filter could leave the panel empty while other tabs remained open.
      const restoreSelection = ids.length > 0 && 'scope' in value && typeof value.scope === 'string'
      const recent = 'recent' in value && Array.isArray(value.recent)
        ? [...new Set(value.recent.filter((id): id is string => ids.includes(id)))] : []
      const collapsedWorkspaceIds = 'collapsedWorkspaceIds' in value && Array.isArray(value.collapsedWorkspaceIds)
        ? [...new Set(value.collapsedWorkspaceIds.filter((id): id is string => typeof id === 'string' && id !== ''))] : []
      const pendingOwners = new Map<string, string>()
      if ('pendingOwners' in value && Array.isArray(value.pendingOwners)) {
        for (const entry of value.pendingOwners) {
          if (Array.isArray(entry) && ids.includes(entry[0]) && typeof entry[1] === 'string' && entry[1]) {
            pendingOwners.set(entry[0], entry[1])
          }
        }
      }
      const unread = new Set('unread' in value && Array.isArray(value.unread)
        ? value.unread.filter((id): id is string => ids.includes(id)) : [])
      return { ids, empty: 'empty' in value && value.empty === true, restoreSelection, recent, collapsedWorkspaceIds, pendingOwners, unread }
    }
  } catch { /* Window storage may be unavailable. */ }
  return { ids: [], empty: false, restoreSelection: false, recent: [], collapsedWorkspaceIds: [], pendingOwners: new Map(), unread: new Set() }
}

function readDetached(): Set<string> {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(DETACHED_KEY) ?? 'null')
    if (!Array.isArray(value)) return new Set()
    return new Set(value.filter((id): id is string => typeof id === 'string' && id !== ''))
  } catch {
    return new Set()
  }
}

function writeDetached(ids: ReadonlySet<string>): void {
  try {
    sessionStorage.setItem(DETACHED_KEY, JSON.stringify([...ids]))
  } catch { /* Window storage may be unavailable. */ }
}

/**
 * The ordinary Session at the top of a fork tree. A parent that is not in the
 * catalog stops the walk, so unrelated imports never collapse into one tab.
 * @param id - the Session to place.
 * @param byId - the loaded Session rows.
 * @returns the tree root's id, or the Session itself for a root.
 */
function treeRootOf(id: string, byId: SessionList['byId']): string {
  let key = id
  let row = byId[key]
  const seen = new Set<string>()
  while (row?.parentId && !seen.has(key)) {
    seen.add(key)
    const parent = byId[row.parentId]
    if (!parent) break
    key = row.parentId
    row = parent
  }
  return key
}

/**
 * Identity of the tab page a Session belongs to. A detached Session is its own
 * page; everything else collapses into its fork tree's single page.
 * @param id - the Session to place.
 * @param byId - the loaded Session rows.
 * @param detached - the Sessions broken out of their trees.
 * @returns the tab-page key.
 */
function tabPageKeyOf(id: string, byId: SessionList['byId'], detached: ReadonlySet<string>): string {
  if (detached.has(id)) return 'detached:' + id
  // Subagents are implementation detail, not branches the reader navigates;
  // if one is opened it gets its own page instead of joining the tree's tab.
  if (byId[id]?.origin === 'subagent') return 'own:' + id
  return 'tree:' + treeRootOf(id, byId)
}

/**
 * Keep at most one representative per tab page, preserving strip order.
 * @param ids - the open Session ids in strip order.
 * @param byId - the loaded Session rows.
 * @param detached - the Sessions broken out of their trees.
 * @param current - the Session on screen, preferred as its page's representative.
 * @returns the deduplicated ids.
 */
function collapseTabPages(
  ids: readonly string[],
  byId: SessionList['byId'],
  detached: ReadonlySet<string>,
  current: string | null,
): string[] {
  const pageIndex = new Map<string, number>()
  const next: string[] = []
  for (const id of ids) {
    const key = tabPageKeyOf(id, byId, detached)
    const at = pageIndex.get(key)
    if (at === undefined) {
      pageIndex.set(key, next.length)
      next.push(id)
    } else if (id === current) {
      next[at] = id
    }
  }
  return next
}

function sessionTitle(row: SessionRow | undefined): string {
  return row?.title?.trim() || (!row?.blank && row?.displayTitle !== row?.id ? row?.displayTitle ?? '' : '')
}

// The 0.1 sidebar follows subagent parent links up to the first ordinary session.
function legacyRunningParents(byId: SessionList['byId']): Set<string> {
  const parents = new Set<string>()
  for (const row of Object.values(byId)) {
    if (!row.running) continue
    let child: SessionRow | undefined = row
    while (child?.origin === 'subagent' && child.parentId && !parents.has(child.parentId)) {
      parents.add(child.parentId)
      child = byId[child.parentId]
    }
  }
  return parents
}

function currentSession(list: SessionList, previous: string | null): string | null {
  if ('current' in list) return list.current ?? null
  // The host acquires the next main reference before releasing its predecessor.
  if (previous && list.byId[previous]?.retainedBy?.mainView) return previous
  return Object.values(list.byId).find(row => row.retainedBy?.mainView)?.id ?? null
}

// Both supported DSH versions prefer direct membership of the main session.
// Their activity fallback is available only once both host catalogs are ready.
function defaultWorkspace(current: string | null, list: SessionList, work: WorkspaceList): string | undefined {
  const currentWorkspace = current && work.items.find(item => item.sessionIds.includes(current))
  if (currentWorkspace) return currentWorkspace.workspaceId
  if (list.phase !== 'ready' || work.phase !== 'ready') return undefined
  let selected: string | undefined
  let selectedTime = -Infinity
  for (const item of work.items) {
    let latest = -Infinity
    for (const id of item.sessionIds) {
      const row = list.byId[id]
      if (row) latest = Math.max(latest, row.updatedAt)
    }
    if (latest === -Infinity) latest = Date.parse(item.createdAt)
    if (selected === undefined || latest > selectedTime) {
      selected = item.workspaceId
      selectedTime = latest
    }
  }
  return selected
}

export function createTabController(ctx: Context, navigation?: Pick<NavigationTabs, 'cachedPanelIds' | 'getSnapshot' | 'subscribe'>): TabController {
  const host = ctx as unknown as Host
  const { sessions, workspaces, uiWorkspace, layout } = host
  const conversationService = () => ctx.get ? ctx.get('conversation') as Host['conversation'] : host.conversation
  const saved = readWindow()
  let { ids, empty, restoreSelection, recent, collapsedWorkspaceIds } = saved
  let detached = readDetached()
  let workspaceColorSlots: ReadonlyMap<string, number> = new Map()
  const { pendingOwners } = saved
  // Hosts without a shared read state: tabs whose run ended while another tab was selected.
  const finishedUnseen = saved.unread
  let statusSource: SessionStatusSource | undefined
  let pendingSource: PendingInteractionSource | undefined
  let hostActive: string | null = null
  // A refresh can report the same selected tab again after its workspace loads.
  let previousGroupSelection = empty ? null : recent[0] ?? null
  let observedPanel: string | null | undefined = empty ? EMPTY_PANEL_ID : undefined
  let revealWorkspaceFor: string | undefined
  let disposed = false
  let queued = false
  // Place each returned ID in click order even when overlapping host calls finish out of order.
  let nextCreation = 0
  let pendingCreations = 0
  const creationOrder = new Map<string, number>()
  let stored: string | undefined
  const listeners = new Set<() => void>()
  const workspaceSessionListeners = new Set<() => void>()
  const workspaceSessionCache = new Map<string, { revision: number, rows: readonly WorkspaceSession[] }>()
  let catalogRevision = 0
  const references = new Map<string, { release(): void }>()
  const movingBlanks = new Set<string>()
  const refreshes = new Map<string, Promise<void>>()
  let refreshWatch: { id: string, target: RefreshTarget, stop(): void } | undefined
  let sourceItems: readonly Workspace[] | undefined
  const owners = new Map<string, string>()
  const groupOrder = new Map<string, number>()
  let choices: TabWorkspace[] = []
  let awaitingPanels = navigation?.cachedPanelIds.size ? navigation : undefined
  let panelTimer: ReturnType<typeof setTimeout> | undefined
  let snapshot: TabSnapshot = {
    restoringTabIds: ids.length || awaitingPanels ? new Set(ids) : null, tabs: [], activeId: null, refreshableId: null,
    restoringPanelIds: awaitingPanels?.cachedPanelIds ?? null,
    workspaces: choices, workspaceColorSlots, collapsedWorkspaceIds,
  }

  function indexWorkspaces(items: readonly Workspace[]): void {
    if (items === sourceItems) return
    sourceItems = items
    owners.clear()
    groupOrder.clear()
    for (const [index, workspace] of items.entries()) {
      groupOrder.set(workspace.workspaceId, index)
      for (const id of workspace.sessionIds) {
        if (!owners.has(id)) owners.set(id, workspace.workspaceId)
      }
    }
    // An owner awaiting its registry entry follows the known groups, before ungrouped tabs.
    groupOrder.set('', items.length + 1)
    const next = items.map(({ workspaceId: id, title, path }) => ({
      id, name: title?.trim() || path.split(/[/\\]/).filter(Boolean).pop() || path, path,
    }))
    if (next.length !== choices.length || next.some((item, index) => {
      const other = choices[index]
      return other?.id !== item.id || other.name !== item.name || other.path !== item.path
    })) choices = next
  }

  function ownerOf(id: string, list: SessionList): string {
    // Only explicit registry members belong to a workspace. A catalog subagent
    // is reached through its parent. An ordinary fork has its own membership.
    let key: string | undefined = id
    let visited: Set<string> | undefined
    while (key) {
      const owner = owners.get(key) ?? pendingOwners.get(key)
      if (owner !== undefined) return owner
      const row: SessionRow | undefined = list.byId[key]
      if (row?.origin !== 'subagent' || visited?.has(key)) break
      visited ??= new Set()
      visited.add(key)
      key = row.parentId
    }
    return ''
  }

  function getWorkspaceSessions(workspaceId: string): readonly WorkspaceSession[] {
    const cached = workspaceSessionCache.get(workspaceId)
    if (cached?.revision === catalogRevision) return cached.rows
    const work = workspaces.list.getSnapshot()
    const workspace = work.items.find(item => item.workspaceId === workspaceId)
    const memberIds = new Set(workspace?.sessionIds)
    if (workspace) {
      for (const [id, pendingOwner] of pendingOwners) {
        if (pendingOwner === workspaceId) memberIds.add(id)
      }
    }
    const { byId } = sessions.list.getSnapshot()
    const archived = new Set(work.archivedSessionIds)
    const openIds = new Set(ids)
    const members: SessionRow[] = []
    for (const id of memberIds) {
      const row = byId[id]
      if (row && row.origin !== 'subagent' && row.origin !== 'side' && !archived.has(id) && (!row.blank || openIds.has(id))) {
        members.push(row)
      }
    }
    members.sort((a, b) => b.updatedAt - a.updatedAt)
    const rows = members.map(row => ({ id: row.id, title: sessionTitle(row) }))
    if (cached && rows.length === cached.rows.length && rows.every((row, index) =>
      row.id === cached.rows[index]?.id && row.title === cached.rows[index]?.title)) {
      cached.revision = catalogRevision
      return cached.rows
    }
    workspaceSessionCache.set(workspaceId, { revision: catalogRevision, rows })
    return rows
  }

  function activePanel(): string | null | undefined {
    return layout.panelInfo ? layout.panelInfo.getSnapshot().activePanelId : observedPanel
  }

  function navigate(id: string | null, keepPage = false): void {
    const page = keepPage ? activePanel() : null
    restoreSelection = false
    if (id !== null) {
      uiWorkspace.openSession(id)
      observedPanel = null
      empty = false
    } else {
      layout.selectPanel(EMPTY_PANEL_ID)
      observedPanel = EMPTY_PANEL_ID
      empty = true
      sessions.clear?.()
    }
    if (page && page !== EMPTY_PANEL_ID) {
      layout.selectPanel(page)
      observedPanel = page
    }
  }

  function stopPanelWait(): void {
    awaitingPanels = undefined
    clearTimeout(panelTimer)
    clearTimeout(catalogTimer)
    stopWatchingPanels?.()
    stopWatchingPanels = undefined
  }

  function releasePanels(): void {
    stopPanelWait()
    sync()
  }

  function panelsReady(): boolean {
    if (!awaitingPanels) return true
    const available = new Set<string>(awaitingPanels.getSnapshot().map(tab => tab.id))
    if ([...awaitingPanels.cachedPanelIds].every(id => available.has(id))) return true
    // An optional sidebar entry can be disabled or uninstalled between launches.
    panelTimer ??= setTimeout(releasePanels, PANEL_RESTORE_WAIT_MS)
    return false
  }

  function sync(): void {
    if (disposed) return
    const list = sessions.list.getSnapshot()
    const work = workspaces.list.getSnapshot()
    const workspaceReady = work.phase === undefined || work.phase === 'ready'
    const ready = list.phase === 'ready' && workspaceReady
    // Show restored tabs after their titles and groups can be resolved, or with
    // the available data if a catalog fails. Reconnects keep the strip visible.
    const catalogsSettled = (list.phase === 'ready' || list.state === 'error')
      && (workspaceReady || work.state === 'error')
    let { restoringTabIds } = snapshot
    if (restoringTabIds && (!restoringTabIds.size || catalogsSettled) && panelsReady()) {
      restoringTabIds = null
      stopPanelWait()
    }
    const restoringPanelIds = awaitingPanels?.cachedPanelIds ?? null
    indexWorkspaces(work.items)
    if (workspaceReady && collapsedWorkspaceIds.some(id => !groupOrder.has(id))) {
      collapsedWorkspaceIds = collapsedWorkspaceIds.filter(id => groupOrder.has(id))
    }

    // Archiving is a directory-grouping action, not a tab action: an archived
    // Session keeps its tab until the reader closes it.
    if (list.phase === 'ready') ids = ids.filter(id => list.byId[id])
    const current = currentSession(list, hostActive)
    hostActive = current
    if (list.phase === 'ready') {
      // A Session closed elsewhere no longer has a detached page.
      const live = detached
      detached = new Set([...detached].filter(id => list.byId[id] !== undefined))
      if (detached.size !== live.size) writeDetached(detached)
      // Restored windows may predate tree grouping, and the active Session must
      // win the visible tab when several Sessions of one tree are open.
      ids = collapseTabPages(ids, list.byId, detached, current)
    }
    const openIds = new Set(ids)
    recent = recent.filter(id => openIds.has(id))
    for (const [id, owner] of pendingOwners) {
      if (owners.has(id) || !openIds.has(id) || (workspaceReady && !choices.some(item => item.id === owner))) {
        pendingOwners.delete(id)
      }
    }
    const panel = activePanel()
    if (empty && current && panel === null && !restoreSelection) empty = false
    const selected = !empty && current && list.byId[current] ? current : null

    if (restoreSelection && ready) {
      restoreSelection = false
      const next = selected ?? recent[0] ?? ids[0] ?? null
      previousGroupSelection = next
      if (next === null || next !== selected) {
        navigate(next)
        sync()
        return
      }
    }

    if (selected && !restoreSelection) {
      const owner = ownerOf(selected, list)
      if (ready) {
        const changed = selected !== previousGroupSelection
        const ownerArrived = revealWorkspaceFor === selected && owners.has(selected)
        if (changed || ownerArrived) {
          const previousOwner = ownerArrived ? snapshot.tabs.find(tab => tab.id === selected)?.workspaceId : undefined
          if ((changed || owner !== previousOwner) && collapsedWorkspaceIds.includes(owner)) {
            collapsedWorkspaceIds = collapsedWorkspaceIds.filter(id => id !== owner)
          }
        }
        if (changed) revealWorkspaceFor = owners.has(selected) ? undefined : selected
        else if (ownerArrived || revealWorkspaceFor !== selected) revealWorkspaceFor = undefined
        previousGroupSelection = selected
      }
      if (!openIds.has(selected)) {
        // A tree owns one tab page: the visible branch replaces the previous
        // representative in place instead of growing a tab per branch.
        const key = tabPageKeyOf(selected, list.byId, detached)
        const at = ids.findIndex(id => tabPageKeyOf(id, list.byId, detached) === key)
        if (at >= 0) {
          const previous = ids[at]
          ids[at] = selected
          openIds.delete(previous)
          openIds.add(selected)
        } else {
          ids.push(selected)
          openIds.add(selected)
        }
      }
      if (recent[0] !== selected) recent = [selected, ...recent.filter(id => id !== selected)]
    } else if (ready && empty) {
      previousGroupSelection = null
    }

    if (selected && sessions.retain && !references.has(selected)) {
      const ref = sessions.retain(selected, { source: 'dsh-tab-bar' })
      references.set(selected, ref)
      void ref.ready.catch(() => { /* The host shows the conversation load error. */ })
    }
    for (const [id, ref] of references) {
      if (!openIds.has(id)) {
        references.delete(id)
        ref.release()
      }
    }

    const status = statusSource?.getSnapshot()
    const legacyParents = list.projectionsBySession ? undefined : legacyRunningParents(list.byId)
    const pending = status ? undefined : pendingSource?.getSnapshot()
    const wasRunning = new Set(snapshot.tabs.filter(tab => tab.running).map(tab => tab.id))
    for (const id of finishedUnseen) if (!openIds.has(id)) finishedUnseen.delete(id)
    const tabs: SessionTab[] = []
    for (const id of ids) {
      const owner = ownerOf(id, list)
      const row = list.byId[id]
      const title = sessionTitle(row)
      const hostStatus = status?.get(id)
      const running = hostStatus?.running ?? row?.running ?? false
      const subagentRunning = legacyParents?.has(id) ?? list.projectionsBySession?.[id]?.values.subagentCatalog?.some(
        child => status?.get(child.id)?.running ?? list.byId[child.id]?.running,
      )
      const kind = hostStatus?.pendingInteraction?.kind ?? pending?.get(id)?.kind
      const pendingInteraction = kind === 'approval' || kind === 'plan-review' || kind === 'question' ? kind : undefined
      if (status || running || id === selected) finishedUnseen.delete(id)
      // The 0.1 catalog remembers completions even when both running updates arrive before sync.
      else if (row && (row.completed || wasRunning.has(id))) finishedUnseen.add(id)
      let unread: SessionTab['unread']
      if (!running && hostStatus?.completionUnread) unread = hostStatus.completionFailed ? 'failed' : 'done'
      else if (finishedUnseen.has(id)) unread = 'done'
      tabs.push({
        id, title, workspaceId: owner, running, ...(!running && subagentRunning && { subagentRunning }),
        ...(unread && { unread }), ...(pendingInteraction && { pendingInteraction }),
      })
    }
    tabs.sort((a, b) => (groupOrder.get(a.workspaceId) ?? choices.length) - (groupOrder.get(b.workspaceId) ?? choices.length))
    const slots = new Map<string, number>()
    for (const { workspaceId } of tabs) {
      if (workspaceId && !slots.has(workspaceId)) slots.set(workspaceId, slots.size)
    }
    if (slots.size !== workspaceColorSlots.size || [...slots].some(([id, slot]) => workspaceColorSlots.get(id) !== slot)) {
      workspaceColorSlots = slots
    }
    if (!restoreSelection) {
      const state = {
        ids, empty, ...(recent.length && { recent }),
        ...(collapsedWorkspaceIds.length && { collapsedWorkspaceIds }),
        ...(pendingOwners.size && { pendingOwners: [...pendingOwners] }),
        ...(finishedUnseen.size && { unread: [...finishedUnseen] }),
      }
      const serialized = JSON.stringify(state)
      if (serialized !== stored) {
        try {
          sessionStorage.setItem(STORAGE_KEY, serialized)
          stored = serialized
        } catch { /* Keep the in-memory tabs. */ }
      }
    }
    const activeId = selected
    const target = refreshTarget(activeId, list, work, panel)
    watchRefreshTarget(activeId, target)
    const refreshableId = activeId && !refreshes.has(activeId) && refreshAllowed(activeId, target) ? activeId : null
    const sameTabs = tabs.length === snapshot.tabs.length && tabs.every((tab, index) => {
      const previous = snapshot.tabs[index]
      return previous?.id === tab.id && previous.title === tab.title && previous.running === tab.running
        && previous.workspaceId === tab.workspaceId && previous.unread === tab.unread
        && previous.pendingInteraction === tab.pendingInteraction && previous.subagentRunning === tab.subagentRunning
    })
    catalogRevision++
    if (!sameTabs || snapshot.restoringTabIds !== restoringTabIds || snapshot.restoringPanelIds !== restoringPanelIds
      || snapshot.activeId !== activeId || snapshot.refreshableId !== refreshableId || snapshot.workspaces !== choices
      || snapshot.collapsedWorkspaceIds !== collapsedWorkspaceIds || snapshot.workspaceColorSlots !== workspaceColorSlots) {
      snapshot = {
        restoringTabIds, restoringPanelIds, tabs: sameTabs ? snapshot.tabs : tabs, activeId, refreshableId, workspaces: choices,
        collapsedWorkspaceIds, workspaceColorSlots,
      }
      for (const notify of listeners) notify()
    }
    for (const notify of workspaceSessionListeners) notify()
  }

  function schedule(): void {
    if (queued || disposed) return
    queued = true
    queueMicrotask(() => { queued = false; sync() })
  }

  const stops = [sessions.list.subscribe(schedule), workspaces.list.subscribe(schedule)]
  let stopWatchingPanels = awaitingPanels?.subscribe(schedule)
  // Some hosts leave the session catalog pending while offline. Registered pages can still open.
  const catalogTimer = awaitingPanels && ids.length ? setTimeout(releasePanels, PANEL_CATALOG_WAIT_LIMIT_MS) : undefined
  if (layout.panelInfo) stops.push(layout.panelInfo.subscribe(schedule))
  if (empty && !restoreSelection) navigate(null)
  sync()

  function open(id: string, forkedFrom?: string): void {
    if (disposed) return
    navigate(id)
    const list = sessions.list.getSnapshot()
    if (forkedFrom && forkedFrom !== id) {
      // The fork is published before its workspace membership feed necessarily arrives.
      const workspace = ownerOf(forkedFrom, list)
      if (workspace) pendingOwners.set(id, workspace)
      // Older hosts publish the child before its parent link. Until the link
      // exists, keep the historical "right after the source" placement; a
      // later sync collapses it into the tree's single page once parentId lands.
      if (!list.byId[id]?.parentId) {
        const others = ids.filter(other => other !== id)
        const sourceIndex = others.indexOf(forkedFrom)
        if (sourceIndex >= 0) {
          others.splice(sourceIndex + 1, 0, id)
          ids = others
        }
      }
    }
    // sync() replaces its tree's representative in place, so a fork keeps the
    // single tab page of the main conversation it branched from.
    sync()
  }

  /**
   * Show a Session in the page that is already on screen.
   *
   * A double-click jump in dsh-session-map reads as "move this window", not
   * "open another one", so the target takes the active page's slot in the
   * strip. Sessions of the same fork tree already collapse into one page inside
   * sync(); a target from another tree keeps that slot instead of growing a
   * tab, and a target that already owns a page is simply activated.
   * @param id - the Session to show in place.
   */
  function openInCurrentTab(id: string): void {
    if (disposed) return
    const list = sessions.list.getSnapshot()
    if (!list.byId[id]) return
    const active = snapshot.activeId
    if (active !== null && active !== id && ids.includes(active) && !ids.includes(id)) {
      ids = ids.map(open => (open === active ? id : open))
      // The slot stays a single page: a detached predecessor goes back to its
      // own tree instead of leaving the target permanently detached.
      if (detached.has(active)) {
        detached.delete(active)
        writeDetached(detached)
      }
    }
    navigate(id)
    sync()
  }

  function closeForSession(id: string): void {
    if (disposed || !ids.includes(id)) return
    close(id)
  }

  function openDetached(id: string): void {
    if (disposed) return
    const list = sessions.list.getSnapshot()
    // Breaking the branch that currently represents its tree should leave the
    // main conversation's tab in place, so restore the root there first.
    if (!detached.has(id) && ids.includes(id)) {
      const root = treeRootOf(id, list.byId)
      const archived = new Set(workspaces.list.getSnapshot().archivedSessionIds)
      if (root !== id && list.byId[root] && !archived.has(root)
        && !ids.some(other => other !== id && tabPageKeyOf(other, list.byId, detached) === 'tree:' + root)) {
        ids = ids.map(open => open === id ? root : open)
      }
    }
    if (!detached.has(id)) {
      detached.add(id)
      writeDetached(detached)
    }
    if (!ids.includes(id)) ids.push(id)
    navigate(id)
    sync()
  }

  function refreshTarget(id: string | null, list: SessionList, work: WorkspaceList, panel: string | null | undefined): RefreshTarget | undefined {
    if (disposed || id === null || panel != null) return
    const row = list.byId[id]
    if (!row || row.running || work.archivedSessionIds.includes(id)) return
    const binding = sessions.binding?.(id)
    const resync = binding?.session.resync
    if (!binding || typeof resync !== 'function') return
    return { session: binding.session, input: conversationService()?.input.for(binding.ctx).state, resync }
  }

  function activeRefreshTarget(id: string): RefreshTarget | undefined {
    if (snapshot.activeId !== id) return
    const list = sessions.list.getSnapshot()
    if (currentSession(list, hostActive) !== id) return
    return refreshTarget(id, list, workspaces.list.getSnapshot(), activePanel())
  }

  function refreshAllowed(id: string, target: RefreshTarget | undefined): boolean {
    if (!target || movingBlanks.has(id)) return false
    const state = target.session.getSnapshot()
    const phase = target.input?.getSnapshot().phase
    return !state.running && !state.removed && !state.awaitingFirstTurn && !state.pendingSubmissions?.length
      && (state.openState === 'open' || state.openState === 'error')
      && phase !== 'adjudicating' && phase !== 'submitting' && phase !== 'sending'
  }

  function watchRefreshTarget(id: string | null, target: RefreshTarget | undefined): void {
    if (refreshWatch?.id === id && refreshWatch.target.session === target?.session && refreshWatch.target.input === target?.input) return
    refreshWatch?.stop()
    refreshWatch = undefined
    if (id === null || !target) return
    const update = () => {
      const available = !refreshes.has(id) && refreshAllowed(id, target)
      if (available !== (snapshot.refreshableId === id)) schedule()
    }
    const stopSession = target.session.subscribe?.(update)
    const stopInput = target.input?.subscribe(update)
    refreshWatch = { id, target, stop() { stopSession?.(); stopInput?.() } }
  }

  function canRefresh(id: string): boolean {
    return !refreshes.has(id) && refreshAllowed(id, activeRefreshTarget(id))
  }

  function refresh(id: string): Promise<void> {
    const pending = refreshes.get(id)
    if (pending) return pending
    // Keep the in-flight entry through the host history replacement, even
    // when the user switches away and returns before it finishes.
    const attempt = Promise.resolve().then(async () => {
      const target = activeRefreshTarget(id)
      if (!target || !refreshAllowed(id, target)) {
        throw new Error('The conversation is unavailable for refresh.')
      }
      const { session, resync } = target
      await resync.call(session)
      // Business failures may resolve the host promise and set openState.
      if (session.getSnapshot().openState !== 'open') throw new Error('Could not refresh the conversation.')
    }).finally(() => {
      refreshes.delete(id)
      schedule()
    })
    refreshes.set(id, attempt)
    schedule()
    return attempt
  }

  function close(id: string): void {
    if (disposed) return
    sync()
    const { tabs, restoringTabIds } = snapshot
    const index = tabs.findIndex(tab => tab.id === id)
    if (index < 0) return
    if (id === snapshot.activeId || tabs.length === 1) {
      const owner = tabs[index]!.workspaceId
      const neighbors = [...tabs.slice(index + 1), ...tabs.slice(0, index).reverse()]
        .filter(tab => !restoringTabIds?.has(tab.id))
      const neighbor = neighbors.find(tab => tab.workspaceId === owner)
        ?? neighbors.find(tab => !collapsedWorkspaceIds.includes(tab.workspaceId))
        ?? neighbors[0]
      const target = neighbor?.id ?? null
      previousGroupSelection = target
      navigate(target, true)
    }
    if (detached.delete(id)) writeDetached(detached)
    ids = ids.filter(candidate => candidate !== id)
    sync()
  }

  function closeToRight(id: string, sameGroup: boolean): void {
    if (disposed) return
    sync()
    const { tabs, activeId, restoringTabIds } = snapshot
    const index = tabs.findIndex(tab => tab.id === id)
    if (index < 0) return
    const owner = tabs[index]!.workspaceId
    const closing = new Set(tabs.slice(index + 1)
      .filter(tab => !restoringTabIds?.has(tab.id) && (!sameGroup || tab.workspaceId === owner)).map(tab => tab.id))
    if (!closing.size) return
    if (activeId !== null && closing.has(activeId)) {
      previousGroupSelection = id
      navigate(id, true)
    }
    ids = ids.filter(candidate => !closing.has(candidate))
    sync()
  }

  function move(id: string, toIndex: number): void {
    if (disposed || !Number.isInteger(toIndex)) return
    sync()
    const source = snapshot.tabs.find(tab => tab.id === id)
    const target = snapshot.tabs[Math.max(0, Math.min(snapshot.tabs.length - 1, toIndex))]
    if (!source || !target || source.id === target.id || source.workspaceId !== target.workspaceId) return
    const group = snapshot.tabs.filter(tab => tab.workspaceId === source.workspaceId).map(tab => tab.id)
    const slots = new Set(group)
    const to = group.indexOf(target.id)
    group.splice(group.indexOf(id), 1)
    group.splice(to, 0, id)
    let index = 0
    ids = ids.map(key => slots.has(key) ? group[index++]! : key)
    sync()
  }

  function blankDropAllowed(id: string, workspaceId?: string): boolean {
    const list = sessions.list.getSnapshot()
    const row = list.byId[id]
    const work = workspaces.list.getSnapshot()
    const owner = ownerOf(id, list)
    return !disposed && !!conversationService()?.input && ids.includes(id) && row?.blank === true && !row.running
      && row.origin !== 'subagent' && !work.archivedSessionIds.includes(id)
      && work.items.some(workspace => workspace.workspaceId !== owner
        && (workspaceId === undefined || workspace.workspaceId === workspaceId))
  }

  function canMoveBlank(id: string, workspaceId?: string): boolean {
    return !movingBlanks.has(id) && blankDropAllowed(id, workspaceId)
  }

  function readBlankDraft(id: string) {
    const scope = sessions.scope?.(id)
    const state = scope && sessions.sessionOf?.(scope)?.getSnapshot()
    const input = scope && conversationService()?.input.for(scope)
    const draft = input?.state.getSnapshot()
    if (!state?.blank || state.running || state.removed || state.awaitingFirstTurn || state.pendingSubmissions?.length
      || !input || !draft || (draft.phase !== 'plain' && draft.phase !== 'claimed') || draft.queue.length) {
      throw new Error('The conversation is no longer available as a blank draft.')
    }
    const draftDocument = input.draftSnapshot
    if (!draftDocument && (draft.occurrences?.length || draft.phase === 'claimed')) {
      throw new Error('The host cannot transfer a structured draft.')
    }
    const text = draftDocument?.text ?? draft.draft
    const hasStructure = !!draftDocument && Boolean(draftDocument.references.length || draftDocument.quotes?.length || draftDocument.command !== undefined)
    return { input, draftDocument, text, hasStructure, attachmentIds: draft.attachmentIds }
  }

  async function moveBlank(id: string, workspaceId: string, beforeLanding?: (targetId: string) => void, beforeId?: string | null): Promise<void> {
    if (!canMoveBlank(id, workspaceId)) return
    movingBlanks.add(id)
    schedule()
    let sourceRef: SessionReference | undefined
    let targetRef: SessionReference | undefined
    try {
      sourceRef = sessions.retain?.(id, { source: 'dsh-tab-bar' })
      await sourceRef?.ready
      if (!blankDropAllowed(id, workspaceId)) return
      readBlankDraft(id)
      const targetId = await sessions.create({ workspaceId })
      if (!blankDropAllowed(id, workspaceId)) return
      targetRef = sessions.retain?.(targetId, { source: 'dsh-tab-bar' })
      await targetRef?.ready
      if (!blankDropAllowed(id, workspaceId)) return

      const from = readBlankDraft(id)
      const to = readBlankDraft(targetId)
      if (to.text || to.hasStructure || to.attachmentIds.length) throw new Error('The destination already has a draft.')
      if (from.hasStructure && !to.draftDocument) throw new Error('The host cannot transfer a structured draft.')
      const { attachmentIds } = from
      const draft = to.draftDocument ? from.draftDocument ?? from.text : from.text
      const hasDraft = Boolean(from.text || from.hasStructure)
      const conversation = conversationService()
      if (attachmentIds.length && !conversation?.rebindDraftFiles) throw new Error('The host cannot transfer draft attachments.')
      const activate = snapshot.activeId === id
      let attachmentsAdded = false
      let draftAttempted = false
      try {
        if (attachmentIds.length) {
          if (!to.input.addAttachments(attachmentIds)) throw new Error('The destination refused the attachments.')
          attachmentsAdded = true
          conversation?.rebindDraftFiles?.(targetId, attachmentIds, true)
        }
        if (hasDraft) {
          draftAttempted = true
          to.input.setDraft(draft)
        }
        beforeLanding?.(targetId)
        if (activate) navigate(targetId, true)
      } catch (error) {
        try {
          if (draftAttempted) to.input.setDraft('')
        } finally {
          if (attachmentsAdded) {
            try { conversation?.rebindDraftFiles?.(id, attachmentIds, true) }
            finally { for (const attachment of attachmentIds) to.input.removeAttachment(attachment) }
          }
        }
        throw error
      }
      if (hasDraft) from.input.setDraft('')
      for (const attachment of attachmentIds) from.input.removeAttachment(attachment)

      pendingOwners.set(targetId, workspaceId)
      if (beforeId === undefined) {
        ids = ids.map(open => open === id ? targetId : open)
      } else {
        ids = ids.filter(open => open !== id && open !== targetId)
        const anchor = beforeId && ownerOf(beforeId, sessions.list.getSnapshot()) === workspaceId ? ids.indexOf(beforeId) : -1
        ids.splice(anchor >= 0 ? anchor : ids.length, 0, targetId)
      }
      recent = recent.map(open => open === id ? targetId : open)
      if (targetRef && !references.has(targetId)) {
        references.set(targetId, targetRef)
        targetRef = undefined
      }
      sync()
    } finally {
      sourceRef?.release()
      targetRef?.release()
      movingBlanks.delete(id)
      schedule()
    }
  }

  function toggleGroup(workspaceId: string): void {
    if (disposed) return
    sync()
    if (!workspaceId || !groupOrder.has(workspaceId)) return
    if (collapsedWorkspaceIds.includes(workspaceId)) {
      collapsedWorkspaceIds = collapsedWorkspaceIds.filter(id => id !== workspaceId)
    } else {
      collapsedWorkspaceIds = [...collapsedWorkspaceIds, workspaceId]
    }
    sync()
  }

  async function create(workspaceId?: string): Promise<void> {
    if (disposed) return
    const list = sessions.list.getSnapshot()
    const work = workspaces.list.getSnapshot()
    if (workspaceId !== undefined && !work.items.some(item => item.workspaceId === workspaceId)) {
      throw new Error('The selected workspace is no longer available.')
    }
    const target = workspaceId ?? defaultWorkspace(currentSession(list, hostActive), list, work)
    const navigation = layout.beginNavigation()
    const order = ++nextCreation
    pendingCreations++
    try {
      const id = await sessions.create(target ? { workspaceId: target } : {})
      if (disposed) return
      // Explicit creation can resolve before the workspace membership feed arrives.
      if (target) pendingOwners.set(id, target)
      if (!ids.includes(id)) {
        const after = ids.findIndex(other => (creationOrder.get(other) ?? -1) > order)
        if (after < 0) ids.push(id)
        else ids.splice(after, 0, id)
      }
      creationOrder.set(id, order)
      if (!navigation.aborted) navigate(id)
      sync()
    } finally {
      if (--pendingCreations === 0) creationOrder.clear()
    }
  }

  return {
    getSnapshot: () => snapshot,
    getWorkspaceSessions,
    subscribeWorkspaceSessions(notify) {
      if (disposed) return () => {}
      workspaceSessionListeners.add(notify)
      return () => {
        workspaceSessionListeners.delete(notify)
        if (!workspaceSessionListeners.size) workspaceSessionCache.clear()
      }
    },
    subscribe: notify => {
      if (disposed) return () => {}
      listeners.add(notify)
      return () => { listeners.delete(notify) }
    },
    observePanel(id) {
      if (layout.panelInfo || observedPanel === id) return
      observedPanel = id
      schedule()
    },
    open, openInCurrentTab, openDetached, closeForSession, canRefresh, refresh, close, closeToRight, move, canMoveBlank, moveBlank, toggleGroup, create,
    followStatus(source) {
      if (disposed) return () => {}
      statusSource = source
      const stop = source.subscribe(schedule)
      sync()
      return () => {
        stop()
        if (statusSource !== source) return
        statusSource = undefined
        schedule()
      }
    },
    followPendingInteractions(source) {
      if (disposed) return () => {}
      pendingSource = source
      const stop = source.subscribe(schedule)
      sync()
      return () => {
        stop()
        if (pendingSource !== source) return
        pendingSource = undefined
        schedule()
      }
    },
    dispose() {
      if (disposed) return
      disposed = true
      stopPanelWait()
      refreshWatch?.stop()
      refreshWatch = undefined
      for (const stop of stops) stop()
      listeners.clear()
      workspaceSessionListeners.clear()
      workspaceSessionCache.clear()
      for (const ref of references.values()) ref.release()
      references.clear()
    },
  }
}
