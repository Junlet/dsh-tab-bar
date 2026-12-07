import { type Dispatch, type HTMLAttributes, type SetStateAction } from 'react';
import type { Translate } from '@deepseek-ai/dsh-client-ui-slots';
import type { SessionTab, TabController } from './controller.ts';
import type { TabKey } from './locales.ts';
type TriggerProps = Pick<HTMLAttributes<HTMLButtonElement>, 'onContextMenu' | 'onKeyDown' | 'tabIndex'>;
export interface WorkspaceContextMenu {
    getTriggerProps(target: () => {
        kind: 'workspace';
        value: {
            workspaceId: string;
            path: string;
            displayTitle: string;
        };
    }, handlers: TriggerProps): TriggerProps;
}
interface WorkspaceGroupProps {
    workspaceId: string;
    name: string;
    path?: string;
    contextMenu?: WorkspaceContextMenu;
    isContextMenuOpen: () => boolean;
    openTabs: readonly SessionTab[];
    collapsed: boolean;
    activeId: string | null;
    controller: TabController;
    t: Translate<TabKey>;
    previewOpen: boolean;
    setPreviewOpen: Dispatch<SetStateAction<string | null>>;
    onToggle: () => void;
    onOpen: (id: string) => void;
    onCreate: (workspaceId: string) => Promise<void>;
}
export declare function WorkspaceGroup({ workspaceId, name, path, contextMenu, isContextMenuOpen, openTabs, collapsed, activeId, controller, t, previewOpen, setPreviewOpen, onToggle, onOpen, onCreate }: WorkspaceGroupProps): import("react").JSX.Element;
export {};
