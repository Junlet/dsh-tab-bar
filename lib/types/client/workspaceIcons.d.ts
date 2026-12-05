import type { IconPlusOutline16, ReferenceIcon } from '@deepseek-ai/dsh-client-ui-primitives';
interface WorkspaceIconExports {
    ReferenceIcon?: typeof ReferenceIcon;
    ReferenceIconRegular?: typeof ReferenceIcon;
    IconPlusOutline16?: typeof IconPlusOutline16;
    IconPlusOutlineRegular?: typeof IconPlusOutline16;
}
export declare function resolveWorkspaceIcons(host: WorkspaceIconExports): {
    ReferenceIcon: typeof ReferenceIcon;
    PlusIcon: (({ size, className }: import("@deepseek-ai/dsh-client-ui-primitives").IconProps) => import("react").JSX.Element) | (() => null);
};
export {};
