import type { Context } from '@deepseek-ai/cordis';
import type { NavigationTabs } from './navigationTabs.tsx';
export declare const EMPTY_PANEL_ID = "dsh-tab-bar-empty";
export interface WorkspaceSession {
    readonly id: string;
    readonly title: string;
}
export interface SessionTab extends WorkspaceSession {
    readonly running: boolean;
    /** The session itself is idle but a subagent is still running. */
    readonly subagentRunning?: boolean;
    readonly pendingInteraction?: 'approval' | 'plan-review' | 'question';
    readonly workspaceId: string;
    /** An unread completion or a session the user marked unread. */
    readonly unread?: 'done' | 'failed';
}
/** The subset of the 0.2 `uiSession.sessionStatus` table read here. */
export type SessionStatusSource = Observable<ReadonlyMap<string, {
    readonly running?: boolean;
    readonly pendingInteraction?: {
        readonly kind: string;
    };
    readonly completionUnread: boolean;
    readonly completionFailed?: boolean;
}>>;
type PendingInteractionSource = Observable<ReadonlyMap<string, {
    readonly kind: string;
}>>;
export interface TabWorkspace {
    readonly id: string;
    readonly name: string;
    readonly path: string;
}
export interface TabSnapshot {
    /** Cached sessions waiting for the first grouped display. */
    readonly restoringTabIds: ReadonlySet<string> | null;
    readonly restoringPanelIds: ReadonlySet<string> | null;
    readonly tabs: readonly SessionTab[];
    readonly activeId: string | null;
    readonly refreshableId: string | null;
    readonly workspaces: readonly TabWorkspace[];
    /** Each open group's place among the groups of the strip, left to right. */
    readonly workspaceColorSlots: ReadonlyMap<string, number>;
    readonly collapsedWorkspaceIds: readonly string[];
}
export interface TabController {
    subscribe(notify: () => void): () => void;
    getSnapshot(): TabSnapshot;
    subscribeWorkspaceSessions(notify: () => void): () => void;
    getWorkspaceSessions(workspaceId: string): readonly WorkspaceSession[];
    observePanel(id: string | null): void;
    /** A newly forked session joins its tree's single tab (replacing the visible branch). */
    open(id: string, forkedFrom?: string): void;
    /** Show a Session in the page already on screen instead of growing another tab. */
    openInCurrentTab(id: string): void;
    /** Break one Session out into a tab page of its own. */
    openDetached(id: string): void;
    /** Close the page representing one Session, if it has one. */
    closeForSession(id: string): void;
    canRefresh(id: string): boolean;
    refresh(id: string): Promise<void>;
    close(id: string): void;
    /** Close every tab after `id` in strip order, or only those in its own group. */
    closeToRight(id: string, sameGroup: boolean): void;
    move(id: string, toIndex: number): void;
    canMoveBlank(id: string, workspaceId?: string): boolean;
    moveBlank(id: string, workspaceId: string, beforeLanding?: (targetId: string) => void, beforeId?: string | null): Promise<void>;
    toggleGroup(workspaceId: string): void;
    create(workspaceId?: string): Promise<void>;
    /** Follow the host's shared read state instead of the window's own record. */
    followStatus(source: SessionStatusSource): () => void;
    followPendingInteractions(source: PendingInteractionSource): () => void;
    dispose(): void;
}
interface Observable<T> {
    getSnapshot(): T;
    subscribe(notify: () => void): () => void;
}
export declare function createTabController(ctx: Context, navigation?: Pick<NavigationTabs, 'cachedPanelIds' | 'getSnapshot' | 'subscribe'>): TabController;
export {};
