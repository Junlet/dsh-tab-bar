import { useSyncExternalStore } from 'react'
import * as primitives from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import type { TabController } from './controller.ts'
import { resolveWorkspaceIcons } from './workspaceIcons.ts'
import css from './workspaceLabel.module.css'

const { ReferenceIcon } = resolveWorkspaceIcons(primitives)

export function WorkspaceLabel({ sessionId, controller, t }: PropsLocale<'dsh-tab-bar'> & {
  sessionId: string
  controller: TabController
}) {
  const { restoringTabIds, activeId, tabs, workspaces } = useSyncExternalStore(controller.subscribe, controller.getSnapshot)
  if (activeId !== sessionId || restoringTabIds?.has(sessionId)) return null
  const tab = tabs.find(item => item.id === sessionId)
  if (!tab) return null
  const workspace = workspaces.find(item => item.id === tab.workspaceId)
  const name = workspace?.name ?? t('workspace.ungrouped')
  return <span className={css.label} title={workspace?.path || name} data-dsh-tab-bar="workspace-label">
    <ReferenceIcon kind="folder" size={14} />
    <span>{name}</span>
  </span>
}
