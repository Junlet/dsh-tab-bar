import type { IconPlusOutline16, ReferenceIcon } from '@deepseek-ai/dsh-client-ui-primitives'

interface WorkspaceIconExports {
  ReferenceIcon?: typeof ReferenceIcon
  ReferenceIconRegular?: typeof ReferenceIcon
  IconPlusOutline16?: typeof IconPlusOutline16
  IconPlusOutlineRegular?: typeof IconPlusOutline16
}

// DSH 0.2 publishes the stroke weight in its icon names. A host that
// omits a decorative glyph can still render the workspace and its actions.
const NoIcon = () => null

export function resolveWorkspaceIcons(host: WorkspaceIconExports) {
  return {
    ReferenceIcon: host.ReferenceIconRegular ?? host.ReferenceIcon ?? NoIcon,
    PlusIcon: host.IconPlusOutlineRegular ?? host.IconPlusOutline16 ?? NoIcon,
  }
}
