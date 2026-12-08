import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import { createTabController, EMPTY_PANEL_ID, type SessionStatusSource } from './controller.ts'
import { EmptyPanel } from './EmptyPanel.tsx'
import { createTabMenuBridge, workspacePinLabels, type HostContextMenus } from './tabMenu.ts'
import { TabStrip } from './TabStrip.tsx'
import { createTimelineInstaller } from './timelineInstaller.ts'
import { createNavigationTabs } from './navigationTabs.tsx'
import { monitorPluginUpdates } from './updates.ts'
import { WorkspaceLabel } from './WorkspaceLabel.tsx'
import { NS, en, zh, type TabKey } from './locales.ts'

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    'dsh-tab-bar': TabKey
  }
}

export const inject = ['slots', 'locale', 'sessions', 'workspaces', 'uiWorkspace', 'layout']

/** Optional handshake with dsh-session-map: open one Session in its own tab. */
const OPEN_IN_NEW_TAB_EVENT = 'dsh-session-map:open-in-new-tab'
/** Optional handshake with dsh-session-map: reuse the tab page already on screen. */
const OPEN_IN_CURRENT_TAB_EVENT = 'dsh-session-map:open-in-current-tab'
/** Optional handshake with dsh-session-map: close a Session's page before deletion. */
const CLOSE_TAB_EVENT = 'dsh-session-map:close-tab'

export function apply(ctx: Context): void {
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dsh-tab-bar: locale')
  const installer = createTimelineInstaller(ctx)
  const navigation = createNavigationTabs(ctx)
  const updates = monitorPluginUpdates(ctx)
  ctx.slots.inject('main', () => {
    // Register the panel before the controller restores a saved empty view.
    const removeEmptyPanel = ctx.slots.register({ name: 'main', key: EMPTY_PANEL_ID, locale: NS }, EmptyPanel)
    const controller = createTabController(ctx, navigation)
    // The Session map emits this only when the reader picks "open in a new
    // tab"; without this listener that plugin falls back to a normal open.
    const onOpenInNewTab = (event: Event): void => {
      const detail = (event as CustomEvent<{ sessionId?: unknown }>).detail
      const sessionId = detail && typeof detail === 'object' ? detail.sessionId : undefined
      if (typeof sessionId !== 'string' || sessionId === '') return
      event.preventDefault()
      controller.openDetached(sessionId)
    }
    const onOpenInCurrentTab = (event: Event): void => {
      const detail = (event as CustomEvent<{ sessionId?: unknown }>).detail
      const sessionId = detail && typeof detail === 'object' ? detail.sessionId : undefined
      if (typeof sessionId !== 'string' || sessionId === '') return
      event.preventDefault()
      controller.openInCurrentTab(sessionId)
    }
    const onCloseTab = (event: Event): void => {
      const detail = (event as CustomEvent<{ sessionId?: unknown }>).detail
      const sessionId = detail && typeof detail === 'object' ? detail.sessionId : undefined
      if (typeof sessionId !== 'string' || sessionId === '') return
      controller.closeForSession(sessionId)
    }
    window.addEventListener(OPEN_IN_NEW_TAB_EVENT, onOpenInNewTab)
    window.addEventListener(OPEN_IN_CURRENT_TAB_EVENT, onOpenInCurrentTab)
    window.addEventListener(CLOSE_TAB_EVENT, onCloseTab)
    const status = ctx.inject(['uiSession'], inner => {
      // Early 0.2 exposes the table directly. Later hosts manage it as a separate service.
      const follow = (owner: Context, source: SessionStatusSource): void => {
        owner.effect(() => controller.followStatus(source), 'dsh-tab-bar: read state')
      }
      if ('sessionStatus' in inner.uiSession) {
        follow(inner, inner.uiSession.sessionStatus as SessionStatusSource)
      } else {
        // In 0.1 pending requests are published separately from the session list.
        const pending = inner.uiSession.pendingInteractions
        if (pending) inner.effect(() => controller.followPendingInteractions(pending), 'dsh-tab-bar: pending requests')
        inner.inject(['uiSession.sessionStatus'], scoped => {
          follow(scoped, scoped.get('uiSession.sessionStatus'))
        })
      }
    })
    // Without the shared menu (0.1), the strip falls back to its own two-item menu.
    const workspaceText = ctx.locale.bind('workspace')
    const menu = createTabMenuBridge({
      // Pin sorts a sidebar list. A tab has no pinned position, so that item stays off this menu.
      pinLabels: () => workspacePinLabels(workspaceText),
      fork: {
        translate: workspaceText,
        allowed: id => ctx.get('remoteAccess')?.source('session', id, 'session/fork').getSnapshot() === true,
        create: id => {
          // Shared-menu hosts return the new ID. The 0.1 development types predate this overload.
          const workspace = ctx.get('uiWorkspace') as {
            forkSession(id: string, onCreated: (childId: string) => void, options: { allowMigration: false }): Promise<string>
          }
          return workspace.forkSession(id, childId => {
            ctx.get('productAnalytics')?.track('branch_session_click', {
              session_id: childId, parent_session_id: id, click_position: 'sidebar',
            })
          }, { allowMigration: false })
        },
        open: controller.open,
        isArchived: id => ctx.workspaces.list.getSnapshot().archivedSessionIds.some(archived => archived === id),
      },
    })
    const sharedMenu = ctx.inject(['contextMenus'], inner => {
      const { contextMenus } = inner as unknown as { contextMenus: HostContextMenus }
      inner.effect(() => menu.attach(contextMenus), 'dsh-tab-bar: tab menu')
    })
    const removeWorkspaceLabel = ctx.slots.inject('conversation.session.header.actions', () => ctx.slots.register({
      name: 'conversation.session.header.actions', id: 'dsh-tab-bar-workspace', order: -20,
      locale: NS, inject: () => ({ controller }),
    }, WorkspaceLabel))
    const removeTabStrip = ctx.slots.inject('shell.overlay', () => ctx.slots.register({
      name: 'shell.overlay', id: 'dsh-tab-bar', locale: NS, inject: () => ({ controller, menu, installer, updates, navigation }),
    }, TabStrip))
    return () => {
      window.removeEventListener(OPEN_IN_NEW_TAB_EVENT, onOpenInNewTab)
      window.removeEventListener(OPEN_IN_CURRENT_TAB_EVENT, onOpenInCurrentTab)
      window.removeEventListener(CLOSE_TAB_EVENT, onCloseTab)
      removeTabStrip()
      removeWorkspaceLabel()
      void sharedMenu.dispose()
      void status.dispose()
      controller.dispose()
      removeEmptyPanel()
    }
  })
}
