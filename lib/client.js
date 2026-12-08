window.__ModuleLoader__.load({
	id: "dsh-tab-bar",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		// \0rolldown/runtime.js
		var __create = Object.create;
		var __defProp = Object.defineProperty;
		var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
		var __getOwnPropNames = Object.getOwnPropertyNames;
		var __getProtoOf = Object.getPrototypeOf;
		var __hasOwnProp = Object.prototype.hasOwnProperty;
		var __copyProps = (to, from, except, desc) => {
			if (from && typeof from === "object" || typeof from === "function") for (var keys = __getOwnPropNames(from), i = 0, n = keys.length, key; i < n; i++) {
				key = keys[i];
				if (!__hasOwnProp.call(to, key) && key !== except) __defProp(to, key, {
					get: ((k) => from[k]).bind(null, key),
					enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable
				});
			}
			return to;
		};
		var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule || !__hasOwnProp.call(mod, "default") ? __defProp(target, "default", {
			value: mod,
			enumerable: true
		}) : target, mod));
		let react_jsx_runtime = require("react/jsx-runtime");
		let react = require("react");
		let react_dom = require("react-dom");
		let _deepseek_ai_dsh_client_ui_primitives = require("@deepseek-ai/dsh-client-ui-primitives");
		_deepseek_ai_dsh_client_ui_primitives = __toESM(_deepseek_ai_dsh_client_ui_primitives, 1);
		let _deepseek_ai_dsh_client_ui_slots = require("@deepseek-ai/dsh-client-ui-slots");
		// src/client/controller.ts
		const EMPTY_PANEL_ID = "dsh-tab-bar-empty";
		const STORAGE_KEY = "dsh-tab-bar.window.v1";
		const DETACHED_KEY = "dsh-tab-bar.detached.v1";
		const PANEL_RESTORE_WAIT_MS = 500;
		const PANEL_CATALOG_WAIT_LIMIT_MS = 3e3;
		function readWindow() {
			try {
				const saved = sessionStorage.getItem(STORAGE_KEY);
				const value = JSON.parse(saved ?? "null");
				if (value && typeof value === "object" && "ids" in value && Array.isArray(value.ids)) {
					const ids = [...new Set(value.ids.filter((id) => typeof id === "string" && id !== ""))];
					const restoreSelection = ids.length > 0 && "scope" in value && typeof value.scope === "string";
					const recent = "recent" in value && Array.isArray(value.recent) ? [...new Set(value.recent.filter((id) => ids.includes(id)))] : [];
					const collapsedWorkspaceIds = "collapsedWorkspaceIds" in value && Array.isArray(value.collapsedWorkspaceIds) ? [...new Set(value.collapsedWorkspaceIds.filter((id) => typeof id === "string" && id !== ""))] : [];
					const pendingOwners = /* @__PURE__ */ new Map();
					if ("pendingOwners" in value && Array.isArray(value.pendingOwners)) {
						for (const entry of value.pendingOwners) if (Array.isArray(entry) && ids.includes(entry[0]) && typeof entry[1] === "string" && entry[1]) pendingOwners.set(entry[0], entry[1]);
					}
					const unread = new Set("unread" in value && Array.isArray(value.unread) ? value.unread.filter((id) => ids.includes(id)) : []);
					return {
						ids,
						empty: "empty" in value && value.empty === true,
						restoreSelection,
						recent,
						collapsedWorkspaceIds,
						pendingOwners,
						unread
					};
				}
			} catch {}
			return {
				ids: [],
				empty: false,
				restoreSelection: false,
				recent: [],
				collapsedWorkspaceIds: [],
				pendingOwners: /* @__PURE__ */ new Map(),
				unread: /* @__PURE__ */ new Set()
			};
		}
		function readDetached() {
			try {
				const value = JSON.parse(sessionStorage.getItem(DETACHED_KEY) ?? "null");
				if (!Array.isArray(value)) return /* @__PURE__ */ new Set();
				return new Set(value.filter((id) => typeof id === "string" && id !== ""));
			} catch {
				return /* @__PURE__ */ new Set();
			}
		}
		function writeDetached(ids) {
			try {
				sessionStorage.setItem(DETACHED_KEY, JSON.stringify([...ids]));
			} catch {}
		}
		/**
		* The ordinary Session at the top of a fork tree. A parent that is not in the
		* catalog stops the walk, so unrelated imports never collapse into one tab.
		* @param id - the Session to place.
		* @param byId - the loaded Session rows.
		* @returns the tree root's id, or the Session itself for a root.
		*/
		function treeRootOf(id, byId) {
			let key = id;
			let row = byId[key];
			const seen = /* @__PURE__ */ new Set();
			while (row?.parentId && !seen.has(key)) {
				seen.add(key);
				const parent = byId[row.parentId];
				if (!parent) break;
				key = row.parentId;
				row = parent;
			}
			return key;
		}
		/**
		* Identity of the tab page a Session belongs to. A detached Session is its own
		* page; everything else collapses into its fork tree's single page.
		* @param id - the Session to place.
		* @param byId - the loaded Session rows.
		* @param detached - the Sessions broken out of their trees.
		* @returns the tab-page key.
		*/
		function tabPageKeyOf(id, byId, detached) {
			if (detached.has(id)) return "detached:" + id;
			if (byId[id]?.origin === "subagent") return "own:" + id;
			return "tree:" + treeRootOf(id, byId);
		}
		/**
		* Keep at most one representative per tab page, preserving strip order.
		* @param ids - the open Session ids in strip order.
		* @param byId - the loaded Session rows.
		* @param detached - the Sessions broken out of their trees.
		* @param current - the Session on screen, preferred as its page's representative.
		* @returns the deduplicated ids.
		*/
		function collapseTabPages(ids, byId, detached, current) {
			const pageIndex = /* @__PURE__ */ new Map();
			const next = [];
			for (const id of ids) {
				const key = tabPageKeyOf(id, byId, detached);
				const at = pageIndex.get(key);
				if (at === void 0) {
					pageIndex.set(key, next.length);
					next.push(id);
				} else if (id === current) next[at] = id;
			}
			return next;
		}
		function sessionTitle(row) {
			return row?.title?.trim() || (!row?.blank && row?.displayTitle !== row?.id ? row?.displayTitle ?? "" : "");
		}
		function legacyRunningParents(byId) {
			const parents = /* @__PURE__ */ new Set();
			for (const row of Object.values(byId)) {
				if (!row.running) continue;
				let child = row;
				while (child?.origin === "subagent" && child.parentId && !parents.has(child.parentId)) {
					parents.add(child.parentId);
					child = byId[child.parentId];
				}
			}
			return parents;
		}
		function currentSession(list, previous) {
			if ("current" in list) return list.current ?? null;
			if (previous && list.byId[previous]?.retainedBy?.mainView) return previous;
			return Object.values(list.byId).find((row) => row.retainedBy?.mainView)?.id ?? null;
		}
		function defaultWorkspace(current, list, work) {
			const currentWorkspace = current && work.items.find((item) => item.sessionIds.includes(current));
			if (currentWorkspace) return currentWorkspace.workspaceId;
			if (list.phase !== "ready" || work.phase !== "ready") return void 0;
			let selected;
			let selectedTime = -Infinity;
			for (const item of work.items) {
				let latest = -Infinity;
				for (const id of item.sessionIds) {
					const row = list.byId[id];
					if (row) latest = Math.max(latest, row.updatedAt);
				}
				if (latest === -Infinity) latest = Date.parse(item.createdAt);
				if (selected === void 0 || latest > selectedTime) {
					selected = item.workspaceId;
					selectedTime = latest;
				}
			}
			return selected;
		}
		function createTabController(ctx, navigation) {
			const host = ctx;
			const { sessions, workspaces, uiWorkspace, layout } = host;
			const conversationService = () => ctx.get ? ctx.get("conversation") : host.conversation;
			const saved = readWindow();
			let { ids, empty, restoreSelection, recent, collapsedWorkspaceIds } = saved;
			let detached = readDetached();
			let workspaceColorSlots = /* @__PURE__ */ new Map();
			const { pendingOwners } = saved;
			const finishedUnseen = saved.unread;
			let statusSource;
			let pendingSource;
			let hostActive = null;
			let previousGroupSelection = empty ? null : recent[0] ?? null;
			let observedPanel = empty ? EMPTY_PANEL_ID : void 0;
			let revealWorkspaceFor;
			let disposed = false;
			let queued = false;
			let nextCreation = 0;
			let pendingCreations = 0;
			const creationOrder = /* @__PURE__ */ new Map();
			let stored;
			const listeners = /* @__PURE__ */ new Set();
			const workspaceSessionListeners = /* @__PURE__ */ new Set();
			const workspaceSessionCache = /* @__PURE__ */ new Map();
			let catalogRevision = 0;
			const references = /* @__PURE__ */ new Map();
			const movingBlanks = /* @__PURE__ */ new Set();
			const refreshes = /* @__PURE__ */ new Map();
			let refreshWatch;
			let sourceItems;
			const owners = /* @__PURE__ */ new Map();
			const groupOrder = /* @__PURE__ */ new Map();
			let choices = [];
			let awaitingPanels = navigation?.cachedPanelIds.size ? navigation : void 0;
			let panelTimer;
			let snapshot = {
				restoringTabIds: ids.length || awaitingPanels ? new Set(ids) : null,
				tabs: [],
				activeId: null,
				refreshableId: null,
				restoringPanelIds: awaitingPanels?.cachedPanelIds ?? null,
				workspaces: choices,
				workspaceColorSlots,
				collapsedWorkspaceIds
			};
			function indexWorkspaces(items) {
				if (items === sourceItems) return;
				sourceItems = items;
				owners.clear();
				groupOrder.clear();
				for (const [index, workspace] of items.entries()) {
					groupOrder.set(workspace.workspaceId, index);
					for (const id of workspace.sessionIds) if (!owners.has(id)) owners.set(id, workspace.workspaceId);
				}
				groupOrder.set("", items.length + 1);
				const next = items.map(({ workspaceId: id, title, path }) => ({
					id,
					name: title?.trim() || path.split(/[/\\]/).filter(Boolean).pop() || path,
					path
				}));
				if (next.length !== choices.length || next.some((item, index) => {
					const other = choices[index];
					return other?.id !== item.id || other.name !== item.name || other.path !== item.path;
				})) choices = next;
			}
			function ownerOf(id, list) {
				let key = id;
				let visited;
				while (key) {
					const owner = owners.get(key) ?? pendingOwners.get(key);
					if (owner !== void 0) return owner;
					const row = list.byId[key];
					if (row?.origin !== "subagent" || visited?.has(key)) break;
					visited ??= /* @__PURE__ */ new Set();
					visited.add(key);
					key = row.parentId;
				}
				return "";
			}
			function getWorkspaceSessions(workspaceId) {
				const cached = workspaceSessionCache.get(workspaceId);
				if (cached?.revision === catalogRevision) return cached.rows;
				const work = workspaces.list.getSnapshot();
				const workspace = work.items.find((item) => item.workspaceId === workspaceId);
				const memberIds = new Set(workspace?.sessionIds);
				if (workspace) {
					for (const [id, pendingOwner] of pendingOwners) if (pendingOwner === workspaceId) memberIds.add(id);
				}
				const { byId } = sessions.list.getSnapshot();
				const archived = new Set(work.archivedSessionIds);
				const openIds = new Set(ids);
				const members = [];
				for (const id of memberIds) {
					const row = byId[id];
					if (row && row.origin !== "subagent" && row.origin !== "side" && !archived.has(id) && (!row.blank || openIds.has(id))) members.push(row);
				}
				members.sort((a, b) => b.updatedAt - a.updatedAt);
				const rows = members.map((row) => ({
					id: row.id,
					title: sessionTitle(row)
				}));
				if (cached && rows.length === cached.rows.length && rows.every((row, index) => row.id === cached.rows[index]?.id && row.title === cached.rows[index]?.title)) {
					cached.revision = catalogRevision;
					return cached.rows;
				}
				workspaceSessionCache.set(workspaceId, {
					revision: catalogRevision,
					rows
				});
				return rows;
			}
			function activePanel() {
				return layout.panelInfo ? layout.panelInfo.getSnapshot().activePanelId : observedPanel;
			}
			function navigate(id, keepPage = false) {
				const page = keepPage ? activePanel() : null;
				restoreSelection = false;
				if (id !== null) {
					uiWorkspace.openSession(id);
					observedPanel = null;
					empty = false;
				} else {
					layout.selectPanel(EMPTY_PANEL_ID);
					observedPanel = EMPTY_PANEL_ID;
					empty = true;
					sessions.clear?.();
				}
				if (page && page !== "dsh-tab-bar-empty") {
					layout.selectPanel(page);
					observedPanel = page;
				}
			}
			function stopPanelWait() {
				awaitingPanels = void 0;
				clearTimeout(panelTimer);
				clearTimeout(catalogTimer);
				stopWatchingPanels?.();
				stopWatchingPanels = void 0;
			}
			function releasePanels() {
				stopPanelWait();
				sync();
			}
			function panelsReady() {
				if (!awaitingPanels) return true;
				const available = new Set(awaitingPanels.getSnapshot().map((tab) => tab.id));
				if ([...awaitingPanels.cachedPanelIds].every((id) => available.has(id))) return true;
				panelTimer ??= setTimeout(releasePanels, PANEL_RESTORE_WAIT_MS);
				return false;
			}
			function sync() {
				if (disposed) return;
				const list = sessions.list.getSnapshot();
				const work = workspaces.list.getSnapshot();
				const workspaceReady = work.phase === void 0 || work.phase === "ready";
				const ready = list.phase === "ready" && workspaceReady;
				const catalogsSettled = (list.phase === "ready" || list.state === "error") && (workspaceReady || work.state === "error");
				let { restoringTabIds } = snapshot;
				if (restoringTabIds && (!restoringTabIds.size || catalogsSettled) && panelsReady()) {
					restoringTabIds = null;
					stopPanelWait();
				}
				const restoringPanelIds = awaitingPanels?.cachedPanelIds ?? null;
				indexWorkspaces(work.items);
				if (workspaceReady && collapsedWorkspaceIds.some((id) => !groupOrder.has(id))) collapsedWorkspaceIds = collapsedWorkspaceIds.filter((id) => groupOrder.has(id));
				if (list.phase === "ready") ids = ids.filter((id) => list.byId[id]);
				const current = currentSession(list, hostActive);
				hostActive = current;
				if (list.phase === "ready") {
					const live = detached;
					detached = new Set([...detached].filter((id) => list.byId[id] !== void 0));
					if (detached.size !== live.size) writeDetached(detached);
					ids = collapseTabPages(ids, list.byId, detached, current);
				}
				const openIds = new Set(ids);
				recent = recent.filter((id) => openIds.has(id));
				for (const [id, owner] of pendingOwners) if (owners.has(id) || !openIds.has(id) || workspaceReady && !choices.some((item) => item.id === owner)) pendingOwners.delete(id);
				const panel = activePanel();
				if (empty && current && panel === null && !restoreSelection) empty = false;
				const selected = !empty && current && list.byId[current] ? current : null;
				if (restoreSelection && ready) {
					restoreSelection = false;
					const next = selected ?? recent[0] ?? ids[0] ?? null;
					previousGroupSelection = next;
					if (next === null || next !== selected) {
						navigate(next);
						sync();
						return;
					}
				}
				if (selected && !restoreSelection) {
					const owner = ownerOf(selected, list);
					if (ready) {
						const changed = selected !== previousGroupSelection;
						const ownerArrived = revealWorkspaceFor === selected && owners.has(selected);
						if (changed || ownerArrived) {
							const previousOwner = ownerArrived ? snapshot.tabs.find((tab) => tab.id === selected)?.workspaceId : void 0;
							if ((changed || owner !== previousOwner) && collapsedWorkspaceIds.includes(owner)) collapsedWorkspaceIds = collapsedWorkspaceIds.filter((id) => id !== owner);
						}
						if (changed) revealWorkspaceFor = owners.has(selected) ? void 0 : selected;
						else if (ownerArrived || revealWorkspaceFor !== selected) revealWorkspaceFor = void 0;
						previousGroupSelection = selected;
					}
					if (!openIds.has(selected)) {
						const key = tabPageKeyOf(selected, list.byId, detached);
						const at = ids.findIndex((id) => tabPageKeyOf(id, list.byId, detached) === key);
						if (at >= 0) {
							const previous = ids[at];
							ids[at] = selected;
							openIds.delete(previous);
							openIds.add(selected);
						} else {
							ids.push(selected);
							openIds.add(selected);
						}
					}
					if (recent[0] !== selected) recent = [selected, ...recent.filter((id) => id !== selected)];
				} else if (ready && empty) previousGroupSelection = null;
				if (selected && sessions.retain && !references.has(selected)) {
					const ref = sessions.retain(selected, { source: "dsh-tab-bar" });
					references.set(selected, ref);
					ref.ready.catch(() => {});
				}
				for (const [id, ref] of references) if (!openIds.has(id)) {
					references.delete(id);
					ref.release();
				}
				const status = statusSource?.getSnapshot();
				const legacyParents = list.projectionsBySession ? void 0 : legacyRunningParents(list.byId);
				const pending = status ? void 0 : pendingSource?.getSnapshot();
				const wasRunning = new Set(snapshot.tabs.filter((tab) => tab.running).map((tab) => tab.id));
				for (const id of finishedUnseen) if (!openIds.has(id)) finishedUnseen.delete(id);
				const tabs = [];
				for (const id of ids) {
					const owner = ownerOf(id, list);
					const row = list.byId[id];
					const title = sessionTitle(row);
					const hostStatus = status?.get(id);
					const running = hostStatus?.running ?? row?.running ?? false;
					const subagentRunning = legacyParents?.has(id) ?? list.projectionsBySession?.[id]?.values.subagentCatalog?.some((child) => status?.get(child.id)?.running ?? list.byId[child.id]?.running);
					const kind = hostStatus?.pendingInteraction?.kind ?? pending?.get(id)?.kind;
					const pendingInteraction = kind === "approval" || kind === "plan-review" || kind === "question" ? kind : void 0;
					if (status || running || id === selected) finishedUnseen.delete(id);
					else if (row && (row.completed || wasRunning.has(id))) finishedUnseen.add(id);
					let unread;
					if (!running && hostStatus?.completionUnread) unread = hostStatus.completionFailed ? "failed" : "done";
					else if (finishedUnseen.has(id)) unread = "done";
					tabs.push({
						id,
						title,
						workspaceId: owner,
						running,
						...!running && subagentRunning && { subagentRunning },
						...unread && { unread },
						...pendingInteraction && { pendingInteraction }
					});
				}
				tabs.sort((a, b) => (groupOrder.get(a.workspaceId) ?? choices.length) - (groupOrder.get(b.workspaceId) ?? choices.length));
				const slots = /* @__PURE__ */ new Map();
				for (const { workspaceId } of tabs) if (workspaceId && !slots.has(workspaceId)) slots.set(workspaceId, slots.size);
				if (slots.size !== workspaceColorSlots.size || [...slots].some(([id, slot]) => workspaceColorSlots.get(id) !== slot)) workspaceColorSlots = slots;
				if (!restoreSelection) {
					const state = {
						ids,
						empty,
						...recent.length && { recent },
						...collapsedWorkspaceIds.length && { collapsedWorkspaceIds },
						...pendingOwners.size && { pendingOwners: [...pendingOwners] },
						...finishedUnseen.size && { unread: [...finishedUnseen] }
					};
					const serialized = JSON.stringify(state);
					if (serialized !== stored) try {
						sessionStorage.setItem(STORAGE_KEY, serialized);
						stored = serialized;
					} catch {}
				}
				const activeId = selected;
				const target = refreshTarget(activeId, list, work, panel);
				watchRefreshTarget(activeId, target);
				const refreshableId = activeId && !refreshes.has(activeId) && refreshAllowed(activeId, target) ? activeId : null;
				const sameTabs = tabs.length === snapshot.tabs.length && tabs.every((tab, index) => {
					const previous = snapshot.tabs[index];
					return previous?.id === tab.id && previous.title === tab.title && previous.running === tab.running && previous.workspaceId === tab.workspaceId && previous.unread === tab.unread && previous.pendingInteraction === tab.pendingInteraction && previous.subagentRunning === tab.subagentRunning;
				});
				catalogRevision++;
				if (!sameTabs || snapshot.restoringTabIds !== restoringTabIds || snapshot.restoringPanelIds !== restoringPanelIds || snapshot.activeId !== activeId || snapshot.refreshableId !== refreshableId || snapshot.workspaces !== choices || snapshot.collapsedWorkspaceIds !== collapsedWorkspaceIds || snapshot.workspaceColorSlots !== workspaceColorSlots) {
					snapshot = {
						restoringTabIds,
						restoringPanelIds,
						tabs: sameTabs ? snapshot.tabs : tabs,
						activeId,
						refreshableId,
						workspaces: choices,
						collapsedWorkspaceIds,
						workspaceColorSlots
					};
					for (const notify of listeners) notify();
				}
				for (const notify of workspaceSessionListeners) notify();
			}
			function schedule() {
				if (queued || disposed) return;
				queued = true;
				queueMicrotask(() => {
					queued = false;
					sync();
				});
			}
			const stops = [sessions.list.subscribe(schedule), workspaces.list.subscribe(schedule)];
			let stopWatchingPanels = awaitingPanels?.subscribe(schedule);
			const catalogTimer = awaitingPanels && ids.length ? setTimeout(releasePanels, PANEL_CATALOG_WAIT_LIMIT_MS) : void 0;
			if (layout.panelInfo) stops.push(layout.panelInfo.subscribe(schedule));
			if (empty && !restoreSelection) navigate(null);
			sync();
			function open(id, forkedFrom) {
				if (disposed) return;
				navigate(id);
				const list = sessions.list.getSnapshot();
				if (forkedFrom && forkedFrom !== id) {
					const workspace = ownerOf(forkedFrom, list);
					if (workspace) pendingOwners.set(id, workspace);
					if (!list.byId[id]?.parentId) {
						const others = ids.filter((other) => other !== id);
						const sourceIndex = others.indexOf(forkedFrom);
						if (sourceIndex >= 0) {
							others.splice(sourceIndex + 1, 0, id);
							ids = others;
						}
					}
				}
				sync();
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
			function openInCurrentTab(id) {
				if (disposed) return;
				if (!sessions.list.getSnapshot().byId[id]) return;
				const active = snapshot.activeId;
				if (active !== null && active !== id && ids.includes(active) && !ids.includes(id)) {
					ids = ids.map((open) => open === active ? id : open);
					if (detached.has(active)) {
						detached.delete(active);
						writeDetached(detached);
					}
				}
				navigate(id);
				sync();
			}
			function closeForSession(id) {
				if (disposed || !ids.includes(id)) return;
				close(id);
			}
			function openDetached(id) {
				if (disposed) return;
				const list = sessions.list.getSnapshot();
				if (!detached.has(id) && ids.includes(id)) {
					const root = treeRootOf(id, list.byId);
					const archived = new Set(workspaces.list.getSnapshot().archivedSessionIds);
					if (root !== id && list.byId[root] && !archived.has(root) && !ids.some((other) => other !== id && tabPageKeyOf(other, list.byId, detached) === "tree:" + root)) ids = ids.map((open) => open === id ? root : open);
				}
				if (!detached.has(id)) {
					detached.add(id);
					writeDetached(detached);
				}
				if (!ids.includes(id)) ids.push(id);
				navigate(id);
				sync();
			}
			function refreshTarget(id, list, work, panel) {
				if (disposed || id === null || panel != null) return;
				const row = list.byId[id];
				if (!row || row.running || work.archivedSessionIds.includes(id)) return;
				const binding = sessions.binding?.(id);
				const resync = binding?.session.resync;
				if (!binding || typeof resync !== "function") return;
				return {
					session: binding.session,
					input: conversationService()?.input.for(binding.ctx).state,
					resync
				};
			}
			function activeRefreshTarget(id) {
				if (snapshot.activeId !== id) return;
				const list = sessions.list.getSnapshot();
				if (currentSession(list, hostActive) !== id) return;
				return refreshTarget(id, list, workspaces.list.getSnapshot(), activePanel());
			}
			function refreshAllowed(id, target) {
				if (!target || movingBlanks.has(id)) return false;
				const state = target.session.getSnapshot();
				const phase = target.input?.getSnapshot().phase;
				return !state.running && !state.removed && !state.awaitingFirstTurn && !state.pendingSubmissions?.length && (state.openState === "open" || state.openState === "error") && phase !== "adjudicating" && phase !== "submitting" && phase !== "sending";
			}
			function watchRefreshTarget(id, target) {
				if (refreshWatch?.id === id && refreshWatch.target.session === target?.session && refreshWatch.target.input === target?.input) return;
				refreshWatch?.stop();
				refreshWatch = void 0;
				if (id === null || !target) return;
				const update = () => {
					if ((!refreshes.has(id) && refreshAllowed(id, target)) !== (snapshot.refreshableId === id)) schedule();
				};
				const stopSession = target.session.subscribe?.(update);
				const stopInput = target.input?.subscribe(update);
				refreshWatch = {
					id,
					target,
					stop() {
						stopSession?.();
						stopInput?.();
					}
				};
			}
			function canRefresh(id) {
				return !refreshes.has(id) && refreshAllowed(id, activeRefreshTarget(id));
			}
			function refresh(id) {
				const pending = refreshes.get(id);
				if (pending) return pending;
				const attempt = Promise.resolve().then(async () => {
					const target = activeRefreshTarget(id);
					if (!target || !refreshAllowed(id, target)) throw new Error("The conversation is unavailable for refresh.");
					const { session, resync } = target;
					await resync.call(session);
					if (session.getSnapshot().openState !== "open") throw new Error("Could not refresh the conversation.");
				}).finally(() => {
					refreshes.delete(id);
					schedule();
				});
				refreshes.set(id, attempt);
				schedule();
				return attempt;
			}
			function close(id) {
				if (disposed) return;
				sync();
				const { tabs, restoringTabIds } = snapshot;
				const index = tabs.findIndex((tab) => tab.id === id);
				if (index < 0) return;
				if (id === snapshot.activeId || tabs.length === 1) {
					const owner = tabs[index].workspaceId;
					const neighbors = [...tabs.slice(index + 1), ...tabs.slice(0, index).reverse()].filter((tab) => !restoringTabIds?.has(tab.id));
					const target = (neighbors.find((tab) => tab.workspaceId === owner) ?? neighbors.find((tab) => !collapsedWorkspaceIds.includes(tab.workspaceId)) ?? neighbors[0])?.id ?? null;
					previousGroupSelection = target;
					navigate(target, true);
				}
				if (detached.delete(id)) writeDetached(detached);
				ids = ids.filter((candidate) => candidate !== id);
				sync();
			}
			function closeToRight(id, sameGroup) {
				if (disposed) return;
				sync();
				const { tabs, activeId, restoringTabIds } = snapshot;
				const index = tabs.findIndex((tab) => tab.id === id);
				if (index < 0) return;
				const owner = tabs[index].workspaceId;
				const closing = new Set(tabs.slice(index + 1).filter((tab) => !restoringTabIds?.has(tab.id) && (!sameGroup || tab.workspaceId === owner)).map((tab) => tab.id));
				if (!closing.size) return;
				if (activeId !== null && closing.has(activeId)) {
					previousGroupSelection = id;
					navigate(id, true);
				}
				ids = ids.filter((candidate) => !closing.has(candidate));
				sync();
			}
			function move(id, toIndex) {
				if (disposed || !Number.isInteger(toIndex)) return;
				sync();
				const source = snapshot.tabs.find((tab) => tab.id === id);
				const target = snapshot.tabs[Math.max(0, Math.min(snapshot.tabs.length - 1, toIndex))];
				if (!source || !target || source.id === target.id || source.workspaceId !== target.workspaceId) return;
				const group = snapshot.tabs.filter((tab) => tab.workspaceId === source.workspaceId).map((tab) => tab.id);
				const slots = new Set(group);
				const to = group.indexOf(target.id);
				group.splice(group.indexOf(id), 1);
				group.splice(to, 0, id);
				let index = 0;
				ids = ids.map((key) => slots.has(key) ? group[index++] : key);
				sync();
			}
			function blankDropAllowed(id, workspaceId) {
				const list = sessions.list.getSnapshot();
				const row = list.byId[id];
				const work = workspaces.list.getSnapshot();
				const owner = ownerOf(id, list);
				return !disposed && !!conversationService()?.input && ids.includes(id) && row?.blank === true && !row.running && row.origin !== "subagent" && !work.archivedSessionIds.includes(id) && work.items.some((workspace) => workspace.workspaceId !== owner && (workspaceId === void 0 || workspace.workspaceId === workspaceId));
			}
			function canMoveBlank(id, workspaceId) {
				return !movingBlanks.has(id) && blankDropAllowed(id, workspaceId);
			}
			function readBlankDraft(id) {
				const scope = sessions.scope?.(id);
				const state = scope && sessions.sessionOf?.(scope)?.getSnapshot();
				const input = scope && conversationService()?.input.for(scope);
				const draft = input?.state.getSnapshot();
				if (!state?.blank || state.running || state.removed || state.awaitingFirstTurn || state.pendingSubmissions?.length || !input || !draft || draft.phase !== "plain" && draft.phase !== "claimed" || draft.queue.length) throw new Error("The conversation is no longer available as a blank draft.");
				const draftDocument = input.draftSnapshot;
				if (!draftDocument && (draft.occurrences?.length || draft.phase === "claimed")) throw new Error("The host cannot transfer a structured draft.");
				return {
					input,
					draftDocument,
					text: draftDocument?.text ?? draft.draft,
					hasStructure: !!draftDocument && Boolean(draftDocument.references.length || draftDocument.quotes?.length || draftDocument.command !== void 0),
					attachmentIds: draft.attachmentIds
				};
			}
			async function moveBlank(id, workspaceId, beforeLanding, beforeId) {
				if (!canMoveBlank(id, workspaceId)) return;
				movingBlanks.add(id);
				schedule();
				let sourceRef;
				let targetRef;
				try {
					sourceRef = sessions.retain?.(id, { source: "dsh-tab-bar" });
					await sourceRef?.ready;
					if (!blankDropAllowed(id, workspaceId)) return;
					readBlankDraft(id);
					const targetId = await sessions.create({ workspaceId });
					if (!blankDropAllowed(id, workspaceId)) return;
					targetRef = sessions.retain?.(targetId, { source: "dsh-tab-bar" });
					await targetRef?.ready;
					if (!blankDropAllowed(id, workspaceId)) return;
					const from = readBlankDraft(id);
					const to = readBlankDraft(targetId);
					if (to.text || to.hasStructure || to.attachmentIds.length) throw new Error("The destination already has a draft.");
					if (from.hasStructure && !to.draftDocument) throw new Error("The host cannot transfer a structured draft.");
					const { attachmentIds } = from;
					const draft = to.draftDocument ? from.draftDocument ?? from.text : from.text;
					const hasDraft = Boolean(from.text || from.hasStructure);
					const conversation = conversationService();
					if (attachmentIds.length && !conversation?.rebindDraftFiles) throw new Error("The host cannot transfer draft attachments.");
					const activate = snapshot.activeId === id;
					let attachmentsAdded = false;
					let draftAttempted = false;
					try {
						if (attachmentIds.length) {
							if (!to.input.addAttachments(attachmentIds)) throw new Error("The destination refused the attachments.");
							attachmentsAdded = true;
							conversation?.rebindDraftFiles?.(targetId, attachmentIds, true);
						}
						if (hasDraft) {
							draftAttempted = true;
							to.input.setDraft(draft);
						}
						beforeLanding?.(targetId);
						if (activate) navigate(targetId, true);
					} catch (error) {
						try {
							if (draftAttempted) to.input.setDraft("");
						} finally {
							if (attachmentsAdded) try {
								conversation?.rebindDraftFiles?.(id, attachmentIds, true);
							} finally {
								for (const attachment of attachmentIds) to.input.removeAttachment(attachment);
							}
						}
						throw error;
					}
					if (hasDraft) from.input.setDraft("");
					for (const attachment of attachmentIds) from.input.removeAttachment(attachment);
					pendingOwners.set(targetId, workspaceId);
					if (beforeId === void 0) ids = ids.map((open) => open === id ? targetId : open);
					else {
						ids = ids.filter((open) => open !== id && open !== targetId);
						const anchor = beforeId && ownerOf(beforeId, sessions.list.getSnapshot()) === workspaceId ? ids.indexOf(beforeId) : -1;
						ids.splice(anchor >= 0 ? anchor : ids.length, 0, targetId);
					}
					recent = recent.map((open) => open === id ? targetId : open);
					if (targetRef && !references.has(targetId)) {
						references.set(targetId, targetRef);
						targetRef = void 0;
					}
					sync();
				} finally {
					sourceRef?.release();
					targetRef?.release();
					movingBlanks.delete(id);
					schedule();
				}
			}
			function toggleGroup(workspaceId) {
				if (disposed) return;
				sync();
				if (!workspaceId || !groupOrder.has(workspaceId)) return;
				if (collapsedWorkspaceIds.includes(workspaceId)) collapsedWorkspaceIds = collapsedWorkspaceIds.filter((id) => id !== workspaceId);
				else collapsedWorkspaceIds = [...collapsedWorkspaceIds, workspaceId];
				sync();
			}
			async function create(workspaceId) {
				if (disposed) return;
				const list = sessions.list.getSnapshot();
				const work = workspaces.list.getSnapshot();
				if (workspaceId !== void 0 && !work.items.some((item) => item.workspaceId === workspaceId)) throw new Error("The selected workspace is no longer available.");
				const target = workspaceId ?? defaultWorkspace(currentSession(list, hostActive), list, work);
				const navigation = layout.beginNavigation();
				const order = ++nextCreation;
				pendingCreations++;
				try {
					const id = await sessions.create(target ? { workspaceId: target } : {});
					if (disposed) return;
					if (target) pendingOwners.set(id, target);
					if (!ids.includes(id)) {
						const after = ids.findIndex((other) => (creationOrder.get(other) ?? -1) > order);
						if (after < 0) ids.push(id);
						else ids.splice(after, 0, id);
					}
					creationOrder.set(id, order);
					if (!navigation.aborted) navigate(id);
					sync();
				} finally {
					if (--pendingCreations === 0) creationOrder.clear();
				}
			}
			return {
				getSnapshot: () => snapshot,
				getWorkspaceSessions,
				subscribeWorkspaceSessions(notify) {
					if (disposed) return () => {};
					workspaceSessionListeners.add(notify);
					return () => {
						workspaceSessionListeners.delete(notify);
						if (!workspaceSessionListeners.size) workspaceSessionCache.clear();
					};
				},
				subscribe: (notify) => {
					if (disposed) return () => {};
					listeners.add(notify);
					return () => {
						listeners.delete(notify);
					};
				},
				observePanel(id) {
					if (layout.panelInfo || observedPanel === id) return;
					observedPanel = id;
					schedule();
				},
				open,
				openInCurrentTab,
				openDetached,
				closeForSession,
				canRefresh,
				refresh,
				close,
				closeToRight,
				move,
				canMoveBlank,
				moveBlank,
				toggleGroup,
				create,
				followStatus(source) {
					if (disposed) return () => {};
					statusSource = source;
					const stop = source.subscribe(schedule);
					sync();
					return () => {
						stop();
						if (statusSource !== source) return;
						statusSource = void 0;
						schedule();
					};
				},
				followPendingInteractions(source) {
					if (disposed) return () => {};
					pendingSource = source;
					const stop = source.subscribe(schedule);
					sync();
					return () => {
						stop();
						if (pendingSource !== source) return;
						pendingSource = void 0;
						schedule();
					};
				},
				dispose() {
					if (disposed) return;
					disposed = true;
					stopPanelWait();
					refreshWatch?.stop();
					refreshWatch = void 0;
					for (const stop of stops) stop();
					listeners.clear();
					workspaceSessionListeners.clear();
					workspaceSessionCache.clear();
					for (const ref of references.values()) ref.release();
					references.clear();
				}
			};
		}
		// \0dsh-css:src\client\empty.module.css?b30bebe1bf.mjs
		const css$5 = ".c8RkuW_panel{flex-direction:column;min-width:0;height:100%;min-height:0;display:flex}.c8RkuW_content{text-align:center;flex-direction:column;flex:1;justify-content:center;align-items:center;padding:24px;display:flex}.c8RkuW_title{color:var(--dsw-alias-label-primary,inherit);margin:0;font-size:18px;font-weight:600}.c8RkuW_hint{color:var(--dsw-alias-label-secondary,GrayText);margin:6px 0 0;font-size:14px;line-height:1.5}";
		const tagId$5 = "dsh-tab-bar/empty.module.css";
		if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId$5) + "]") === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "dsh-tab-bar";
			tag.dataset.pluginCss = tagId$5;
			tag.textContent = css$5;
			document.head.appendChild(tag);
		}
		var empty_module_css_b30bebe1bf_default = {
			"content": "c8RkuW_content",
			"hint": "c8RkuW_hint",
			"panel": "c8RkuW_panel",
			"title": "c8RkuW_title"
		};
		// src/client/EmptyPanel.tsx
		function EmptyPanel({ t }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				"data-dsh-tab-bar-empty": "",
				className: empty_module_css_b30bebe1bf_default.panel,
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: empty_module_css_b30bebe1bf_default.content,
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
						className: empty_module_css_b30bebe1bf_default.title,
						children: t("empty.title")
					}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: empty_module_css_b30bebe1bf_default.hint,
						children: t("empty.hint")
					})]
				})
			});
		}
		// src/client/tabMenu.ts
		/** Bridges the tab strip to the 0.2 shared context menu, whose session items match the sidebar's. */
		const SOURCE = "dsh-tab-bar";
		const PIN_KEYS = ["menu.pinSession", "menu.unpinSession"];
		/** Pin and unpin labels in the active language. An untranslated key is left out. */
		function workspacePinLabels(translate) {
			return PIN_KEYS.flatMap((key) => {
				const label = translate(key);
				return label === key ? [] : [label];
			});
		}
		/** Visible label of one menu row, skipping its icon and shortcut keycaps. */
		function menuRowLabel(button) {
			for (const child of button.children) {
				if (child.tagName !== "SPAN") continue;
				if (child.querySelector("svg, kbd")) continue;
				const text = child.textContent?.trim();
				if (text) return text;
			}
			return "";
		}
		/** Hide the host's pin actions and keep keyboard focus on a usable menu item. */
		function concealSessionPin(menu, labels) {
			if (!labels.length) return;
			const focused = menu.ownerDocument.activeElement;
			let moveFocus = false;
			for (const button of menu.querySelectorAll("button[role=\"menuitem\"]")) {
				if (!labels.includes(menuRowLabel(button))) continue;
				if (button === focused) moveFocus = true;
				const row = button.parentElement;
				if (row && row.getAttribute("role") !== "menu" && !row.hidden) row.hidden = true;
				if (!button.disabled) button.disabled = true;
			}
			if (moveFocus) menu.querySelector("button[role=\"menuitem\"]:not(:disabled)")?.focus({ preventScroll: true });
		}
		/**
		* The shared popup cannot drop another plugin's item, and action ids never reach the DOM.
		* Hide pin by the label the host rendered. The body observer lives only while a tab menu is
		* the active popup: the menu mounts a moment later, and a later render replaces its node.
		*/
		function watchSessionPin(labels) {
			if (typeof document === "undefined" || document.body === null) return () => {};
			let current;
			let rows;
			let frame = 0;
			const apply = () => {
				const menu = document.querySelector("[role=\"menu\"][data-context-menu]");
				if (menu !== current) {
					rows?.disconnect();
					rows = void 0;
					current = menu ?? void 0;
					if (menu) {
						rows = new MutationObserver(apply);
						rows.observe(menu, {
							attributes: true,
							subtree: true,
							attributeFilter: ["disabled", "hidden"]
						});
					}
				}
				if (menu) concealSessionPin(menu, labels());
			};
			const schedule = () => {
				if (!current?.isConnected) {
					if (frame) cancelAnimationFrame(frame);
					frame = 0;
					apply();
					return;
				}
				if (frame) return;
				frame = requestAnimationFrame(() => {
					frame = 0;
					apply();
				});
			};
			apply();
			const structure = new MutationObserver(schedule);
			structure.observe(document.body, {
				childList: true,
				subtree: true
			});
			return () => {
				if (frame) cancelAnimationFrame(frame);
				structure.disconnect();
				rows?.disconnect();
			};
		}
		/** The host owns the menu row and its permissions. Only a tab-originated activation opens the result. */
		function listenForTabFork(sourceId, fork, menus, lifetime) {
			if (typeof document === "undefined") return () => {};
			const opener = document.activeElement;
			const select = (event) => {
				const button = event.target instanceof Element ? event.target.closest("button[role=\"menuitem\"]") : null;
				const menu = button?.closest("[role=\"menu\"]");
				if (!button || !menu?.hasAttribute("data-context-menu") || button.disabled || button.getAttribute("aria-disabled") === "true" || button.closest("[hidden], [inert]")) return;
				const label = fork.translate("menu.fork");
				if (menuRowLabel(button) !== label || !fork.allowed(sourceId)) return;
				const candidates = [...menu.querySelectorAll("button[role=\"menuitem\"]")].filter((row) => {
					if (menuRowLabel(row) !== label || row.hasAttribute("aria-haspopup") || row.closest("[data-slot=\"contextMenu.content\"]")) return false;
					const icon = row.querySelector("[data-slot=\"contextMenu.icon\"]");
					if (!icon?.querySelector("svg[data-icon=\"dsw-icon-branch-outline-regular\"]")) return false;
					const owner = icon.getAttribute("data-plugin");
					return owner === null || owner === "@deepseek-ai/dsh-client-ui-workspace";
				});
				if (candidates.length !== 1 || candidates[0] !== button) return;
				event.preventDefault();
				event.stopPropagation();
				menus.close();
				if (opener instanceof HTMLElement && opener.isConnected && menu.contains(document.activeElement)) opener.focus({ preventScroll: true });
				openFork();
			};
			async function openFork() {
				try {
					const childId = await fork.create(sourceId);
					if (!lifetime.aborted) fork.open(childId, sourceId);
				} catch (error) {
					if (lifetime.aborted) return;
					if (error?.rpcError?.code === "session/migration-required") menus.notify(fork.translate("toast.forkRequiresOpen"), false, {
						label: fork.translate("toast.openForkSource"),
						run: () => {
							if (lifetime.aborted) return;
							if (fork.isArchived(sourceId)) menus.notify(fork.translate("toast.archivedNotOpenable"));
							else fork.open(sourceId);
						}
					});
					else menus.notify(fork.translate("shortcut.forkFailed"));
				}
			}
			document.addEventListener("click", select, true);
			return () => document.removeEventListener("click", select, true);
		}
		function createTabMenuBridge(options) {
			let host;
			let provider;
			return {
				open(sessionId, displayTitle, point) {
					if (!host) return false;
					host.open({
						kind: "session",
						value: {
							sessionId,
							displayTitle,
							source: SOURCE
						}
					}, point);
					return true;
				},
				provide(next) {
					provider = next;
				},
				attach(service) {
					host = service;
					const lifetime = new AbortController();
					const unregister = service.register({
						id: "dsh-tab-bar.tabs",
						target: "session",
						order: 1e4,
						observe: (target) => target.source === SOURCE && provider ? [provider.source] : [],
						resolve: (target) => target.source === SOURCE && provider ? provider.resolve(target.sessionId).map((action) => ({
							...action,
							afterContent: true
						})) : []
					});
					let stopWatch = () => {};
					const follow = () => {
						stopWatch();
						stopWatch = () => {};
						const current = service.active?.getSnapshot();
						if (current?.kind !== "session" || current.value.source !== SOURCE) return;
						const stopPin = options?.pinLabels && (options.watchPin ?? watchSessionPin)(options.pinLabels);
						const stopFork = options?.fork && current.value.sessionId ? listenForTabFork(current.value.sessionId, options.fork, service, lifetime.signal) : void 0;
						stopWatch = () => {
							stopPin?.();
							stopFork?.();
						};
					};
					const unsubscribe = service.active?.subscribe(follow) ?? (() => {});
					follow();
					return () => {
						lifetime.abort();
						stopWatch();
						unsubscribe();
						unregister();
						if (host === service) host = void 0;
					};
				}
			};
		}
		// docs/tab-mark-index.png
		var tab_mark_index_default = "data:image/png;base64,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";
		// src/client/timelineInstaller.ts
		const TIMELINE_PACKAGE = "dsh-timeline";
		const npmRegistry = "https://registry.npmjs.org/";
		const publishedVersion = /^\d+\.\d+\.\d+(?:-[\da-z-]+(?:\.[\da-z-]+)*)?(?:\+[\da-z-]+(?:\.[\da-z-]+)*)?$/i;
		function rpcValue(reply) {
			if (!reply.ok) throw new Error(reply.error.message);
			return reply.value;
		}
		function createTimelineInstaller(ctx) {
			const initial = {
				inventory: "unavailable",
				installed: false,
				pending: false,
				error: null
			};
			const listeners = /* @__PURE__ */ new Set();
			let state = initial;
			let connection;
			let revision = 0;
			function update(changes) {
				state = {
					...state,
					...changes
				};
				for (const listener of listeners) listener();
			}
			async function refresh() {
				if (!connection) return;
				const current = ++revision;
				if (state.inventory === "failed") update({ inventory: "loading" });
				try {
					const bundles = rpcValue(await connection.manager.listBundles());
					if (current !== revision) return;
					const installed = bundles.some((bundle) => bundle.name === "dsh-timeline" && (bundle.installed || bundle.availability === "profile" || bundle.availability === "installation"));
					update({
						inventory: "ready",
						installed,
						error: installed ? null : state.error
					});
				} catch {
					if (current === revision) update({ inventory: "failed" });
				}
			}
			ctx.inject(["remote", "remote.pluginManager"], (scope) => {
				scope.effect(() => {
					const remote = scope.get("remote");
					const active = { manager: remote.pluginManager };
					connection = active;
					const recheck = () => {
						if (listeners.size) refresh();
					};
					const unsubscribe = remote.$on("plugin-manager/changed", recheck);
					const reset = scope.on("connection/reset", recheck);
					globalThis.window?.addEventListener("focus", recheck);
					update({
						...initial,
						inventory: "loading"
					});
					recheck();
					return () => {
						unsubscribe();
						reset();
						globalThis.window?.removeEventListener("focus", recheck);
						if (connection === active) {
							connection = void 0;
							revision++;
							update(initial);
						}
					};
				}, "dsh-tab-bar: recommended plugin inventory");
			});
			async function install() {
				if (!connection || state.inventory !== "ready" || state.pending || state.installed) return;
				const active = connection;
				const { manager } = active;
				update({
					pending: true,
					error: null
				});
				try {
					const info = rpcValue(await manager.inspect(TIMELINE_PACKAGE, { registry: npmRegistry }));
					if (active !== connection) return;
					if (info.status !== "accepted") {
						update({ error: {
							message: info.reason,
							problem: info.problem
						} });
						return;
					}
					if (info.registry !== npmRegistry || info.name !== "dsh-timeline" || info.bundle !== true || typeof info.version !== "string" || !publishedVersion.test(info.version)) throw new Error();
					const requestId = globalThis.crypto?.randomUUID?.();
					const options = {
						registry: npmRegistry,
						enabled: true,
						expected: {
							name: TIMELINE_PACKAGE,
							version: info.version
						},
						...requestId && { requestId }
					};
					let result;
					try {
						result = rpcValue(await manager.installBundle("dsh-timeline@" + info.version, options));
					} catch (error) {
						if (!requestId || active !== connection) throw error;
						result = rpcValue(await manager.waitForInstall(requestId));
						if (!result) throw error;
					}
					if (![
						"applied",
						"restart-required",
						"overridden"
					].includes(result.application)) throw new Error(result.error?.diagnostic || result.error?.code);
				} catch (error) {
					if (active === connection) update({ error: { message: error instanceof Error ? error.message : void 0 } });
				} finally {
					if (active === connection) {
						await refresh();
						if (active === connection) update({ pending: false });
					}
				}
			}
			return {
				getSnapshot: () => state,
				subscribe(listener) {
					listeners.add(listener);
					if (listeners.size === 1) refresh();
					return () => {
						listeners.delete(listener);
					};
				},
				refresh,
				install
			};
		}
		// \0dsh-css:src\client\about.module.css?57f77449db.mjs
		const css$4 = ".JoUGrW_dialog{--about-bg:var(--dsw-alias-bg-base,Canvas);--about-text:var(--dsw-alias-label-primary,CanvasText);--about-muted:var(--dsw-alias-label-secondary,CanvasText);--about-edge:var(--dsw-alias-border-l3,ButtonBorder);--about-soft:color-mix(in srgb, var(--about-text) 4%, var(--about-bg));--about-hover:var(--dsw-alias-interactive-bg-hover,color-mix(in srgb, currentColor 8%, transparent));--about-focus:var(--dsw-focus-ring-color,Highlight);--about-gutter:clamp(16px, 4vw, 24px);--about-inset:12px;box-sizing:border-box;border:1px solid var(--about-edge);background:var(--about-bg);max-block-size:calc(100% - 24px);inline-size:480px;max-inline-size:calc(100% - 24px);box-shadow:var(--dsw-shadow-lv3,0 20px 64px #00000038);color:var(--about-text);font:inherit;border-radius:18px;margin:auto;padding:0;overflow:hidden}.JoUGrW_dialog[open]{grid-template-rows:auto minmax(0,1fr);display:grid}.JoUGrW_dialog::backdrop{background:#0d132470}.JoUGrW_header{padding:18px var(--about-gutter) 10px;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:10px;display:grid}.JoUGrW_mark{display:block}.JoUGrW_header h2{overflow-wrap:anywhere;margin:0;font-size:20px;font-weight:650;line-height:1.25}.JoUGrW_close{block-size:36px;inline-size:36px;color:var(--about-muted);cursor:pointer;background:0 0;border:0;border-radius:8px;place-items:center;margin-inline-end:-5px;padding:0;display:grid}.JoUGrW_dialog svg{fill:none;stroke:currentColor;stroke-width:1.5px;stroke-linecap:round;stroke-linejoin:round;display:block}.JoUGrW_close svg{inline-size:16px}.JoUGrW_scrollArea{overscroll-behavior:contain;overflow:auto}.JoUGrW_content{padding:0 var(--about-gutter) 18px}.JoUGrW_intro,.JoUGrW_pluginRow p{overflow-wrap:anywhere;word-break:keep-all}.JoUGrW_intro{max-inline-size:25em;color:var(--about-muted);text-wrap:balance;margin:0 0 15px;font-size:14px;line-height:1.55}.JoUGrW_recommend h3,.JoUGrW_pluginRow strong{margin:0;font-size:14px;font-weight:600;line-height:1.4}.JoUGrW_pluginRow p{color:var(--about-muted);text-wrap:pretty;margin:4px 0 0;font-size:13px;line-height:1.55}.JoUGrW_repository,.JoUGrW_pluginAction,.JoUGrW_starAction{color:var(--about-text);font-size:13px;font-weight:500;line-height:1.4;text-decoration:none}.JoUGrW_repository{box-sizing:border-box;min-block-size:40px;padding:6px var(--about-inset);background:var(--about-hover);border-radius:8px;grid-template-columns:20px minmax(0,1fr) auto;align-items:center;gap:10px;margin-block:5px 9px;display:grid;position:relative}.JoUGrW_repoIcon{inline-size:18px;color:var(--about-muted);justify-self:center}.JoUGrW_repositoryTitle{font-weight:600}.JoUGrW_starAction:after{content:\"\";position:absolute;inset:0}.JoUGrW_arrow{inline-size:13px;color:var(--about-muted);flex:none}.JoUGrW_recommend{border-block-start:1px solid var(--about-edge);padding-block-start:12px;container-type:inline-size}.JoUGrW_pluginList{padding-inline:var(--about-inset);border:1px solid var(--about-edge);border-radius:12px;margin:9px 0 0;list-style:none}.JoUGrW_pluginRow{overflow-wrap:anywhere;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:8px 10px;padding-block:12px;display:grid}.JoUGrW_pluginRow+.JoUGrW_pluginRow{border-block-start:1px solid var(--about-edge)}.JoUGrW_pluginActions{flex-wrap:wrap;gap:6px;display:flex}.JoUGrW_pluginAction,.JoUGrW_starAction{border:1px solid var(--about-edge);corner-shape:round;background:var(--dsw-static-neutral-bluish-1000,#0f1115);color:#fff;white-space:nowrap;cursor:pointer;border-radius:999px;justify-content:center;align-items:center;gap:3px;min-block-size:32px;padding-inline:9px;font-family:inherit;display:inline-flex}.JoUGrW_pluginAction .JoUGrW_arrow{color:currentColor}.JoUGrW_pluginAction:disabled{background:var(--about-soft);color:var(--about-muted);cursor:default;border-color:#0000}.JoUGrW_pluginRow .JoUGrW_installError{color:var(--dsw-alias-state-warn-label,var(--about-text));grid-column:1/-1}.JoUGrW_installError a{color:inherit}.JoUGrW_close:focus-visible,.JoUGrW_starAction:focus-visible,.JoUGrW_pluginAction:focus-visible{outline:2px solid var(--about-focus);outline-offset:2px}@media (hover:hover){.JoUGrW_close:hover{background:var(--about-hover)}.JoUGrW_pluginAction:not(:disabled):hover{background:var(--dsw-static-neutral-bluish-850,#2c2c2e)}}@container (width<=370px){.JoUGrW_pluginRow{grid-template-columns:minmax(0,1fr)}}@media (prefers-reduced-motion:no-preference){.JoUGrW_dialog[open]{animation:.15s ease-out JoUGrW_about-in}@keyframes JoUGrW_about-in{0%{opacity:0;transform:translateY(5px)}}}";
		const tagId$4 = "dsh-tab-bar/about.module.css";
		if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId$4) + "]") === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "dsh-tab-bar";
			tag.dataset.pluginCss = tagId$4;
			tag.textContent = css$4;
			document.head.appendChild(tag);
		}
		var about_module_css_57f77449db_default = {
			"about-in": "JoUGrW_about-in",
			"arrow": "JoUGrW_arrow",
			"close": "JoUGrW_close",
			"content": "JoUGrW_content",
			"dialog": "JoUGrW_dialog",
			"header": "JoUGrW_header",
			"installError": "JoUGrW_installError",
			"intro": "JoUGrW_intro",
			"mark": "JoUGrW_mark",
			"pluginAction": "JoUGrW_pluginAction",
			"pluginActions": "JoUGrW_pluginActions",
			"pluginList": "JoUGrW_pluginList",
			"pluginRow": "JoUGrW_pluginRow",
			"recommend": "JoUGrW_recommend",
			"repoIcon": "JoUGrW_repoIcon",
			"repository": "JoUGrW_repository",
			"repositoryTitle": "JoUGrW_repositoryTitle",
			"scrollArea": "JoUGrW_scrollArea",
			"starAction": "JoUGrW_starAction"
		};
		// \0dsh-css:src\client\tabs.module.css?75f47fabf9.mjs
		const css$3 = "._6JkeCq_mount{pointer-events:auto;flex:none;width:100%;min-width:0;container-type:inline-size}._6JkeCq_strip{--tabs-page:var(--dsw-alias-bg-base,Canvas);--tabs-text:var(--dsw-alias-label-primary,CanvasText);--tabs-frame:light-dark(#f9fafb,color-mix(in srgb, var(--dsw-specific-sidebar-fill,Canvas), var(--dsw-alias-label-primary,CanvasText) 6%));--tabs-ink:var(--dsw-alias-label-secondary,CanvasText);--tabs-muted:var(--dsw-alias-label-tertiary,GrayText);--tabs-edge:var(--dsw-alias-border-l3,ButtonBorder);--tabs-divider:color-mix(in srgb, var(--tabs-text) 24%, transparent);--tabs-hover:var(--dsw-alias-interactive-bg-hover,color-mix(in srgb, currentColor 8%, transparent));--tabs-pressed:var(--dsw-alias-interactive-bg-active,var(--tabs-hover));--tabs-face-hover:color-mix(in srgb, var(--tabs-text) 11%, transparent);--tabs-face-pressed:color-mix(in srgb, var(--tabs-text) 15%, transparent);--tabs-focus:var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary,Highlight));--tabs-group-wing:12px;--tabs-leading-clearance:max(0px, var(--dsh-frame-leading-clearance,0px));--tabs-strip-height:42px;--tabs-rail-width:2px;--tabs-gap:1px;isolation:isolate;box-sizing:border-box;min-width:0;height:var(--tabs-strip-height);padding-inline:var(--tabs-leading-clearance) 8px;background:var(--tabs-frame);color:var(--tabs-ink);font:inherit;align-items:flex-end;display:flex;position:relative}._6JkeCq_strip:before{content:\"\";z-index:-1;inset-inline:0;background:var(--tabs-edge);pointer-events:none;height:1px;position:absolute;bottom:0}._6JkeCq_strip:has(>._6JkeCq_list:not([data-overflow-start])>._6JkeCq_groupControls:first-child):after{content:\"\";width:var(--tabs-leading-clearance);height:var(--tabs-rail-width);background:var(--group-rail);pointer-events:none;position:absolute;inset-block-end:0;inset-inline-start:0}._6JkeCq_list{--tabs-list-start:10px;box-sizing:border-box;min-width:0;height:100%;padding-inline:var(--tabs-list-start) var(--tabs-group-wing);overscroll-behavior-x:contain;scrollbar-width:none;-webkit-app-region:no-drag;flex:0 auto;align-items:flex-end;display:flex;overflow:auto hidden}._6JkeCq_list:has(>:last-child:not([data-active])){padding-inline-end:6px}._6JkeCq_list::-webkit-scrollbar,._6JkeCq_list:empty{display:none}._6JkeCq_list[data-overflow-start]{--tabs-fade-left:transparent}._6JkeCq_list[data-overflow-end]{--tabs-fade-right:transparent}._6JkeCq_list:is([data-overflow-start],[data-overflow-end]){mask-image:linear-gradient(to right, var(--tabs-fade-left,black), black 10px, black calc(100% - 10px), var(--tabs-fade-right,black))}._6JkeCq_groupControls,._6JkeCq_item{height:36px}._6JkeCq_groupControls,._6JkeCq_strip ._6JkeCq_tab{font-size:var(--dsh-content-font-size-secondary,13px);line-height:1.4}._6JkeCq_item{isolation:isolate;--tabs-ideal-width:176px;flex:0 1 var(--tabs-close-width,var(--tabs-ideal-width));box-sizing:border-box;width:var(--tabs-close-width,var(--tabs-ideal-width));user-select:none;min-width:88px;display:flex;position:relative;container:_6JkeCq_dsh-session-tab/inline-size}._6JkeCq_item+._6JkeCq_item{margin-inline-start:var(--tabs-gap)}._6JkeCq_item[data-active]{z-index:1;color:var(--tabs-text)}._6JkeCq_item[data-settling]{z-index:2}._6JkeCq_item[data-dragging]{z-index:3;will-change:transform;pointer-events:none}._6JkeCq_list[data-reordering],._6JkeCq_list[data-reordering] button{cursor:grabbing}[data-dsh-tab-workspace-drop]{outline:2px solid var(--dsw-alias-state-business-primary,Highlight);outline-offset:-2px;border-radius:8px}._6JkeCq_item[data-dragging]:not([data-active]) ._6JkeCq_tab{background:var(--tabs-page);color:var(--tabs-text);box-shadow:inset 0 0 0 1px var(--tabs-edge);border-radius:8px 8px 0 0}._6JkeCq_item[data-dragging]:before,._6JkeCq_item[data-dragging]+._6JkeCq_item:before{visibility:hidden}@media (prefers-reduced-motion:no-preference){._6JkeCq_list[data-reordering]>:not([data-dragging]){transition:transform .14s cubic-bezier(.2,.7,.2,1)}}._6JkeCq_strip,._6JkeCq_groupControls,._6JkeCq_item{--group-rail:var(--workspace-line,var(--tabs-muted))}._6JkeCq_surface{--tab-wing:8px;--tab-foot-height:10px;--tab-outline:var(--tabs-edge);--tab-outline-width:1px;inset:0 calc(0px - var(--tab-wing));z-index:-1;pointer-events:none;position:absolute}._6JkeCq_item[data-tab-workspace]:not([data-tab-workspace=\"\"]) ._6JkeCq_surface{--tab-wing:var(--tabs-group-wing);--tab-foot-height:12px;--tab-outline:var(--group-rail);--tab-outline-width:var(--tabs-rail-width)}._6JkeCq_surface svg{z-index:1;position:absolute;bottom:0;left:0}._6JkeCq_surface svg:last-child{left:auto;right:0;transform:scaleX(-1)}._6JkeCq_surfaceCenter{inset:0 var(--tab-wing);background:var(--tabs-page);border-radius:9px 9px 0 0;position:absolute}._6JkeCq_surfaceCenter:before{content:\"\";inset:0 0 var(--tab-foot-height);border:var(--tab-outline-width) solid var(--tab-outline);border-radius:inherit;border-bottom:0;position:absolute}._6JkeCq_item:not([data-active])+._6JkeCq_item:not([data-active]):before{content:\"\";inset-inline-start:calc(0px - var(--tabs-gap) / 2 - .5px);background:var(--tabs-divider);pointer-events:none;width:1px;height:14px;position:absolute;top:calc(50% - 7px)}._6JkeCq_strip button{appearance:none;color:inherit;font:inherit;cursor:pointer;-webkit-app-region:no-drag;background:0 0;border:0}._6JkeCq_strip button:focus-visible{outline:2px solid var(--tabs-focus);outline-offset:-2px}._6JkeCq_groupControls{--group-gap:7px;box-sizing:border-box;margin-inline:calc(var(--tabs-group-wing) + 12px) var(--group-gap);color:var(--workspace-ink,var(--tabs-page));user-select:none;flex:none;align-items:center;font-weight:500;display:inline-flex;position:relative}._6JkeCq_groupControls:first-child{margin-inline-start:0}._6JkeCq_strip ._6JkeCq_groupHeader{--group-face-inset:2px;--group-highlight-shadow:inset 0 0 0 100px color-mix(in srgb, var(--workspace-ink,currentColor) 14%, transparent);isolation:isolate;box-sizing:border-box;min-block-size:28px;max-inline-size:96px;padding:var(--group-face-inset) 7px;border-radius:6px;grid-auto-flow:column;align-content:center;align-items:center;gap:4px;display:grid;position:relative}._6JkeCq_groupHeader:before{content:\"\";z-index:-1;inset:var(--group-face-inset) 0;background:var(--workspace-color,var(--tabs-muted));pointer-events:none;border-radius:6px;position:absolute}._6JkeCq_groupHeader[aria-controls]:before{box-shadow:var(--group-highlight-shadow)}._6JkeCq_groupName{min-width:0;text-overflow:ellipsis;white-space:nowrap;max-inline-size:8em;overflow:hidden}._6JkeCq_groupCount{box-sizing:border-box;corner-shape:round;background:color-mix(in srgb, var(--workspace-color,var(--tabs-muted)) 18%, var(--tabs-page));min-block-size:16px;min-inline-size:16px;color:var(--tabs-text);font-variant-numeric:tabular-nums;border-radius:999px;place-items:center;padding-inline:4px;font-size:.85em;font-weight:600;line-height:1;display:inline-grid}._6JkeCq_groupControls:after,._6JkeCq_item[data-tab-workspace]:not([data-tab-workspace=\"\"],[data-active]) ._6JkeCq_tab:after{content:\"\";height:var(--tabs-rail-width);background:var(--group-rail);pointer-events:none;position:absolute}._6JkeCq_groupControls:after{border-radius:var(--tabs-rail-width);inset-block-end:0;inset-inline:-4px 2px}._6JkeCq_groupControls:first-child:after{border-start-start-radius:0;border-end-start-radius:0;inset-inline-start:calc(0px - var(--tabs-list-start))}._6JkeCq_groupControls:has(+._6JkeCq_item[data-tab-workspace]:not([data-tab-workspace=\"\"])):after{border-start-end-radius:0;border-end-end-radius:0;inset-inline-end:calc(0px - var(--group-gap))}._6JkeCq_item[data-tab-workspace]:not([data-tab-workspace=\"\"],[data-active]) ._6JkeCq_tab:after{inset-block-end:0;inset-inline:0}._6JkeCq_item[data-tab-workspace]:not([data-tab-workspace=\"\"])+._6JkeCq_item[data-tab-workspace]:not([data-tab-workspace=\"\"],[data-active]) ._6JkeCq_tab:after{inset-inline-start:calc(0px - var(--tabs-gap))}._6JkeCq_item:not(:has(+._6JkeCq_item[data-tab-workspace]:not([data-tab-workspace=\"\"]))) ._6JkeCq_tab:after{border-start-end-radius:var(--tabs-rail-width);border-end-end-radius:var(--tabs-rail-width)}._6JkeCq_item:not([data-active]):has(+._6JkeCq_groupControls) ._6JkeCq_tab:after{inset-inline-end:calc(0px - var(--tabs-group-wing))}._6JkeCq_groupControls:has(+._6JkeCq_groupControls):after{inset-inline-end:calc(0px - var(--group-gap) - var(--tabs-group-wing))}._6JkeCq_groupControls:has(+._6JkeCq_item:is([data-tab-workspace=\"\"],[data-tab-panel])),._6JkeCq_item[data-tab-workspace]:not([data-tab-workspace=\"\"]):has(+._6JkeCq_item:is([data-tab-workspace=\"\"],[data-tab-panel])){margin-inline-end:var(--tabs-group-wing)}._6JkeCq_strip ._6JkeCq_tab{min-width:0;height:100%;padding-block:0;padding-inline:var(--tab-leading-inset,12px) 31px;text-align:start;border-radius:8px;flex:auto;align-items:center;column-gap:6px;font-weight:400;display:flex}._6JkeCq_item[data-active] ._6JkeCq_tab{font-weight:500}._6JkeCq_tabCaption{align-items:center;gap:3px;min-width:0;display:flex}._6JkeCq_title{text-overflow:ellipsis;white-space:nowrap;min-width:0;overflow:hidden}._6JkeCq_strip :is(._6JkeCq_close,._6JkeCq_refresh){position:absolute;top:50%;transform:translateY(-50%)}._6JkeCq_unread{pointer-events:none;animation:_6JkeCq_unread-in .2s var(--ds-ease-out,ease-out);flex:none}._6JkeCq_waitingDot{pointer-events:none;margin-inline:2px}@keyframes _6JkeCq_unread-in{0%{opacity:0;transform:scale(.4)}}._6JkeCq_conversationIcon,._6JkeCq_status,._6JkeCq_navigationIcon{pointer-events:none;flex:none;width:14px;height:14px}._6JkeCq_navigationIcon{place-items:center;display:inline-grid}._6JkeCq_navigationIconSeat{display:contents}._6JkeCq_navigationIcon svg{width:14px;height:14px;display:block}._6JkeCq_navigationIcon:has(._6JkeCq_navigationIconSeat>svg)>svg{display:none}._6JkeCq_conversationIcon{fill:none;stroke:currentColor;stroke-width:1.5px;stroke-linejoin:round}._6JkeCq_status{color:var(--dsw-static-deepseek-450,#4d6bfe);overflow:visible}._6JkeCq_status circle{fill:none;stroke:currentColor;stroke-width:2px}._6JkeCq_statusTrack{opacity:.16}._6JkeCq_statusArc{stroke-linecap:round;stroke-dasharray:6 100;transform-box:fill-box;transform-origin:50%;animation:1.6s linear infinite _6JkeCq_status-spin,1.2s ease-in-out infinite _6JkeCq_status-sweep}@keyframes _6JkeCq_status-spin{to{transform:rotate(360deg)}}@keyframes _6JkeCq_status-sweep{0%{stroke-dasharray:6 100;stroke-dashoffset:0}50%{stroke-dasharray:56 100;stroke-dashoffset:-16px}to{stroke-dasharray:6 100;stroke-dashoffset:-94px}}._6JkeCq_strip ._6JkeCq_close,._6JkeCq_strip ._6JkeCq_refresh,._6JkeCq_strip ._6JkeCq_add,._6JkeCq_strip ._6JkeCq_about{corner-shape:round;color:var(--tabs-muted);border-radius:50%;flex:none;place-items:center;padding:0;display:inline-grid}._6JkeCq_strip ._6JkeCq_close{width:24px;height:24px;inset-inline-end:5px}._6JkeCq_strip ._6JkeCq_refresh{width:24px;height:24px;opacity:var(--tab-refresh-opacity,0);pointer-events:var(--tab-refresh-hit,none);inset-inline-start:calc(var(--tab-leading-inset,12px) - 5px)}._6JkeCq_item:has(>._6JkeCq_refresh) ._6JkeCq_conversationIcon{opacity:calc(1 - var(--tab-refresh-opacity,0))}._6JkeCq_list:not([data-reordering]) ._6JkeCq_item:has(>._6JkeCq_refresh:is(:focus-visible,[data-refreshing])){--tab-refresh-opacity:1;--tab-refresh-hit:auto}._6JkeCq_strip ._6JkeCq_refresh[data-refreshing]{cursor:progress}._6JkeCq_refresh[data-refreshing] svg{animation:.9s linear infinite _6JkeCq_status-spin}._6JkeCq_strip ._6JkeCq_add,._6JkeCq_strip ._6JkeCq_about{width:28px;height:28px;color:var(--tabs-ink);border-radius:12px;align-self:flex-end;margin-block-end:4px}._6JkeCq_strip ._6JkeCq_about{position:relative;inset-inline-end:4px}._6JkeCq_rightActions{flex:none;align-items:flex-end;gap:6px;margin-inline-start:auto;display:flex}._6JkeCq_rightActions:has(>._6JkeCq_update){padding-inline-start:10px}._6JkeCq_strip ._6JkeCq_update{box-sizing:border-box;corner-shape:round;color:light-dark(#2349ae,#bad0ff);height:28px;font:inherit;white-space:nowrap;-webkit-app-region:no-drag;background:light-dark(#eef3ff,#222f4e);border:1px solid light-dark(#c5d4f4,#3d507c);border-radius:999px;flex:none;justify-content:center;align-items:center;gap:4px;margin-block-end:4px;padding-inline:8px 10px;font-size:12px;font-weight:600;line-height:1.15;text-decoration:none;display:inline-flex}._6JkeCq_strip ._6JkeCq_update:focus-visible{outline:2px solid var(--tabs-focus);outline-offset:1px}._6JkeCq_strip ._6JkeCq_update:active{background:light-dark(#d9e6ff,#344873);border-color:light-dark(#a1b8ea,#637fb8)}._6JkeCq_update svg{fill:none;stroke:currentColor;stroke-width:1.5px;stroke-linecap:round;stroke-linejoin:round;flex:none;width:14px;height:14px;display:block}._6JkeCq_list:empty+._6JkeCq_add{margin-inline-start:12px}._6JkeCq_close svg,._6JkeCq_refresh svg,._6JkeCq_add svg,._6JkeCq_about svg{fill:none;stroke:currentColor;stroke-width:1.5px;stroke-linecap:round;width:14px;height:14px;display:block}._6JkeCq_add svg,._6JkeCq_about svg{width:16px;height:16px}._6JkeCq_error{z-index:1100;box-sizing:border-box;border:1px solid var(--dsw-alias-border-l3,ButtonBorder);background:var(--dsw-alias-bg-layer-2,Canvas);max-width:min(480px,100vw - 16px);box-shadow:var(--dsw-shadow-lv3,0 8px 24px #0000001a);color:var(--dsw-alias-label-primary,CanvasText);pointer-events:none;font-size:var(--dsh-content-font-size-secondary,13px);border-radius:8px;padding:6px 10px;line-height:1.4;position:fixed}._6JkeCq_hint{z-index:1100;background:var(--dsw-alias-tooltip-bg,InfoBackground);width:max-content;max-width:min(50vw,360px);color:var(--dsw-static-neutral-bluish-00,InfoText);overflow-wrap:break-word;pointer-events:none;animation:_6JkeCq_hint-in .15s var(--ds-ease-in-out,ease-in-out);border-radius:8px;padding:3px 7px;font-size:13px;line-height:20px;position:fixed}@keyframes _6JkeCq_hint-in{0%{opacity:0}}._6JkeCq_menuAnchor{position:fixed;top:0;left:0}@media (hover:hover) and (pointer:fine){._6JkeCq_groupControls,._6JkeCq_strip ._6JkeCq_tab{padding-block-end:4px}._6JkeCq_strip :is(._6JkeCq_close,._6JkeCq_refresh){top:calc(50% - 2px)}._6JkeCq_strip :is(._6JkeCq_add,._6JkeCq_about,._6JkeCq_update){margin-block-end:6px}._6JkeCq_item:not([data-active])+._6JkeCq_item:not([data-active]):before{top:calc(50% - 9px)}._6JkeCq_item:not([data-active]):after{content:\"\";z-index:-1;background:var(--tabs-face-hover);opacity:0;pointer-events:none;border-radius:15px;position:absolute;inset:2px 4px 6px}._6JkeCq_list:not([data-reordering]) ._6JkeCq_item:not([data-active],[data-settling]):hover:after{opacity:1}._6JkeCq_item:has(>._6JkeCq_tab:active):after{background:var(--tabs-face-pressed)}._6JkeCq_item:hover:before,._6JkeCq_item:hover+._6JkeCq_item:before{opacity:0}._6JkeCq_list:not([data-reordering]) ._6JkeCq_item:hover:has(>._6JkeCq_refresh){--tab-refresh-opacity:1;--tab-refresh-hit:auto}._6JkeCq_strip :is(._6JkeCq_close,._6JkeCq_refresh):before{content:\"\";z-index:-1;corner-shape:round;pointer-events:none;border-radius:50%;position:absolute;inset:2px}._6JkeCq_list:not([data-reordering]) :is(._6JkeCq_close,._6JkeCq_refresh):hover:before{background:var(--tabs-pressed)}._6JkeCq_list:not([data-reordering]) :is(._6JkeCq_close,._6JkeCq_refresh):active:before{background:var(--dsw-alias-interactive-bg-hover-accent,var(--tabs-pressed))}._6JkeCq_strip ._6JkeCq_add:hover{background:var(--tabs-hover)}._6JkeCq_strip ._6JkeCq_groupHeader:hover:before{box-shadow:var(--group-highlight-shadow)}._6JkeCq_strip :is(._6JkeCq_add,._6JkeCq_about):active{background:var(--tabs-pressed)}._6JkeCq_strip :is(._6JkeCq_close,._6JkeCq_refresh,._6JkeCq_add,._6JkeCq_about):hover{color:var(--tabs-text)}._6JkeCq_strip ._6JkeCq_about:hover:not(:active){background:var(--tabs-hover)}._6JkeCq_strip ._6JkeCq_update:hover:not(:active){background:light-dark(#e4ecff,#2a3b60);border-color:light-dark(#afc3ef,#576fa4)}@media (prefers-reduced-motion:no-preference){._6JkeCq_item:before,._6JkeCq_item:after{transition:opacity var(--ds-transition-duration-fast,.1s) ease-out}}}@media (hover:none),(pointer:coarse){._6JkeCq_strip{--tabs-strip-height:48px}._6JkeCq_strip ._6JkeCq_groupHeader{--group-face-inset:6px;min-block-size:40px}._6JkeCq_groupControls,._6JkeCq_item{height:44px}._6JkeCq_strip ._6JkeCq_close{width:32px;height:32px;inset-inline-end:0}._6JkeCq_strip :is(._6JkeCq_add,._6JkeCq_about){width:36px;height:36px}._6JkeCq_strip ._6JkeCq_update{height:36px}._6JkeCq_strip ._6JkeCq_tab{padding-inline-end:34px}}@media (prefers-reduced-motion:reduce){._6JkeCq_statusArc{stroke-dasharray:70 100;animation:none}._6JkeCq_refresh[data-refreshing] svg,._6JkeCq_unread,._6JkeCq_hint{animation:none}}@container _6JkeCq_dsh-session-tab (width<=108px){._6JkeCq_strip :is(._6JkeCq_tab,._6JkeCq_refresh){--tab-leading-inset:7px}._6JkeCq_strip ._6JkeCq_tab{column-gap:4px}._6JkeCq_tabCaption{gap:2px}}@container (width<=520px){._6JkeCq_item{--tabs-ideal-width:150px;min-width:84px}._6JkeCq_groupName{max-inline-size:6em}}@container (width<=360px){._6JkeCq_groupName{max-inline-size:4em}._6JkeCq_strip ._6JkeCq_update{white-space:normal;max-inline-size:58px;padding-inline:4px;font-size:11px}._6JkeCq_update svg{display:none}._6JkeCq_updateText{text-align:center}}@media (forced-colors:active){._6JkeCq_strip{--tabs-frame:Canvas;--tabs-page:Canvas;--tabs-edge:ButtonText;--tabs-divider:ButtonBorder;--tabs-focus:Highlight}._6JkeCq_surface,._6JkeCq_strip:after,._6JkeCq_groupControls:after,._6JkeCq_tab:after{forced-color-adjust:none}._6JkeCq_strip,._6JkeCq_groupControls,._6JkeCq_item{--group-rail:ButtonText}._6JkeCq_groupHeader:before{border:1px solid buttontext}._6JkeCq_groupHeader[aria-controls]:before{border-color:highlight}._6JkeCq_status{color:highlight}}";
		const tagId$3 = "dsh-tab-bar/tabs.module.css";
		if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId$3) + "]") === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "dsh-tab-bar";
			tag.dataset.pluginCss = tagId$3;
			tag.textContent = css$3;
			document.head.appendChild(tag);
		}
		var tabs_module_css_75f47fabf9_default = {
			"about": "_6JkeCq_about",
			"add": "_6JkeCq_add",
			"close": "_6JkeCq_close",
			"conversationIcon": "_6JkeCq_conversationIcon",
			"dsh-session-tab": "_6JkeCq_dsh-session-tab",
			"error": "_6JkeCq_error",
			"groupControls": "_6JkeCq_groupControls",
			"groupCount": "_6JkeCq_groupCount",
			"groupHeader": "_6JkeCq_groupHeader",
			"groupName": "_6JkeCq_groupName",
			"hint": "_6JkeCq_hint",
			"hint-in": "_6JkeCq_hint-in",
			"item": "_6JkeCq_item",
			"list": "_6JkeCq_list",
			"menuAnchor": "_6JkeCq_menuAnchor",
			"mount": "_6JkeCq_mount",
			"navigationIcon": "_6JkeCq_navigationIcon",
			"navigationIconSeat": "_6JkeCq_navigationIconSeat",
			"refresh": "_6JkeCq_refresh",
			"rightActions": "_6JkeCq_rightActions",
			"status": "_6JkeCq_status",
			"status-spin": "_6JkeCq_status-spin",
			"status-sweep": "_6JkeCq_status-sweep",
			"statusArc": "_6JkeCq_statusArc",
			"statusTrack": "_6JkeCq_statusTrack",
			"strip": "_6JkeCq_strip",
			"surface": "_6JkeCq_surface",
			"surfaceCenter": "_6JkeCq_surfaceCenter",
			"tab": "_6JkeCq_tab",
			"tabCaption": "_6JkeCq_tabCaption",
			"title": "_6JkeCq_title",
			"unread": "_6JkeCq_unread",
			"unread-in": "_6JkeCq_unread-in",
			"update": "_6JkeCq_update",
			"updateText": "_6JkeCq_updateText",
			"waitingDot": "_6JkeCq_waitingDot"
		};
		// src/client/AboutDialog.tsx
		const AUTHOR_URL = "https://github.com/houyanchao/";
		const REPOSITORY_PATH = "houyanchao/dsh-tab-bar";
		const REPOSITORY = "https://github.com/" + REPOSITORY_PATH;
		const TIMELINE_GUIDE = AUTHOR_URL + TIMELINE_PACKAGE + "#-安装";
		const browserStores = [{
			label: "Chrome",
			href: "https://chromewebstore.google.com/detail/fgebdnlceacaiaeikopldglhffljjlhh"
		}, {
			label: "Edge",
			href: "https://microsoftedge.microsoft.com/addons/detail/ekednjjojnhlajfobalaaihkibbdcbab"
		}];
		function ExternalArrow() {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
				className: about_module_css_57f77449db_default.arrow,
				viewBox: "0 0 16 16",
				"aria-hidden": "true",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M4.5 11.5 11.5 4.5m-6 0h6v6" })
			});
		}
		function isBackdrop({ currentTarget, target, clientX, clientY }) {
			if (target !== currentTarget) return false;
			const { left, right, top, bottom } = currentTarget.getBoundingClientRect();
			return clientX < left || clientX >= right || clientY < top || clientY >= bottom;
		}
		function installLabel({ inventory, installed, pending }) {
			if (pending) return "about.pluginInstalling";
			if (inventory === "loading") return "about.pluginChecking";
			if (inventory === "failed") return "about.pluginRetry";
			return installed ? "about.pluginInstalled" : "about.pluginInstall";
		}
		function TimelineRecommendation({ t, installer }) {
			const state = (0, react.useSyncExternalStore)(installer.subscribe, installer.getSnapshot);
			const { inventory, installed, pending, error } = state;
			const label = inventory === "unavailable" ? t("about.pluginGuide") : t(installLabel(state));
			const actionLabel = t("about.pluginActionLabel", {
				name: TIMELINE_PACKAGE,
				action: label
			});
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", {
				className: about_module_css_57f77449db_default.pluginRow,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", { children: TIMELINE_PACKAGE }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", { children: t("about.timelineDescription") })] }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: about_module_css_57f77449db_default.pluginActions,
						"aria-live": "polite",
						children: inventory === "unavailable" ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("a", {
							className: about_module_css_57f77449db_default.pluginAction,
							href: TIMELINE_GUIDE,
							target: "_blank",
							rel: "noopener noreferrer",
							"aria-label": actionLabel,
							children: [
								label,
								" ",
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(ExternalArrow, {})
							]
						}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: about_module_css_57f77449db_default.pluginAction,
							"aria-label": actionLabel,
							disabled: inventory === "loading" || pending || inventory === "ready" && installed,
							onClick: () => {
								inventory === "failed" ? installer.refresh() : installer.install();
							},
							children: label
						})
					}),
					inventory === "failed" && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: about_module_css_57f77449db_default.installError,
						role: "alert",
						children: t("about.pluginInventoryError")
					}),
					error && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("p", {
						className: about_module_css_57f77449db_default.installError,
						role: "alert",
						children: [
							error.problem === "not-found" ? t("about.pluginNotFound") : t("about.pluginInstallError"),
							" ",
							error.problem !== "not-found" && error.message && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [error.message, " "] }),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("a", {
								href: TIMELINE_GUIDE,
								target: "_blank",
								rel: "noopener noreferrer",
								children: t("about.pluginGuide")
							})
						]
					})
				]
			});
		}
		function AboutContent({ t, descriptionId, installer }) {
			const pluginsHeading = (0, react.useId)();
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: about_module_css_57f77449db_default.content,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: about_module_css_57f77449db_default.intro,
						id: descriptionId,
						children: t("about.description")
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: about_module_css_57f77449db_default.repository,
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
								className: about_module_css_57f77449db_default.repoIcon,
								viewBox: "0 0 16 16",
								"aria-hidden": "true",
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
									fill: "currentColor",
									stroke: "none",
									d: "M6.766 11.328c-2.063-.25-3.516-1.734-3.516-3.656 0-.781.281-1.625.75-2.188-.203-.515-.172-1.609.063-2.062.625-.078 1.468.25 1.968.703.594-.187 1.219-.281 1.985-.281.765 0 1.39.094 1.953.265.484-.437 1.344-.765 1.969-.687.218.422.25 1.515.046 2.047.5.593.766 1.39.766 2.203 0 1.922-1.453 3.375-3.547 3.64.531.344.89 1.094.89 1.954v1.625c0 .468.391.734.86.547C13.781 14.359 16 11.53 16 8.03 16 3.61 12.406 0 7.984 0 3.563 0 0 3.61 0 8.031a7.88 7.88 0 0 0 5.172 7.422c.422.156.828-.125.828-.547v-1.25c-.219.094-.5.156-.75.156-1.031 0-1.64-.562-2.078-1.609-.172-.422-.36-.672-.719-.719-.187-.015-.25-.093-.25-.187 0-.188.313-.328.625-.328.453 0 .844.281 1.25.86.313.452.64.655 1.031.655s.641-.14 1-.5c.266-.265.47-.5.657-.656"
								})
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: about_module_css_57f77449db_default.repositoryTitle,
								children: t("about.github")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("a", {
								className: about_module_css_57f77449db_default.starAction,
								href: REPOSITORY,
								target: "_blank",
								rel: "noopener noreferrer",
								"aria-label": `Star ${REPOSITORY_PATH}`,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
									width: "14",
									height: "14",
									viewBox: "0 0 16 16",
									"aria-hidden": "true",
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "m8 1.5 2 4.1 4.5.7-3.25 3.15.77 4.5L8 11.83l-4.02 2.12.77-4.5L1.5 6.3 6 5.6z" })
								}), "Star"]
							})
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
						className: about_module_css_57f77449db_default.recommend,
						"aria-labelledby": pluginsHeading,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", {
							id: pluginsHeading,
							children: t("about.authorPlugins")
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("ul", {
							className: about_module_css_57f77449db_default.pluginList,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(TimelineRecommendation, {
								t,
								installer
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", {
								className: about_module_css_57f77449db_default.pluginRow,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", { children: "timeline" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", { children: t("about.browserTimelineDescription") })] }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
									className: about_module_css_57f77449db_default.pluginActions,
									children: browserStores.map(({ label, href }) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("a", {
										className: about_module_css_57f77449db_default.pluginAction,
										href,
										target: "_blank",
										rel: "noopener noreferrer",
										"aria-label": t("about.pluginActionLabel", {
											name: "timeline",
											action: label
										}),
										children: [
											label,
											" ",
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)(ExternalArrow, {})
										]
									}, label))
								})]
							})]
						})]
					})
				]
			});
		}
		function AboutButton({ t, hint, hideHint, installer }) {
			const trigger = (0, react.useRef)(null);
			const dialog = (0, react.useRef)(null);
			const scrollArea = (0, react.useRef)(null);
			const downOnBackdrop = (0, react.useRef)(false);
			const title = (0, react.useId)();
			const description = (0, react.useId)();
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
				ref: trigger,
				className: tabs_module_css_75f47fabf9_default.about,
				type: "button",
				"data-dsh-tab-bar": "about",
				"aria-label": t("about.open"),
				"aria-haspopup": "dialog",
				...hint,
				onClick: () => {
					hideHint();
					dialog.current?.showModal();
					if (scrollArea.current) scrollArea.current.scrollTop = 0;
				},
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
					viewBox: "0 0 16 16",
					"aria-hidden": "true",
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
							cx: "8",
							cy: "8",
							r: "6"
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M8 7.5v3" }),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
							cx: "8",
							cy: "5.4",
							r: ".15"
						})
					]
				})
			}), (0, react_dom.createPortal)(/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("dialog", {
				ref: dialog,
				className: about_module_css_57f77449db_default.dialog,
				"data-dsh-tab-bar": "about-dialog",
				"aria-labelledby": title,
				"aria-describedby": description,
				onClose: () => trigger.current?.focus({ preventScroll: true }),
				onPointerDown: (event) => {
					downOnBackdrop.current = isBackdrop(event);
				},
				onPointerCancel: () => {
					downOnBackdrop.current = false;
				},
				onClick: (event) => {
					const dismiss = downOnBackdrop.current && isBackdrop(event);
					downOnBackdrop.current = false;
					if (dismiss) event.currentTarget.close();
				},
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("header", {
					className: about_module_css_57f77449db_default.header,
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("img", {
							className: about_module_css_57f77449db_default.mark,
							src: tab_mark_index_default,
							alt: "",
							width: 40,
							height: 40
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
							id: title,
							children: t("about.title")
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							className: about_module_css_57f77449db_default.close,
							type: "button",
							"aria-label": t("about.close"),
							title: t("about.close"),
							onClick: () => dialog.current?.close(),
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
								viewBox: "0 0 16 16",
								"aria-hidden": "true",
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "m4 4 8 8m0-8-8 8" })
							})
						})
					]
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: about_module_css_57f77449db_default.scrollArea,
					ref: scrollArea,
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(AboutContent, {
						t,
						descriptionId: description,
						installer
					})
				})]
			}), document.body)] });
		}
		// src/client/navigationTabs.tsx
		const panelSlot = "sidebar.panellist";
		const storageKey = "dsh-tab-bar.navigation.v1";
		function readOpenPanels() {
			try {
				const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
				if (Array.isArray(saved)) return [...new Set(saved.filter((id) => typeof id === "string" && id !== ""))];
			} catch {}
			return [];
		}
		function createNavigationTabs(ctx) {
			let openPanels = readOpenPanels();
			const cachedPanelIds = new Set(openPanels);
			let observed = null;
			let snapshot = [];
			const listeners = /* @__PURE__ */ new Set();
			function save(ids) {
				openPanels = ids;
				try {
					sessionStorage.setItem(storageKey, JSON.stringify(ids));
				} catch {}
			}
			function sync() {
				const mainKeys = new Set(ctx.slots.entriesOfSlot("main").map((entry) => entry.options.key));
				const sidebarPanels = /* @__PURE__ */ new Map();
				for (const { options } of ctx.slots.entriesOfSlot(panelSlot)) if (options.id && mainKeys.has(options.id)) sidebarPanels.set(options.id, {
					id: options.id,
					title: (0, _deepseek_ai_dsh_client_ui_slots.resolveSlotLabel)(options.label) || options.id
				});
				if (observed && sidebarPanels.has(observed) && !openPanels.includes(observed)) save([...openPanels, observed]);
				const next = openPanels.flatMap((id) => sidebarPanels.get(id) ?? []);
				if (snapshot.length === next.length && snapshot.every((tab, index) => tab.id === next[index].id && tab.title === next[index].title)) return;
				snapshot = next;
				for (const listener of listeners) listener();
			}
			ctx.effect(() => ctx.slots.subscribe(panelSlot, sync), "dsh-tab-bar: navigation entries");
			ctx.effect(() => ctx.slots.subscribe("main", sync), "dsh-tab-bar: navigation pages");
			ctx.effect(() => ctx.locale.subscribe(sync), "dsh-tab-bar: navigation labels");
			sync();
			return {
				cachedPanelIds,
				getSnapshot: () => snapshot,
				subscribe(listener) {
					listeners.add(listener);
					return () => {
						listeners.delete(listener);
					};
				},
				observe(id) {
					if (observed === id) return;
					observed = id;
					sync();
				},
				select(id) {
					ctx.layout.selectPanel(id);
				},
				move(id, target) {
					const order = snapshot.map((tab) => tab.id);
					const from = order.indexOf(id);
					const to = order.indexOf(target);
					if (from < 0 || to < 0 || from === to) return;
					const visible = new Set(order);
					order.splice(from, 1);
					order.splice(to, 0, id);
					let index = 0;
					save(openPanels.map((open) => visible.has(open) ? order[index++] : open));
					sync();
				},
				remove(id) {
					if (observed === id) observed = null;
					save(openPanels.filter((open) => open !== id));
					sync();
				}
			};
		}
		function NavigationIcon({ title, active }) {
			const icon = (0, react.useRef)(null);
			(0, react.useLayoutEffect)(() => {
				const target = icon.current;
				const sidebar = document.querySelector("[data-slot=\"sidebar\"]");
				if (!target || !sidebar) return;
				target.replaceChildren();
				const copy = () => {
					const glyphs = [...sidebar.querySelectorAll("[data-slot=\"sidebar.panellist\"] svg")].filter((svg) => svg.closest("button")?.getAttribute("aria-label") === title);
					const glyph = active ? glyphs.find((svg) => svg.closest("button")?.getAttribute("aria-current") === "page") ?? glyphs[0] : glyphs[0];
					if (!glyph) return false;
					const clone = glyph.cloneNode(true);
					clone.removeAttribute("id");
					for (const element of clone.querySelectorAll("[id]")) element.removeAttribute("id");
					target.replaceChildren(clone);
					return true;
				};
				if (copy()) return;
				const observer = new MutationObserver(() => {
					if (copy()) observer.disconnect();
				});
				observer.observe(sidebar, {
					childList: true,
					subtree: true,
					attributes: true,
					attributeFilter: ["aria-label"]
				});
				return () => observer.disconnect();
			}, [title, active]);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
				className: tabs_module_css_75f47fabf9_default.navigationIcon,
				"aria-hidden": "true",
				"data-dsh-tab-bar": "navigation-icon",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					className: tabs_module_css_75f47fabf9_default.navigationIconSeat,
					ref: icon
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
					viewBox: "0 0 16 16",
					fill: "none",
					stroke: "currentColor",
					strokeWidth: "1.5",
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
						x: "2.5",
						y: "3.5",
						width: "11",
						height: "9",
						rx: "1.5"
					}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M2.5 6.5h11" })]
				})]
			});
		}
		// src/updateStatus.ts
		const PACKAGE_NAME = "dsh-tab-bar";
		const UPDATE_ROUTE = "/api/dsh-tab-bar/update";
		// src/client/updates.ts
		const npmPluginUrl = "https://www.npmjs.com/package/dsh-tab-bar";
		const checkInterval = 3e5;
		const startupRetryDelay = 750;
		async function readPluginUpdate(signal) {
			try {
				const response = await fetch(UPDATE_ROUTE, {
					headers: { accept: "application/json" },
					cache: "no-store",
					signal
				});
				if (!response.ok) return;
				const { status, currentVersion, latestVersion } = await response.json();
				if (typeof currentVersion !== "string") return;
				switch (status) {
					case "update_available":
					case "release_pending":
					case "up_to_date":
					case "latest_unstable":
						if (typeof latestVersion === "string") return {
							status,
							currentVersion,
							latestVersion
						};
						break;
					case "unpublished":
					case "unreachable": return {
						status,
						currentVersion
					};
				}
			} catch {
				signal.throwIfAborted();
			}
		}
		function waitForStartupRetry(signal) {
			signal.throwIfAborted();
			return new Promise((resolve, reject) => {
				const onAbort = () => {
					window.clearTimeout(timer);
					reject(signal.reason);
				};
				const timer = window.setTimeout(() => {
					signal.removeEventListener("abort", onAbort);
					resolve();
				}, startupRetryDelay);
				signal.addEventListener("abort", onAbort, { once: true });
			});
		}
		function monitorPluginUpdates(ctx) {
			let availableVersion = null;
			const listeners = /* @__PURE__ */ new Set();
			ctx.effect(() => {
				const lifetime = new AbortController();
				const { signal } = lifetime;
				let checking = false;
				async function check(retryClientFailure = false) {
					if (checking || signal.aborted) return;
					checking = true;
					try {
						let result = await readPluginUpdate(signal);
						if (!result && retryClientFailure) {
							await waitForStartupRetry(signal);
							result = await readPluginUpdate(signal);
						}
						if (signal.aborted) return;
						const version = result?.status === "update_available" ? result.latestVersion : null;
						if (version === availableVersion) return;
						availableVersion = version;
						for (const listener of listeners) listener();
					} catch (error) {
						if (!signal.aborted) throw error;
					} finally {
						checking = false;
					}
				}
				const refresh = () => {
					check();
				};
				const timer = window.setInterval(refresh, checkInterval);
				window.addEventListener("focus", refresh);
				check(true);
				return () => {
					lifetime.abort();
					window.clearInterval(timer);
					window.removeEventListener("focus", refresh);
				};
			}, "dsh-tab-bar: update checks");
			return {
				getSnapshot: () => availableVersion,
				subscribe(listener) {
					listeners.add(listener);
					return () => {
						listeners.delete(listener);
					};
				},
				openDetails() {
					try {
						const navigation = ctx.get("pluginNavigation");
						if (typeof navigation?.openBundle !== "function") return false;
						navigation.openBundle(PACKAGE_NAME);
						return true;
					} catch {
						return false;
					}
				}
			};
		}
		// src/client/TabSurface.tsx
		function Shoulder({ grouped }) {
			const width = grouped ? 14 : 10;
			const height = grouped ? 12 : 10;
			const curve = grouped ? "M1 11 H3 A10 10 0 0 0 13 1 V0" : "M0 9.5 A8.5 8.5 0 0 0 8.5 1 V0";
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
				width,
				height,
				viewBox: `0 0 ${width} ${height}`,
				focusable: "false",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
					d: `${curve} H${width} V${height} H0 Z`,
					fill: "var(--tabs-page)"
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
					d: curve,
					fill: "none",
					stroke: "var(--tab-outline)",
					strokeWidth: "var(--tab-outline-width)",
					strokeLinecap: "round"
				})]
			});
		}
		function TabSurface({ grouped }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
				className: tabs_module_css_75f47fabf9_default.surface,
				"aria-hidden": "true",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Shoulder, { grouped }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { className: tabs_module_css_75f47fabf9_default.surfaceCenter }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Shoulder, { grouped })
				]
			});
		}
		// src/client/workspaceIcons.ts
		const NoIcon = () => null;
		function resolveWorkspaceIcons(host) {
			return {
				ReferenceIcon: host.ReferenceIconRegular ?? host.ReferenceIcon ?? NoIcon,
				PlusIcon: host.IconPlusOutlineRegular ?? host.IconPlusOutline16 ?? NoIcon
			};
		}
		// \0dsh-css:src\client\workspaceGroup.module.css?a4ff5cd435.mjs
		const css$2 = ".ciwioG_panel{--workspace-menu-fill:var(--dsw-alias-bg-layer-2,#2c2c2e);--workspace-menu-stroke:var(--dsw-elevation-stroke-color,var(--dsw-alias-border-l3,ButtonBorder));--open-session-ink:#fff;--closed-session-ink:var(--dsw-static-neutral-bluish-500,#979da6);z-index:1100;pointer-events:auto;-webkit-app-region:no-drag;inline-size:min(280px,100vw - 16px);position:fixed}.ciwioG_arrow{z-index:1;left:clamp(16px, var(--arrow-x), calc(100% - 16px));fill:var(--workspace-menu-fill);stroke:var(--workspace-menu-stroke);stroke-width:.75px;pointer-events:bounding-box;position:absolute;bottom:100%;transform:translate(-50%)}.ciwioG_panel[data-side=top] .ciwioG_arrow{top:100%;bottom:auto;transform:translate(-50%)rotate(180deg)}.ciwioG_panel .ciwioG_menu{--heading-height:30px;z-index:0;width:100%;display:flex}.ciwioG_menu [data-windowed-history]{overflow-anchor:none;position:relative}.ciwioG_menu [data-windowed-history]:after{content:\"\";flex:0 0 var(--history-height)}.ciwioG_menu [data-windowed-history]>*{inset-inline:0;top:var(--history-top);position:absolute}.ciwioG_heading{z-index:1;box-sizing:border-box;height:var(--heading-height);border-bottom:.5px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary,CanvasText);white-space:nowrap;text-overflow:ellipsis;padding:5px 8px;font-size:12px;font-weight:600;line-height:19px;position:absolute;inset:4px 4px auto;overflow:hidden}.ciwioG_openSession{color:var(--open-session-ink);font-weight:600}.ciwioG_closedSession{color:var(--closed-session-ink)}.ciwioG_menu>[role=menu]{z-index:0;width:100%;min-width:0;max-height:min(360px, var(--available-height,calc(100vh - 16px)));--dsw-menu-surface-fill:var(--workspace-menu-fill);--dsw-specific-menu:var(--workspace-menu-fill);--dsw-alias-interactive-bg-hover:var(--dsw-alias-bg-base,Canvas);padding-block-start:calc(var(--heading-height) + 7px);position:static}body:not([data-ds-dark-theme]) .ciwioG_panel{--workspace-menu-fill:var(--dsw-static-neutral-bluish-100,#ebeef2);--workspace-menu-stroke:var(--dsw-alias-border-l4);--open-session-ink:#000;--closed-session-ink:#696b70}body:not([data-ds-dark-theme]) .ciwioG_menu>[role=menu]{--dsw-elevation-stroke-color:var(--workspace-menu-stroke)}";
		const tagId$2 = "dsh-tab-bar/workspaceGroup.module.css";
		if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId$2) + "]") === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "dsh-tab-bar";
			tag.dataset.pluginCss = tagId$2;
			tag.textContent = css$2;
			document.head.appendChild(tag);
		}
		var workspaceGroup_module_css_a4ff5cd435_default = {
			"arrow": "ciwioG_arrow",
			"closedSession": "ciwioG_closedSession",
			"heading": "ciwioG_heading",
			"menu": "ciwioG_menu",
			"openSession": "ciwioG_openSession",
			"panel": "ciwioG_panel"
		};
		// src/client/WorkspaceGroup.tsx
		const { Menu: Menu$1 } = _deepseek_ai_dsh_client_ui_primitives;
		const { PlusIcon, ReferenceIcon: ReferenceIcon$1 } = resolveWorkspaceIcons(_deepseek_ai_dsh_client_ui_primitives);
		const windowSize = 40;
		const overscan = 8;
		function WorkspaceMenu({ controller, workspaceId, openTabs, activeId, t, onOpen, title, titleId, creating, onCreate, onClose, returnFocus }) {
			const sessions = (0, react.useSyncExternalStore)(controller.subscribeWorkspaceSessions, () => controller.getWorkspaceSessions(workspaceId));
			const root = (0, react.useRef)(null);
			const stride = (0, react.useRef)(0);
			const [offset, setOffset] = (0, react.useState)(0);
			const [focusedId, setFocusedId] = (0, react.useState)(null);
			const focusedIndex = (0, react.useMemo)(() => focusedId === null ? -1 : sessions.findIndex((row) => row.id === focusedId), [sessions, focusedId]);
			const maxStart = Math.max(0, sessions.length - windowSize);
			const start = Math.min(maxStart, offset);
			const visibleIndices = Array.from({ length: Math.min(windowSize, sessions.length) }, (_, i) => start + i);
			if (focusedIndex >= 0 && focusedIndex < start) visibleIndices.unshift(focusedIndex);
			if (focusedIndex >= start + windowSize) visibleIndices.push(focusedIndex);
			const openIds = (0, react.useMemo)(() => new Set(openTabs.map((tab) => tab.id)), [openTabs]);
			const items = visibleIndices.map((index) => {
				const { id, title } = sessions[index];
				const label = title || t("tab.untitled");
				const tone = openIds.has(id) ? workspaceGroup_module_css_a4ff5cd435_default.openSession : workspaceGroup_module_css_a4ff5cd435_default.closedSession;
				return {
					id,
					icon: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ReferenceIcon$1, {
						kind: "session",
						size: 16,
						className: tone
					}),
					label: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: tone,
						"data-dsh-tab-bar": "workspace-session",
						"data-session-id": id,
						"data-history-index": index,
						title: label,
						"aria-current": activeId === id ? "true" : void 0,
						children: label
					})
				};
			});
			if (!items.length) items.push({
				type: "label",
				id: "empty",
				text: t("group.empty")
			});
			(0, react.useLayoutEffect)(() => {
				const setPosition = (label, index) => {
					const button = label?.closest("button");
					button?.setAttribute("aria-posinset", String(index + 1));
					button?.setAttribute("aria-setsize", String(sessions.length + 1));
				};
				const viewport = root.current?.querySelector("[data-history-index]")?.closest("[role=\"presentation\"]");
				if (viewport) {
					viewport.toggleAttribute("data-windowed-history", maxStart > 0);
					if (maxStart > 0) {
						const row = viewport.firstElementChild;
						stride.current = row.getBoundingClientRect().height + (parseFloat(getComputedStyle(viewport).rowGap) || 0);
						viewport.style.setProperty("--history-height", sessions.length * stride.current + "px");
					}
					for (const item of viewport.children) {
						const label = item.querySelector("[data-history-index]");
						if (!label) continue;
						const index = Number(label.dataset.historyIndex);
						setPosition(label, index);
						if (maxStart > 0 && item instanceof HTMLElement) item.style.setProperty("--history-top", index * stride.current + "px");
					}
				} else root.current?.querySelector("[data-windowed-history]")?.removeAttribute("data-windowed-history");
				setPosition(root.current?.querySelector("[data-dsh-tab-bar=\"workspace-new\"]"), sessions.length);
				if (focusedId !== null && document.activeElement === document.body) (root.current?.querySelector("[data-history-index=\"" + focusedIndex + "\"]")?.closest("button") ?? returnFocus())?.focus({ preventScroll: true });
			});
			function navigateRows(event) {
				if (![
					"ArrowDown",
					"ArrowUp",
					"Home",
					"End"
				].includes(event.key) || !(event.target instanceof Element)) return;
				const button = event.target.closest("button");
				if (!button) return;
				const count = sessions.length + (creating ? 0 : 1);
				if (count === 0) return;
				event.preventDefault();
				event.stopPropagation();
				const index = Number(button.querySelector("[data-history-index]")?.dataset.historyIndex ?? sessions.length);
				const next = event.key === "Home" ? 0 : event.key === "End" ? count - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + count) % count;
				if (next < sessions.length && (next < start || next >= start + windowSize)) (0, react_dom.flushSync)(() => setOffset(Math.max(0, Math.min(maxStart, next - overscan))));
				const selector = next === sessions.length ? "[data-dsh-tab-bar=\"workspace-new\"]" : "[data-history-index=\"" + next + "\"]";
				root.current?.querySelector(selector)?.closest("button")?.focus();
			}
			const menuProps = {
				returnFocus,
				onClose
			};
			const heading = /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
				className: workspaceGroup_module_css_a4ff5cd435_default.heading,
				id: titleId,
				role: "heading",
				"aria-level": 2,
				title,
				children: title
			});
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				ref: root,
				onKeyDown: navigateRows,
				onFocusCapture: (event) => {
					const label = event.target.closest("button")?.querySelector("[data-history-index]");
					setFocusedId(label?.dataset.sessionId ?? null);
				},
				onScrollCapture: (event) => {
					const viewport = event.target;
					if (viewport instanceof HTMLElement && viewport.hasAttribute("data-windowed-history") && stride.current > 0) setOffset(Math.max(0, Math.min(maxStart, Math.floor(viewport.scrollTop / stride.current) - overscan)));
				},
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Menu$1, {
					...menuProps,
					open: true,
					dense: true,
					className: workspaceGroup_module_css_a4ff5cd435_default.menu,
					anchor: heading,
					items,
					selectedId: activeId ?? void 0,
					footer: [{
						id: "",
						icon: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(PlusIcon, { size: 16 }),
						disabled: creating,
						label: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							"data-dsh-tab-bar": "workspace-new",
							children: t("tab.create")
						})
					}],
					onSelect: (id) => {
						if (id) onOpen(id);
						else onCreate();
					}
				})
			});
		}
		function WorkspaceGroup({ workspaceId, name, openTabs, collapsed, activeId, controller, t, previewOpen, setPreviewOpen, onToggle, onOpen, onCreate }) {
			const count = openTabs.length;
			const anchor = (0, react.useRef)(null);
			const panel = (0, react.useRef)(null);
			const timer = (0, react.useRef)(void 0);
			const enterWithKeyboard = (0, react.useRef)(false);
			const panelId = (0, react.useId)();
			const titleId = panelId + "-title";
			const [creating, setCreating] = (0, react.useState)(false);
			const returnFocus = (0, react.useCallback)(() => anchor.current, []);
			const dismiss = (0, react.useCallback)(() => {
				window.clearTimeout(timer.current);
				enterWithKeyboard.current = false;
				setPreviewOpen((current) => current === workspaceId ? null : current);
			}, [setPreviewOpen, workspaceId]);
			(0, react.useEffect)(() => dismiss, [dismiss]);
			const place = (0, react.useCallback)(() => {
				const button = anchor.current;
				const card = panel.current;
				const rail = button?.closest("[role=\"tablist\"]");
				if (!button || !card || !rail) return;
				const rect = button.getBoundingClientRect();
				const clip = rail.getBoundingClientRect();
				if (!button.isConnected || rect.right <= clip.left || rect.left >= clip.right || rect.bottom <= 0 || rect.top >= window.innerHeight || rail.hasAttribute("data-reordering")) {
					dismiss();
					return;
				}
				const margin = 8;
				const gap = 8;
				const below = window.innerHeight - rect.bottom - gap - margin;
				const above = rect.top - gap - margin;
				const useAbove = below < 180 && above > below;
				card.dataset.side = useAbove ? "top" : "bottom";
				card.style.setProperty("--available-height", Math.max(0, useAbove ? above : below) + "px");
				card.style.top = useAbove ? "auto" : Math.round(rect.bottom + gap) + "px";
				card.style.bottom = useAbove ? Math.round(window.innerHeight - rect.top + gap) + "px" : "auto";
				const left = Math.round(Math.max(margin, Math.min(rect.left, window.innerWidth - card.offsetWidth - margin)));
				card.style.left = left + "px";
				const visibleCenter = (Math.max(rect.left, clip.left, 0) + Math.min(rect.right, clip.right, window.innerWidth)) / 2;
				card.style.setProperty("--arrow-x", visibleCenter - left + "px");
			}, [dismiss]);
			(0, react.useLayoutEffect)(() => {
				if (previewOpen) place();
			});
			(0, react.useLayoutEffect)(() => {
				if (!previewOpen || !anchor.current) return;
				if (enterWithKeyboard.current) {
					panel.current?.querySelector("button:not(:disabled)")?.focus({ preventScroll: true });
					enterWithKeyboard.current = false;
				}
				const observer = new ResizeObserver(place);
				observer.observe(anchor.current);
				const rail = anchor.current.closest("[role=\"tablist\"]");
				if (rail) observer.observe(rail);
				const handleScroll = (event) => {
					if (!(event.target instanceof Node && panel.current?.contains(event.target))) place();
				};
				window.addEventListener("scroll", handleScroll, true);
				window.addEventListener("resize", place);
				return () => {
					observer.disconnect();
					window.removeEventListener("scroll", handleScroll, true);
					window.removeEventListener("resize", place);
				};
			}, [previewOpen, place]);
			(0, react.useEffect)(() => {
				if (!previewOpen) return;
				const focusOutside = (event) => {
					const target = event.target;
					if (target instanceof Node && !anchor.current?.contains(target) && !panel.current?.contains(target)) dismiss();
				};
				document.addEventListener("focusin", focusOutside);
				window.addEventListener("blur", dismiss);
				return () => {
					document.removeEventListener("focusin", focusOutside);
					window.removeEventListener("blur", dismiss);
				};
			}, [previewOpen, dismiss]);
			function show(keyboard) {
				const button = anchor.current;
				if (!button?.isConnected || button.closest("[data-reordering]")) return;
				if (keyboard && previewOpen) panel.current?.querySelector("button:not(:disabled)")?.focus();
				else {
					enterWithKeyboard.current = keyboard;
					setPreviewOpen(workspaceId);
				}
			}
			function leave() {
				window.clearTimeout(timer.current);
				if (previewOpen && !panel.current?.contains(document.activeElement)) timer.current = window.setTimeout(dismiss, 180);
			}
			function dismissFromPanel() {
				if (panel.current?.contains(document.activeElement)) anchor.current?.focus({ preventScroll: true });
				dismiss();
			}
			function navigate(event) {
				if (event.key === "Escape") {
					event.preventDefault();
					event.stopPropagation();
					dismissFromPanel();
					return;
				}
				if (event.key === "Tab") {
					dismissFromPanel();
					return;
				}
			}
			async function create() {
				if (creating) return;
				dismissFromPanel();
				setCreating(true);
				try {
					await onCreate(workspaceId);
				} finally {
					setCreating(false);
				}
			}
			const action = collapsed ? t("group.expand", {
				name,
				count: String(count)
			}) : t("group.collapse", { name });
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
				ref: anchor,
				className: tabs_module_css_75f47fabf9_default.groupHeader,
				type: "button",
				"data-dsh-tab-bar": "group",
				"aria-expanded": previewOpen,
				"aria-label": action,
				"aria-haspopup": "dialog",
				"aria-controls": previewOpen ? panelId : void 0,
				"aria-keyshortcuts": "ArrowDown",
				onPointerEnter: (event) => {
					window.clearTimeout(timer.current);
					if (event.pointerType === "mouse" && !event.buttons && !previewOpen) timer.current = window.setTimeout(() => show(false), 350);
				},
				onPointerLeave: leave,
				onPointerDown: dismiss,
				onKeyDown: (event) => {
					if (event.key !== "ArrowDown") return;
					event.preventDefault();
					event.stopPropagation();
					window.clearTimeout(timer.current);
					show(true);
				},
				onClick: () => {
					dismiss();
					onToggle();
				},
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					className: tabs_module_css_75f47fabf9_default.groupName,
					children: name
				}), collapsed && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					className: tabs_module_css_75f47fabf9_default.groupCount,
					"data-group-count": "",
					children: count
				})]
			}), previewOpen && (0, react_dom.createPortal)(/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				id: panelId,
				ref: panel,
				className: workspaceGroup_module_css_a4ff5cd435_default.panel,
				role: "dialog",
				"aria-labelledby": titleId,
				"data-dsh-tab-bar": "workspace-sessions",
				"data-workspace-id": workspaceId,
				onPointerEnter: () => window.clearTimeout(timer.current),
				onPointerLeave: leave,
				onKeyDown: navigate,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
					className: workspaceGroup_module_css_a4ff5cd435_default.arrow,
					"data-dsh-tab-bar": "workspace-arrow",
					width: "16",
					height: "9",
					viewBox: "0 0 16 9",
					"aria-hidden": "true",
					focusable: "false",
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M0 9 7.2 1.8Q8 1 8.8 1.8L16 9" })
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(WorkspaceMenu, {
					controller,
					workspaceId,
					openTabs,
					activeId,
					t,
					title: t("group.title", { name }),
					titleId,
					creating,
					onCreate: () => {
						create();
					},
					onClose: dismiss,
					returnFocus,
					onOpen: (id) => {
						dismissFromPanel();
						onOpen(id);
					}
				})]
			}), document.body)] });
		}
		// src/client/tabDrag.ts
		const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
		const foregroundLandings = /* @__PURE__ */ new WeakMap();
		const releaseWaitMs = 250;
		const widthTolerancePx = .01;
		function sidebarWorkspaceDrop(hit) {
			const browser = hit?.closest("[data-slot=\"sidebar.workspaces\"]");
			if (!browser) return;
			const row = hit?.closest("[data-row-key^=\"workspace:\"]");
			if (row && browser.contains(row)) {
				const id = row.dataset.rowKey?.slice(10);
				return id ? {
					id,
					element: row
				} : void 0;
			}
			const legacyRow = hit?.closest("[role=\"treeitem\"][aria-expanded][draggable=\"true\"]");
			const section = legacyRow?.parentElement?.closest("[role=\"tree\"] > div");
			if (!legacyRow || !section || !browser.contains(section)) return;
			const property = Object.keys(section).find((key) => key.startsWith("__reactFiber$"));
			if (!property) return;
			const fiber = section[property];
			if (fiber?.stateNode === section && typeof fiber.key === "string" && fiber.key) return {
				id: fiber.key,
				element: legacyRow
			};
		}
		function animateTabLanding(node, distance, foreground = false, duration = 145) {
			if (Math.abs(distance) < .5) return;
			const animation = node.animate([{ transform: `translateX(${distance}px)` }, { transform: "translateX(0)" }], {
				duration,
				easing: "cubic-bezier(.2,.75,.25,1)"
			});
			if (foreground) {
				foregroundLandings.set(node, animation);
				node.dataset.settling = "";
				animation.onfinish = animation.oncancel = () => {
					if (foregroundLandings.get(node) !== animation) return;
					foregroundLandings.delete(node);
					delete node.dataset.settling;
				};
			}
			return animation;
		}
		/** Start tracking one tab press. A tap or a touch gesture keeps its browser behavior. */
		function startTabPointerDrag(event, list, item, options) {
			const { tabWorkspace, tabPanel } = item.dataset;
			if (!event.isPrimary || event.button !== 0 || !["mouse", "pen"].includes(event.pointerType) || event.ctrlKey || item.parentElement !== list || tabWorkspace === void 0 && tabPanel === void 0) return () => {};
			const siblings = Array.from(list.children, (child, index) => ({
				index,
				node: child,
				workspace: child.dataset.tabWorkspace,
				panel: child.dataset.tabPanel,
				sessionId: child.querySelector("[role=\"tab\"]")?.dataset.sessionId,
				left: 0,
				width: 0
			}));
			const isPeer = (sibling) => tabPanel === void 0 ? sibling.workspace === tabWorkspace : sibling.panel !== void 0;
			const sourceIndex = siblings.findIndex((sibling) => sibling.node === item);
			const group = siblings.filter(isPeer);
			if (group.length < 2 && !options.workspaceAt) return () => {};
			const preceding = siblings[group[0].index - 1];
			const groupHeading = tabWorkspace !== void 0 && preceding?.node.dataset.workspaceId === tabWorkspace ? preceding : void 0;
			const from = group.indexOf(siblings[sourceIndex]);
			const pointer = event.pointerId;
			const startX = event.clientX;
			const startY = event.clientY;
			const initialBox = item.getBoundingClientRect();
			const grabFraction = clamp((startX - initialBox.left) / initialBox.width, 0, 1);
			const listeners = new AbortController();
			const clickGuard = new AbortController();
			const capture = {
				capture: true,
				signal: listeners.signal
			};
			const animations = [];
			let x = startX;
			let y = event.clientY;
			let grabbing = false;
			let releaseTimer;
			let finished = false;
			let holding = false;
			let previewCleared = false;
			let frame = 0;
			let previousTime = 0;
			let viewportWidth = 0;
			let maxScroll = 0;
			let tabStep = 0;
			const workspaceHeaders = /* @__PURE__ */ new Map();
			let slots = [];
			let destination = from;
			let insertion = -1;
			let beforeId;
			let canSortWithinGroup = false;
			let workspaceTarget;
			const sameList = () => list.isConnected && list.children.length === siblings.length && siblings.every(({ node, workspace, panel }, index) => list.children[index] === node && node.dataset.tabWorkspace === workspace && node.dataset.tabPanel === panel);
			const overRail = (clientY, rail = list.getBoundingClientRect()) => clientY >= rail.top - 24 && clientY <= rail.bottom + 24;
			function schedule() {
				if (!frame && grabbing && !finished && releaseTimer === void 0) frame = requestAnimationFrame(update);
			}
			function update(time, phase = "frame") {
				frame = 0;
				if (!sameList() || list.clientWidth !== viewportWidth) {
					finish(false);
					return;
				}
				const rail = list.getBoundingClientRect();
				const first = slots[0];
				const last = slots[slots.length - 1];
				if (phase === "frame" && releaseTimer === void 0 && maxScroll && overRail(y, rail)) {
					const edge = Math.min(44, rail.width / 4);
					const strength = clamp((x - (rail.right - edge)) / edge, 0, 1) - clamp((rail.left + edge - x) / edge, 0, 1);
					const elapsed = clamp(time - previousTime, 1, 32);
					if (strength) {
						const distance = Math.sign(strength) * Math.max(1, strength ** 2 * elapsed * .85);
						const min = options.workspaceAt ? 0 : Math.min(list.scrollLeft, first.left);
						const max = options.workspaceAt ? maxScroll : Math.min(maxScroll, Math.max(list.scrollLeft, last.left + last.width - viewportWidth));
						const next = clamp(list.scrollLeft + distance, min, max);
						if (Math.abs(next - list.scrollLeft) >= .5) {
							list.scrollLeft = next;
							schedule();
						}
					}
				}
				previousTime = time;
				const contentX = x - rail.left + list.scrollLeft;
				const onRail = x >= rail.left && x <= rail.right && y >= rail.top && y <= rail.bottom;
				const railHit = onRail ? siblings.find((s, i) => {
					const next = siblings[i + 1];
					return contentX >= s.left && contentX < (next?.left ?? s.left + s.width);
				}) : void 0;
				const nextWorkspace = options.workspaceAt?.(x, y, onRail ? railHit?.node ?? list : void 0);
				const sameWorkspace = nextWorkspace && workspaceTarget?.id === nextWorkspace.id;
				if (onRail && nextWorkspace) nextWorkspace.element = workspaceHeaders.get(nextWorkspace.id) ?? nextWorkspace.element;
				if (workspaceTarget?.element !== nextWorkspace?.element) {
					workspaceTarget?.element.removeAttribute("data-dsh-tab-workspace-drop");
					nextWorkspace?.element.setAttribute("data-dsh-tab-workspace-drop", "");
				}
				workspaceTarget = nextWorkspace;
				const source = slots[from];
				const pointerInGroup = x >= rail.left && x <= rail.right && contentX >= (groupHeading?.left ?? first.left) && contentX < last.left + last.width;
				const overSourceGroup = railHit?.workspace === tabWorkspace || railHit?.node.dataset.workspaceId === tabWorkspace;
				canSortWithinGroup = overRail(y, rail) && (tabPanel !== void 0 || !workspaceTarget && (pointerInGroup || options.workspaceAt !== void 0 && overSourceGroup));
				if (phase === "release" && canSortWithinGroup && destination !== from) return;
				const pointerLeft = contentX - grabFraction * source.width;
				let left = source.left;
				if (options.workspaceAt) left = clamp(pointerLeft, list.scrollLeft, list.scrollLeft + Math.max(0, viewportWidth - source.width));
				else if (canSortWithinGroup) left = clamp(pointerLeft, first.landing, last.landing);
				item.style.transform = `translateX(${left - source.left}px)`;
				let next = from;
				if (canSortWithinGroup) {
					next = 0;
					const margin = Math.min(8, source.width / 8);
					while (next + 1 < slots.length) {
						let midpoint = (slots[next].landing + slots[next + 1].landing) / 2;
						if (destination <= next && next < from) midpoint += margin;
						if (from <= next && next < destination) midpoint -= margin;
						if (left <= midpoint) break;
						next++;
					}
				}
				let targetSlot = -1;
				beforeId = void 0;
				if (nextWorkspace) {
					const hovered = railHit?.workspace === nextWorkspace.id && railHit.sessionId ? railHit : void 0;
					const anchor = hovered ?? siblings.find((s) => s.workspace === nextWorkspace.id && s.sessionId);
					if (anchor) {
						targetSlot = anchor.index;
						if (hovered) {
							const margin = Math.min(8, hovered.width / 8);
							let midpoint = hovered.left + hovered.width / 2;
							if (sameWorkspace && insertion === targetSlot) midpoint += margin;
							if (sameWorkspace && insertion === targetSlot + 1) midpoint -= margin;
							if (contentX > midpoint) targetSlot++;
						}
						const following = siblings[targetSlot];
						beforeId = following?.workspace === nextWorkspace.id ? following.sessionId ?? null : null;
					}
				}
				if (next === destination && targetSlot === insertion) return;
				destination = next;
				insertion = targetSlot;
				if (targetSlot >= 0) {
					for (const [i, { node }] of siblings.entries()) {
						if (node === item) continue;
						const shift = i > sourceIndex && i < targetSlot ? -tabStep : i >= targetSlot && i < sourceIndex ? tabStep : 0;
						node.style.transform = shift ? `translateX(${shift}px)` : "";
					}
					return;
				}
				for (const sibling of siblings) if (!isPeer(sibling)) sibling.node.style.removeProperty("transform");
				for (let i = 0; i < group.length; i++) {
					if (i === from) continue;
					let shift = 0;
					if (i > from && i <= next) shift = source.left - slots[from + 1].left;
					if (i < from && i >= next) shift = source.left + source.width - slots[from - 1].left - slots[from - 1].width;
					group[i].node.style.transform = shift ? `translateX(${shift}px)` : "";
				}
			}
			function guardClick() {
				const guard = {
					capture: true,
					signal: clickGuard.signal
				};
				document.addEventListener("click", (click) => {
					if (!click.detail || click.button !== 0 || !(click.target instanceof Node) || !list.contains(click.target)) return;
					if ("pointerId" in click && click.pointerId !== pointer) return;
					click.preventDefault();
					click.stopImmediatePropagation();
					clickGuard.abort();
				}, guard);
				document.addEventListener("pointerdown", () => clickGuard.abort(), {
					...guard,
					once: true
				});
			}
			function begin() {
				guardClick();
				options.onStart();
				if (!sameList()) {
					finish(false);
					return false;
				}
				const rail = list.getBoundingClientRect();
				viewportWidth = list.clientWidth;
				maxScroll = Math.max(0, list.scrollWidth - viewportWidth);
				for (const sibling of siblings) {
					const rect = sibling.node.getBoundingClientRect();
					sibling.left = rect.left - rail.left + list.scrollLeft;
					sibling.width = rect.width;
					const workspaceId = sibling.node.dataset.workspaceId;
					if (workspaceId) workspaceHeaders.set(workspaceId, sibling.node);
				}
				const sourceWidth = siblings[sourceIndex].width;
				tabStep = sourceWidth + (parseFloat(getComputedStyle(list).getPropertyValue("--tabs-gap")) || 0);
				slots = group.map(({ left, width }, index) => ({
					left,
					width,
					landing: index > from ? left + width - sourceWidth : left
				}));
				grabbing = true;
				list.dataset.reordering = "";
				item.dataset.dragging = "";
				previousTime = performance.now();
				try {
					item.setPointerCapture(pointer);
				} catch {
					finish(false, false);
					return false;
				}
				resize.observe(list);
				for (const { node } of siblings) resize.observe(node);
				return true;
			}
			function clearPreview() {
				if (previewCleared) return;
				previewCleared = true;
				delete list.dataset.reordering;
				for (const { node } of siblings) if (node !== item) node.style.removeProperty("transform");
			}
			function releaseHold() {
				if (!holding) return;
				holding = false;
				clearPreview();
				delete item.dataset.dragging;
				item.style.removeProperty("transform");
			}
			function finish(commit, animate = true) {
				if (finished) return;
				finished = true;
				clearTimeout(releaseTimer);
				listeners.abort();
				structure.disconnect();
				resize.disconnect();
				cancelAnimationFrame(frame);
				if (item.hasPointerCapture(pointer)) item.releasePointerCapture(pointer);
				if (!grabbing) return;
				const settle = animate && list.isConnected && !matchMedia("(prefers-reduced-motion: reduce)").matches;
				const before = settle ? siblings.map(({ node }) => node.getBoundingClientRect().left) : [];
				try {
					if (commit && sameList()) {
						if (workspaceTarget && options.onWorkspaceCommit) {
							const transfer = options.onWorkspaceCommit(workspaceTarget.id, item.getBoundingClientRect().left, beforeId, clearPreview);
							holding = true;
							transfer.then(releaseHold, releaseHold);
						} else if (canSortWithinGroup && group.length > 1) options.onCommit(destination);
					}
				} finally {
					workspaceTarget?.element.removeAttribute("data-dsh-tab-workspace-drop");
					if (!holding) {
						clearPreview();
						delete item.dataset.dragging;
						item.style.removeProperty("transform");
					}
					const after = settle && !holding ? siblings.map(({ node }) => node.getBoundingClientRect().left) : [];
					for (let i = 0; i < after.length; i++) {
						const delta = before[i] - after[i];
						const node = siblings[i].node;
						if (!node.isConnected || node.parentElement !== list) continue;
						const animation = animateTabLanding(node, delta, node === item);
						if (animation) animations.push(animation);
					}
				}
			}
			const structure = new MutationObserver(() => {
				if (!sameList()) finish(false, false);
			});
			const resize = new ResizeObserver(() => {
				if (list.clientWidth !== viewportWidth || siblings.some(({ node, width }) => Math.abs(node.getBoundingClientRect().width - width) > widthTolerancePx)) finish(false, false);
			});
			for (const { node } of siblings) structure.observe(node, {
				attributes: true,
				attributeFilter: ["data-tab-workspace", "data-tab-panel"]
			});
			for (let ancestor = list; ancestor; ancestor = ancestor.parentElement) structure.observe(ancestor, { childList: true });
			window.addEventListener("pointermove", (move) => {
				if (move.pointerId !== pointer) return;
				if (releaseTimer !== void 0) {
					if (move.buttons) finish(false);
					return;
				}
				if (!(move.buttons & 1)) return finish(false);
				x = move.clientX;
				y = move.clientY;
				if (!grabbing) {
					const horizontal = Math.abs(x - startX);
					const vertical = Math.abs(y - startY);
					if (!(options.workspaceAt ? Math.max(horizontal, vertical) >= 5 : horizontal >= 5 && horizontal >= vertical && overRail(y)) || !begin()) return;
				}
				move.preventDefault();
				schedule();
			}, capture);
			window.addEventListener("pointerup", (up) => {
				if (up.pointerId !== pointer || up.button !== 0) return;
				if (grabbing) {
					if (!options.workspaceAt && !overRail(up.clientY)) return finish(false);
					const now = performance.now();
					if (frame) {
						cancelAnimationFrame(frame);
						update(now, "lastMove");
						if (finished) return;
					}
					x = up.clientX;
					y = up.clientY;
					update(now, "release");
				}
				finish(grabbing);
			}, capture);
			window.addEventListener("pointercancel", (cancel) => {
				if (cancel.pointerId === pointer) finish(false);
			}, capture);
			window.addEventListener("lostpointercapture", (lost) => {
				if (lost.pointerId !== pointer || lost.target !== item && lost.target !== document) return;
				if (!grabbing || event.pointerType !== "mouse" || lost.buttons !== 0 || lost.target !== item || !sameList()) return finish(false);
				if (releaseTimer !== void 0) return;
				releaseTimer = setTimeout(() => finish(false), releaseWaitMs);
				window.addEventListener("pointerdown", (next) => {
					if (next.pointerId === pointer) finish(false);
				}, capture);
				window.addEventListener("gotpointercapture", (got) => {
					if (got.pointerId === pointer && got.target !== item) finish(false);
				}, capture);
			}, capture);
			window.addEventListener("blur", () => finish(false), { signal: listeners.signal });
			document.addEventListener("visibilitychange", () => {
				if (document.hidden) finish(false);
			}, capture);
			document.addEventListener("keydown", (key) => {
				if (key.key !== "Escape") return;
				if (grabbing) {
					key.preventDefault();
					key.stopImmediatePropagation();
				}
				finish(false);
			}, capture);
			list.addEventListener("scroll", schedule, {
				passive: true,
				signal: listeners.signal
			});
			return () => {
				finish(false, false);
				releaseHold();
				clickGuard.abort();
				for (const animation of animations) animation.cancel();
			};
		}
		// src/client/workspaceColor.ts
		const tabGroupColors = [
			["#9d39f3", "#cb93ff"],
			["#c809a8", "#ff96de"],
			["#db1b2b", "#ff928b"],
			["#436bd7", "#a8bcff"],
			["#ff9436", "#ffb379"],
			["#ffd036", "#ffdd7a"],
			["#188129", "#87eb84"],
			["#007b83", "#88e3eb"],
			["#5f6369", "#dfe2e9"],
			["#4f46c8", "#b3adff"],
			["#4f7a00", "#c0e36a"],
			["#8e2443", "#f0a3b8"],
			["#0872ae", "#8fd0ff"],
			["#8a5a2e", "#e3b68c"],
			["#087a54", "#7fe3b8"],
			["#c4482c", "#ffa08a"],
			["#4f6b8a", "#b5c6db"],
			["#7e3a8f", "#dba6ec"],
			["#7c7a12", "#dcd77f"],
			["#b8860b", "#f5cf6b"]
		];
		const yellowOutline = "#eaab00";
		const paleInk = "#fff";
		const deepInk = "#202124";
		function pair(index) {
			const count = tabGroupColors.length;
			return tabGroupColors[(index % count + count) % count];
		}
		/** Chromium's GetColorWithMaxContrast: white on a color whose luma is under half, the dark ink otherwise. */
		function inkOn(hex) {
			const [red, green, blue] = [
				1,
				3,
				5
			].map((at) => parseInt(hex.slice(at, at + 2), 16));
			return .299 * red + .587 * green + .114 * blue < 128 ? paleInk : deepInk;
		}
		/** A group's fill color; past the last one, the palette starts over. */
		function workspaceColor(index) {
			const [light, dark] = pair(index);
			return `light-dark(${light}, ${dark})`;
		}
		/** The color of a group's line and of the outline of its selected tab. */
		function workspaceLine(index) {
			const [light, dark] = pair(index);
			return `light-dark(${light === "#ffd036" ? yellowOutline : light}, ${dark})`;
		}
		/** The text color for a label filled with `workspaceColor(index)`. */
		function workspaceInk(index) {
			const [light, dark] = pair(index);
			return `light-dark(${inkOn(light)}, ${inkOn(dark)})`;
		}
		// \0dsh-css:src\client\compactHeader.module.css?e451289ab2.mjs
		const css$1 = ".YsH51W_anchor:has([role=tab][aria-selected=true])~:is([data-slot=\"conversation.session.header\"],[data-slot=conversation\\.header])>header:not([aria-hidden=true]):has([data-conversation-header-corner]):is(:has(>[role=tablist]),:has(>[data-slot=\"conversation.session.header\"]>div>[data-conversation-tabs])){min-height:38px;padding:1px 12px 0 max(9px, var(--dsh-frame-leading-clearance,0px));flex-wrap:wrap;align-items:center;column-gap:8px;display:flex;&>[data-conversation-header-leading]{order:0}&>[data-conversation-header-leading]:empty,&>[data-conversation-header-leading]:has(>[data-slot=\"conversation.header.leading\"]:only-child:empty){display:none}&>[role=tablist],&>[data-slot=\"conversation.session.header\"]>div:has(>[data-conversation-tabs]){flex-wrap:nowrap;flex:10rem;order:1;align-self:stretch;align-items:center;gap:12px;width:auto;min-width:0;min-height:35px;margin:0;padding:0;&>[data-conversation-tabs]~*{-webkit-app-region:no-drag}&>[data-conversation-tabs]~*>button{margin-block:0}&>[data-conversation-tabs]{scrollbar-width:none;flex-wrap:nowrap;align-self:stretch;align-items:stretch;gap:0;max-width:100%;overflow-x:auto}&[role=tablist]{scrollbar-width:none;gap:0;overflow-x:auto}&>button[role=tab],&>[data-conversation-tabs]>button[role=tab]{--dsh-tab-hit-inline:8px;min-height:34px;padding:0 var(--dsh-tab-hit-inline);white-space:nowrap;transition:color var(--ds-transition-duration-fast,.1s) ease-out;-webkit-app-region:no-drag;flex:none;align-self:stretch;margin:0;@media (hover:hover){&:not([aria-selected=true]):hover{color:var(--dsw-alias-label-secondary,CanvasText)}}}}&>div:has(>[data-conversation-header-corner]),&>[data-slot=\"conversation.session.header\"]>div:has(>[data-conversation-header-corner]){flex-wrap:wrap;flex:0 auto;order:2;justify-content:flex-end;align-items:center;gap:2px 6px;min-width:0;max-width:100%;min-height:34px;margin-inline-start:auto;padding:0;container-type:normal;&>div:has(>nav+div>[data-slot=\"conversation.session.header.actions\"]){flex-wrap:wrap;flex:0 auto;align-items:center;gap:4px;max-width:100%;margin:0;padding:0;overflow:visible;mask-image:none}&>div>div:has(>[data-slot=\"conversation.session.header.actions\"]),&>div:has(>[data-slot=\"conversation.session.header.utilities\"]){flex-wrap:wrap;gap:4px;max-width:100%;margin:0}&>[data-conversation-header-corner]{margin:0}&>div>nav{-webkit-app-region:no-drag}&>div>nav>span:only-child>:is(button:disabled,span):first-child:has(+[data-slot=\"conversation.session.header.lineage\"]),&>div>nav:has(>span:only-child>:is(button:disabled,span):first-child+[data-slot=\"conversation.session.header.lineage\"]:empty){display:none}}}";
		const tagId$1 = "dsh-tab-bar/compactHeader.module.css";
		if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId$1) + "]") === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "dsh-tab-bar";
			tag.dataset.pluginCss = tagId$1;
			tag.textContent = css$1;
			document.head.appendChild(tag);
		}
		var compactHeader_module_css_e451289ab2_default = { "anchor": "YsH51W_anchor" };
		// src/client/TabStrip.tsx
		const conversationSelector = "[data-slot=\"main.conversation\"] > [data-phase], [data-dsh-tab-bar-empty]";
		const statusLabels = {
			question: "tab.waitingAnswer",
			approval: "tab.waitingApproval",
			"plan-review": "tab.planReview",
			running: "tab.running",
			done: "tab.unread",
			failed: "tab.failed"
		};
		function revealTab(list, item) {
			const area = list.getBoundingClientRect();
			const tab = item.getBoundingClientRect();
			const padding = getComputedStyle(list);
			const left = area.left + parseFloat(padding.paddingLeft);
			const right = area.right - parseFloat(padding.paddingRight);
			if (tab.left < left) list.scrollLeft += tab.left - left;
			else if (tab.right > right) list.scrollLeft += tab.right - right;
		}
		function markOverflow(list) {
			list.toggleAttribute("data-overflow-start", list.scrollLeft > 1);
			list.toggleAttribute("data-overflow-end", list.scrollWidth - list.clientWidth - list.scrollLeft > 1);
		}
		function isMouseClick(event) {
			if (!event.detail) return false;
			if ("pointerType" in event.nativeEvent) return event.nativeEvent.pointerType === "mouse";
			return matchMedia("(hover: hover) and (pointer: fine)").matches;
		}
		function useTabMount(navigationPage) {
			const [seat] = (0, react.useState)(() => {
				const seat = document.createElement("div");
				seat.dataset.dshTabBar = "mount";
				seat.classList.add(tabs_module_css_75f47fabf9_default.mount, compactHeader_module_css_e451289ab2_default.anchor);
				return seat;
			});
			const [attachment, setAttachment] = (0, react.useState)(null);
			const focusedWorkspace = (0, react.useRef)(null);
			(0, react.useEffect)(() => {
				const forget = () => {
					focusedWorkspace.current = null;
				};
				const trackFocus = (event) => {
					const button = event.target;
					focusedWorkspace.current = button instanceof HTMLButtonElement && seat.contains(button) && button.matches("[data-dsh-tab-bar=\"group\"]:focus-visible") ? button.closest("[data-workspace-id]")?.dataset.workspaceId ?? null : null;
				};
				document.addEventListener("focusin", trackFocus);
				document.addEventListener("pointerdown", forget, true);
				window.addEventListener("blur", forget);
				return () => {
					document.removeEventListener("focusin", trackFocus);
					document.removeEventListener("pointerdown", forget, true);
					window.removeEventListener("blur", forget);
				};
			}, [seat]);
			(0, react.useLayoutEffect)(() => {
				const id = focusedWorkspace.current;
				if (attachment && id && document.activeElement === document.body) seat.querySelector(`[data-workspace-id="${CSS.escape(id)}"] > [data-dsh-tab-bar="group"]`)?.focus({ preventScroll: true });
			}, [attachment, seat]);
			(0, react.useLayoutEffect)(() => () => seat.remove(), [seat]);
			(0, react.useLayoutEffect)(() => {
				const locate = () => {
					if (seat.isConnected && observerTarget === seat.parentElement) return;
					observer.disconnect();
					const panel = navigationPage ? document.querySelector("[data-slot=\"main\"]")?.parentElement : document.querySelector(conversationSelector);
					if (panel) {
						if (seat.parentElement !== panel) panel.prepend(seat);
						observerTarget = panel;
						for (let node = panel; node; node = node.parentElement) observer.observe(node, { childList: true });
						setAttachment({ seat });
					} else {
						seat.remove();
						setAttachment(null);
						observer.observe(document.body, {
							childList: true,
							subtree: true
						});
					}
				};
				let observerTarget;
				const observer = new MutationObserver(() => {
					if (!seat.isConnected) (0, react_dom.flushSync)(locate);
				});
				locate();
				return () => observer.disconnect();
			}, [navigationPage, seat]);
			return attachment;
		}
		function TabStrip({ controller, menu, installer, updates, navigation, t, usePanelInfo }) {
			const panelId = usePanelInfo((panel) => panel.activePanelId);
			(0, react.useLayoutEffect)(() => {
				controller.observePanel(panelId);
				navigation.observe(panelId);
			}, [
				controller,
				navigation,
				panelId
			]);
			const snapshot = (0, react.useSyncExternalStore)(controller.subscribe, controller.getSnapshot);
			const panelTabs = (0, react.useSyncExternalStore)(navigation.subscribe, navigation.getSnapshot);
			const navigationPage = panelId !== null && panelId !== "dsh-tab-bar-empty";
			const activePanel = panelTabs.find((tab) => tab.id === panelId);
			const { restoringPanelIds } = snapshot;
			const visiblePanels = (0, react.useMemo)(() => restoringPanelIds ? panelTabs.filter((tab) => !restoringPanelIds.has(tab.id)) : panelTabs, [panelTabs, restoringPanelIds]);
			if (!snapshot.restoringTabIds && !snapshot.tabs.length && !panelTabs.length || navigationPage && !activePanel) return null;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(OpenTabStrip, {
				controller,
				menu,
				installer,
				updates,
				navigation,
				t,
				snapshot,
				panelTabs: visiblePanels,
				activePanel
			});
		}
		function OpenTabStrip({ controller, menu: menuBridge, installer, updates, navigation, t, snapshot, panelTabs, activePanel }) {
			const attachment = useTabMount(activePanel !== void 0);
			const mount = attachment?.seat ?? null;
			const availableVersion = (0, react.useSyncExternalStore)(updates.subscribe, updates.getSnapshot);
			const updateLabel = availableVersion ? t("update.details", { version: availableVersion }) : null;
			const { tabs: allTabs, restoringTabIds, workspaces, collapsedWorkspaceIds, workspaceColorSlots } = snapshot;
			const tabs = (0, react.useMemo)(() => restoringTabIds ? allTabs.filter((tab) => !restoringTabIds.has(tab.id)) : allTabs, [allTabs, restoringTabIds]);
			const showCreateButton = restoringTabIds === null || tabs.length > 0 || panelTabs.length > 0;
			const sessionId = snapshot.activeId && !restoringTabIds?.has(snapshot.activeId) ? snapshot.activeId : null;
			const panelId = (panel) => "panel:" + panel.id;
			const activeId = activePanel ? panelTabs.includes(activePanel) ? panelId(activePanel) : null : sessionId;
			const displayedPanels = panelTabs.map((panel) => ({
				id: panelId(panel),
				title: panel.title,
				running: false,
				workspaceId: "",
				panel
			}));
			const collapsed = new Set(collapsedWorkspaceIds);
			const visibleTabs = [...tabs.filter((tab) => tab.id === sessionId || !collapsed.has(tab.workspaceId)), ...displayedPanels];
			const scroller = (0, react.useRef)(null);
			const createButton = (0, react.useRef)(null);
			const rightActions = (0, react.useRef)(null);
			const tabButtons = (0, react.useRef)(/* @__PURE__ */ new Map());
			const pendingFocus = (0, react.useRef)(null);
			const widthAtClose = (0, react.useRef)(null);
			const stopDrag = (0, react.useRef)(void 0);
			const workspaceLanding = (0, react.useRef)(null);
			const workspaceAnimations = (0, react.useRef)([]);
			const strip = (0, react.useRef)(null);
			const errorNode = (0, react.useRef)(null);
			const [error, setError] = (0, react.useState)(null);
			const [refreshing, setRefreshing] = (0, react.useState)(() => /* @__PURE__ */ new Set());
			const activeTab = (0, react.useRef)(activeId);
			const refreshToastSequence = (0, react.useRef)(0);
			const [refreshFeedback, setRefreshFeedback] = (0, react.useState)(null);
			const currentRefreshFeedback = refreshFeedback?.id === activeId ? refreshFeedback : null;
			const refreshToast = currentRefreshFeedback?.ok ? currentRefreshFeedback : null;
			const visibleError = currentRefreshFeedback?.ok === false ? "error.refresh" : error;
			const dismissRefreshToast = (0, react.useCallback)(() => {
				setRefreshFeedback((current) => current === refreshToast ? null : current);
			}, [refreshToast]);
			const [focusedId, setFocusedId] = (0, react.useState)(null);
			const [previewWorkspaceId, setPreviewWorkspaceId] = (0, react.useState)(null);
			const hintNode = (0, react.useRef)(null);
			const hintTimer = (0, react.useRef)(void 0);
			const [hint, setHint] = (0, react.useState)(null);
			const [menu, setMenu] = (0, react.useState)(null);
			const menuAnchor = menu?.anchor;
			const getMenuAnchor = (0, react.useCallback)(() => menuAnchor ?? null, [menuAnchor]);
			(0, react.useLayoutEffect)(() => {
				activeTab.current = activeId;
				setRefreshFeedback((current) => current?.id === activeId ? current : null);
			}, [activeId]);
			(0, react.useLayoutEffect)(() => () => {
				stopDrag.current?.();
			}, [mount]);
			(0, react.useLayoutEffect)(() => () => {
				for (const animation of workspaceAnimations.current) animation.cancel();
			}, []);
			const showHint = (anchor, text, delay) => {
				window.clearTimeout(hintTimer.current);
				hintTimer.current = window.setTimeout(() => setHint({
					text,
					anchor
				}), delay);
			};
			const hideHint = () => {
				window.clearTimeout(hintTimer.current);
				setHint(null);
			};
			(0, react.useEffect)(() => () => window.clearTimeout(hintTimer.current), []);
			function hintProps(text) {
				return {
					onPointerEnter(event) {
						if (event.pointerType === "mouse") showHint(event.currentTarget, text, 500);
					},
					onFocus(event) {
						if (event.currentTarget.matches(":focus-visible")) showHint(event.currentTarget, text, 0);
					},
					onPointerLeave: hideHint,
					onPointerDown: hideHint,
					onBlur: hideHint
				};
			}
			(0, react.useLayoutEffect)(() => {
				const node = hintNode.current;
				if (!node || !hint) return;
				if (!hint.anchor.isConnected) {
					setHint(null);
					return;
				}
				const anchor = hint.anchor.getBoundingClientRect();
				const margin = 12;
				const width = node.offsetWidth;
				const left = Math.max(margin, Math.min(anchor.left + (anchor.width - width) / 2, window.innerWidth - margin - width));
				node.style.left = `${Math.round(left)}px`;
				node.style.top = `${Math.round(anchor.bottom + 8)}px`;
			}, [hint]);
			const releaseWidth = () => {
				widthAtClose.current = null;
				scroller.current?.style.removeProperty("--tabs-close-width");
			};
			(0, react.useEffect)(() => {
				if (!error) return;
				const timer = window.setTimeout(() => setError(null), 5e3);
				return () => window.clearTimeout(timer);
			}, [error]);
			(0, react.useEffect)(() => {
				if (refreshFeedback?.ok !== false) return;
				const timer = window.setTimeout(() => {
					setRefreshFeedback((current) => current === refreshFeedback ? null : current);
				}, 5e3);
				return () => window.clearTimeout(timer);
			}, [refreshFeedback]);
			(0, react.useLayoutEffect)(() => {
				const node = errorNode.current;
				const anchor = strip.current?.getBoundingClientRect();
				if (!node || !anchor) return;
				node.style.top = `${Math.round(anchor.bottom + 4)}px`;
				node.style.right = `${Math.round(document.documentElement.clientWidth - anchor.right + 8)}px`;
			}, [visibleError]);
			(0, react.useLayoutEffect)(() => {
				const list = scroller.current;
				const actions = rightActions.current;
				if (!mount || !list || !actions) return;
				let frame = 0;
				const reveal = () => {
					const width = widthAtClose.current;
					if (width && (width.mount !== mount.clientWidth || width.actions !== actions.offsetWidth)) releaseWidth();
					if (list.hasAttribute("data-reordering")) {
						cancelAnimationFrame(frame);
						frame = requestAnimationFrame(() => {
							if (!list.hasAttribute("data-reordering")) reveal();
						});
						return;
					}
					const item = list.querySelector("[data-tab-workspace]:has(:focus-visible), [data-tab-panel]:has(:focus-visible)") ?? (activeId ? tabButtons.current.get(activeId)?.parentElement : null);
					if (item) revealTab(list, item);
					markOverflow(list);
				};
				reveal();
				const observer = new ResizeObserver(reveal);
				observer.observe(list);
				observer.observe(mount);
				observer.observe(actions);
				return () => {
					cancelAnimationFrame(frame);
					observer.disconnect();
				};
			}, [
				activeId,
				mount,
				attachment
			]);
			(0, react.useEffect)(() => {
				const list = scroller.current;
				if (!list) return;
				const measure = () => {
					markOverflow(list);
					window.clearTimeout(hintTimer.current);
					setHint(null);
				};
				const wheel = (event) => {
					if (list.hasAttribute("data-reordering")) return;
					if (event.defaultPrevented || event.ctrlKey || event.shiftKey || event.metaKey || event.altKey || event.deltaX || !event.deltaY) return;
					const step = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? list.clientWidth : 1;
					const target = Math.max(0, Math.min(list.scrollWidth - list.clientWidth, list.scrollLeft + event.deltaY * step));
					if (Math.abs(target - list.scrollLeft) < .5) return;
					event.preventDefault();
					list.scrollLeft = target;
				};
				list.addEventListener("scroll", measure, { passive: true });
				list.addEventListener("wheel", wheel, { passive: false });
				return () => {
					list.removeEventListener("scroll", measure);
					list.removeEventListener("wheel", wheel);
				};
			}, [mount]);
			(0, react.useLayoutEffect)(() => {
				if (scroller.current) markOverflow(scroller.current);
				if (pendingFocus.current === null || !mount) return;
				const frame = requestAnimationFrame(() => {
					const id = pendingFocus.current;
					pendingFocus.current = null;
					if (id === null) return;
					const button = tabButtons.current.get(id) ?? createButton.current;
					button?.focus({ preventScroll: true });
					if (id && scroller.current && button?.parentElement) revealTab(scroller.current, button.parentElement);
				});
				return () => cancelAnimationFrame(frame);
			}, [
				tabs,
				panelTabs,
				activeId,
				collapsedWorkspaceIds,
				mount,
				attachment
			]);
			(0, react.useLayoutEffect)(() => {
				const pending = workspaceLanding.current;
				const list = scroller.current;
				if (!pending || !mount || !list?.isConnected || !tabs.some((tab) => pending.moved.has(tab.id))) return;
				workspaceLanding.current = null;
				for (const animation of workspaceAnimations.current) animation.cancel();
				workspaceAnimations.current = [];
				if (list.hasAttribute("data-reordering") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
				const arrivals = /* @__PURE__ */ new Map();
				for (const [id, left] of pending.moved) {
					const item = tabButtons.current.get(id)?.parentElement;
					if (item) arrivals.set(item, left);
				}
				for (const item of Array.from(list.children)) {
					if (!(item instanceof HTMLElement)) continue;
					const arrival = arrivals.get(item);
					const before = arrival ?? pending.previous.get(item);
					if (before === void 0) continue;
					const animation = animateTabLanding(item, before - item.getBoundingClientRect().left, arrival !== void 0, 240);
					if (animation) workspaceAnimations.current.push(animation);
				}
			}, [
				tabs,
				mount,
				attachment
			]);
			const open = (id) => {
				setError(null);
				if (activeId === id) return;
				const panel = displayedPanels.find((tab) => tab.id === id)?.panel;
				if ((panel || activePanel) && tabButtons.current.get(id)?.matches(":focus-visible")) pendingFocus.current = id;
				try {
					if (panel) navigation.select(panel.id);
					else if (activePanel && sessionId === id) navigation.select(null);
					else controller.open(id);
				} catch {
					pendingFocus.current = null;
					setError("error.open");
				}
			};
			const refresh = async (id) => {
				if (refreshing.has(id) || !controller.canRefresh(id)) return;
				hideHint();
				setError(null);
				setRefreshFeedback(null);
				setRefreshing((ids) => new Set(ids).add(id));
				let ok = false;
				try {
					await controller.refresh(id);
					ok = true;
				} catch {} finally {
					if (activeTab.current === id && controller.getSnapshot().activeId === id) setRefreshFeedback({
						id,
						ok,
						sequence: ++refreshToastSequence.current
					});
					setRefreshing((ids) => {
						const remaining = new Set(ids);
						remaining.delete(id);
						return remaining;
					});
				}
			};
			const close = (id, index, mouse = false) => {
				setError(null);
				const item = tabButtons.current.get(id)?.parentElement;
				const tab = visibleTabs[index];
				if (!tab || tab.id !== id) return;
				const next = visibleTabs[index + 1];
				if (mouse && next && next.workspaceId === tab.workspaceId && Boolean(next.panel) === Boolean(tab.panel) && item && mount && scroller.current) {
					scroller.current.style.setProperty("--tabs-close-width", item.getBoundingClientRect().width + "px");
					widthAtClose.current = {
						mount: mount.clientWidth,
						actions: rightActions.current?.offsetWidth ?? 0
					};
				} else releaseWidth();
				const restoreFocus = item?.contains(document.activeElement) || visibleTabs.length === 1;
				try {
					if (tab.panel) {
						let nextId = activeId;
						if (id === activeId) {
							const previous = visibleTabs[index - 1];
							const neighbor = next?.panel ? next : previous?.panel ? previous : null;
							if (neighbor?.panel) navigation.select(neighbor.panel.id);
							else navigation.select(null);
							nextId = neighbor?.id ?? sessionId;
						}
						navigation.remove(tab.panel.id);
						if (restoreFocus) pendingFocus.current = nextId ?? "";
					} else {
						controller.close(id);
						if (restoreFocus) pendingFocus.current = activePanel ? activeId : controller.getSnapshot().activeId ?? "";
					}
				} catch {
					releaseWidth();
					pendingFocus.current = null;
					setError("error.close");
				}
			};
			(0, react.useEffect)(() => {
				if (menu && !tabs.some((tab) => tab.id === menu.tabId)) setMenu(null);
			}, [menu, tabs]);
			const openMenu = (event, id, title) => {
				event.preventDefault();
				event.stopPropagation();
				hideHint();
				const native = event.nativeEvent;
				const anchor = "pointerType" in native && native.pointerType === "" ? event.currentTarget.getBoundingClientRect() : new DOMRect(event.clientX, event.clientY, 0, 0);
				if (menuBridge.open(id, title, {
					x: anchor.left,
					y: anchor.bottom
				})) {
					setMenu(null);
					return;
				}
				const focused = document.activeElement;
				const returnFocus = focused instanceof HTMLElement && focused !== document.body && !strip.current?.contains(focused) && !focused.closest("[role=\"menu\"]") ? focused : tabButtons.current.get(id);
				setMenu({
					tabId: id,
					anchor,
					returnFocus: returnFocus ?? null
				});
			};
			const dismissMenu = () => {
				if (!menu) return;
				setMenu(null);
				const focused = document.activeElement;
				if (focused && focused !== document.body && !focused.closest("[role=\"menu\"]")) return;
				if (menu.returnFocus?.isConnected) menu.returnFocus.focus({ preventScroll: true });
			};
			const closeToRight = (id, sameGroup) => {
				releaseWidth();
				setError(null);
				try {
					controller.closeToRight(id, sameGroup);
				} catch {
					setError("error.close");
				}
			};
			const tabMenuActions = (id) => {
				const { tabs: current, restoringTabIds } = controller.getSnapshot();
				const index = current.findIndex((tab) => tab.id === id);
				const tab = current[index];
				if (!tab) return [];
				const right = current.slice(index + 1).filter((tab) => !restoringTabIds?.has(tab.id));
				return [{
					id: "close-right",
					label: t("menu.closeRight"),
					disabled: !right.length,
					separatorBefore: true,
					run: () => closeToRight(id, false)
				}, {
					id: "close-right-in-group",
					label: t("menu.closeRightInGroup"),
					disabled: !tab.workspaceId || !right.some((other) => other.workspaceId === tab.workspaceId),
					run: () => closeToRight(id, true)
				}];
			};
			(0, react.useLayoutEffect)(() => {
				menuBridge.provide({
					source: controller,
					resolve: tabMenuActions
				});
				return () => menuBridge.provide(void 0);
			});
			const create = async (workspaceId) => {
				hideHint();
				releaseWidth();
				setError(null);
				try {
					await controller.create(workspaceId);
				} catch {
					setError("error.create");
				}
			};
			const navigate = (event, index) => {
				if (event.defaultPrevented || event.metaKey || event.altKey) return;
				if (event.ctrlKey) {
					const tab = visibleTabs[index];
					const previous = event.shiftKey ? "PageUp" : "ArrowLeft";
					const next = event.shiftKey ? "PageDown" : "ArrowRight";
					if (event.key !== previous && event.key !== next) return;
					event.preventDefault();
					event.stopPropagation();
					const to = index + (event.key === previous ? -1 : 1);
					const neighbor = visibleTabs[to];
					if (!neighbor || neighbor.workspaceId !== tab.workspaceId || Boolean(neighbor.panel) !== Boolean(tab.panel)) return;
					pendingFocus.current = tab.id;
					if (tab.panel && neighbor.panel) navigation.move(tab.panel.id, neighbor.panel.id);
					else controller.move(tab.id, allTabs.indexOf(neighbor));
					return;
				}
				if (event.shiftKey) return;
				let target;
				switch (event.key) {
					case "ArrowLeft":
						target = (index + visibleTabs.length - 1) % visibleTabs.length;
						break;
					case "ArrowRight":
						target = (index + 1) % visibleTabs.length;
						break;
					case "Home":
						target = 0;
						break;
					case "End":
						target = visibleTabs.length - 1;
						break;
					case "Delete":
						event.preventDefault();
						event.stopPropagation();
						close(visibleTabs[index].id, index);
						return;
					default: return;
				}
				event.preventDefault();
				event.stopPropagation();
				const button = tabButtons.current.get(visibleTabs[target].id);
				button?.focus({ preventScroll: true });
				if (button?.parentElement && scroller.current) revealTab(scroller.current, button.parentElement);
			};
			const startDrag = (event, tab) => {
				const list = scroller.current;
				const item = event.currentTarget.parentElement;
				if (!list || !item || !event.isPrimary || event.button !== 0 || event.pointerType === "touch") return;
				stopDrag.current?.();
				for (const animation of workspaceAnimations.current) animation.cancel();
				workspaceAnimations.current = [];
				const panel = tab.panel;
				stopDrag.current = startTabPointerDrag(event.nativeEvent, list, item, {
					onStart: releaseWidth,
					workspaceAt: !panel && controller.canMoveBlank(tab.id) ? (x, y, railItem) => {
						const hit = railItem ?? document.elementFromPoint(x, y);
						const group = hit?.closest("[data-workspace-id], [data-tab-workspace]");
						const target = group && list.contains(group) ? {
							id: group.dataset.workspaceId ?? group.dataset.tabWorkspace,
							element: group
						} : sidebarWorkspaceDrop(hit);
						if (target?.id && controller.canMoveBlank(tab.id, target.id)) return {
							id: target.id,
							element: target.element
						};
					} : void 0,
					onWorkspaceCommit(workspace, releaseLeft, beforeId, clearPreview) {
						setError(null);
						let arrivalId;
						return controller.moveBlank(tab.id, workspace, (targetId) => {
							const rail = scroller.current;
							if (rail && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
								workspaceLanding.current ??= {
									previous: new Map(Array.from(rail.isConnected ? rail.children : [], (node) => [node, node.getBoundingClientRect().left])),
									moved: /* @__PURE__ */ new Map()
								};
								workspaceLanding.current.moved.set(targetId, releaseLeft);
								arrivalId = targetId;
							}
							clearPreview();
						}, beforeId).catch(() => {
							if (arrivalId) {
								workspaceLanding.current?.moved.delete(arrivalId);
								if (!workspaceLanding.current?.moved.size) workspaceLanding.current = null;
							}
							setError("error.moveWorkspace");
						});
					},
					onCommit(toIndex) {
						if (panel) {
							const target = panelTabs[toIndex];
							if (target) (0, react_dom.flushSync)(() => navigation.move(panel.id, target.id));
							return;
						}
						const current = controller.getSnapshot().tabs;
						const target = tabs.filter((candidate) => candidate.workspaceId === tab.workspaceId)[toIndex];
						const index = target ? current.findIndex((candidate) => candidate.id === target.id) : -1;
						if (index < 0) return;
						(0, react_dom.flushSync)(() => {
							controller.move(tab.id, index);
							open(tab.id);
						});
					}
				});
			};
			if (!mount) return null;
			const visibleIndices = new Map(visibleTabs.map((tab, index) => [tab.id, index]));
			const focusable = (focusedId !== null && visibleIndices.has(focusedId) ? focusedId : null) ?? activeId ?? visibleTabs[0]?.id;
			const workspacesById = new Map(workspaces.map((workspace) => [workspace.id, workspace]));
			const menuActions = menu ? tabMenuActions(menu.tabId) : [];
			const menuItems = menuActions.length ? menuActions.map(({ id, label, disabled }) => ({
				id,
				label,
				...disabled && { disabled }
			})) : null;
			const groups = /* @__PURE__ */ new Map();
			for (const tab of tabs) {
				const group = groups.get(tab.workspaceId);
				if (group) group.push(tab);
				else groups.set(tab.workspaceId, [tab]);
			}
			function workspaceStyle(id) {
				const slot = workspaceColorSlots.get(id);
				if (slot === void 0) return {
					"--workspace-color": "var(--tabs-muted)",
					"--workspace-line": "var(--tabs-muted)",
					"--workspace-ink": "var(--tabs-page)"
				};
				return {
					"--workspace-color": workspaceColor(slot),
					"--workspace-line": workspaceLine(slot),
					"--workspace-ink": workspaceInk(slot)
				};
			}
			function renderTab(tab, name, groupStyle) {
				const index = visibleIndices.get(tab.id);
				if (index === void 0) return null;
				const active = activeId === tab.id;
				const title = tab.title.trim() || t("tab.untitled");
				const accessibleTitle = tab.panel ? title : `${title} · ${name}`;
				const closeLabel = `${t("tab.close")} · ${accessibleTitle}`;
				const reloading = refreshing.has(tab.id);
				const running = tab.running || tab.subagentRunning;
				const showRefresh = active && !tab.panel && !tab.pendingInteraction && !running && (reloading || snapshot.refreshableId === tab.id);
				const refreshLabel = t(reloading ? "tab.refreshing" : "tab.refresh");
				const state = tab.pendingInteraction ?? (running ? "running" : tab.unread);
				const label = state ? `${accessibleTitle} · ${t(statusLabels[state])}` : accessibleTitle;
				return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: tabs_module_css_75f47fabf9_default.item,
					role: "presentation",
					style: groupStyle,
					"data-tab-workspace": tab.panel ? void 0 : tab.workspaceId,
					"data-tab-panel": tab.panel?.id,
					"data-active": active || void 0,
					"data-running": running || void 0,
					"data-unread": tab.unread,
					onMouseDown: (event) => {
						if (event.button === 1) event.preventDefault();
					},
					onContextMenu: tab.panel ? void 0 : (event) => openMenu(event, tab.id, title),
					onAuxClick: (event) => {
						if (event.button !== 1) return;
						event.preventDefault();
						event.stopPropagation();
						close(tab.id, index, isMouseClick(event));
					},
					children: [
						active && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(TabSurface, { grouped: Boolean(tab.workspaceId) }),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
							ref: (node) => {
								if (node) tabButtons.current.set(tab.id, node);
								else tabButtons.current.delete(tab.id);
							},
							className: tabs_module_css_75f47fabf9_default.tab,
							type: "button",
							role: "tab",
							"aria-selected": active,
							"data-dsh-tab-bar": "tab",
							"data-session-id": tab.panel ? void 0 : tab.id,
							"data-panel-id": tab.panel?.id,
							tabIndex: tab.id === focusable ? 0 : -1,
							title: tab.panel ? title : void 0,
							"aria-label": label,
							"aria-posinset": index + 1,
							"aria-setsize": visibleTabs.length,
							"aria-keyshortcuts": "Delete Control+ArrowLeft Control+ArrowRight Control+Shift+PageUp Control+Shift+PageDown",
							onPointerDown: (event) => startDrag(event, tab),
							onFocus: () => setFocusedId(tab.id),
							onClick: () => open(tab.id),
							onKeyDown: (e) => navigate(e, index),
							children: [tab.panel ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(NavigationIcon, {
								title,
								active
							}) : tab.pendingInteraction ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.StateDot, {
								className: tabs_module_css_75f47fabf9_default.waitingDot,
								state: "warning",
								size: 10
							}) : state === "running" ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
								className: tabs_module_css_75f47fabf9_default.status,
								viewBox: "0 0 16 16",
								"aria-hidden": "true",
								"data-dsh-tab-bar": "running",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
									className: tabs_module_css_75f47fabf9_default.statusTrack,
									cx: "8",
									cy: "8",
									r: "6"
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
									className: tabs_module_css_75f47fabf9_default.statusArc,
									cx: "8",
									cy: "8",
									r: "6",
									pathLength: "100"
								})]
							}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
								className: tabs_module_css_75f47fabf9_default.conversationIcon,
								viewBox: "0 0 16 16",
								"aria-hidden": "true",
								"data-dsh-tab-bar": "conversation-icon",
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M4 3h8a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H6.5L3 13.5v-2.8a2 2 0 0 1-1-1.7V5a2 2 0 0 1 2-2Z" })
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
								className: tabs_module_css_75f47fabf9_default.tabCaption,
								children: [(state === "done" || state === "failed") && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.StateDot, {
									className: tabs_module_css_75f47fabf9_default.unread,
									state: state === "failed" ? "error" : "done",
									size: 8
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: tabs_module_css_75f47fabf9_default.title,
									children: title
								})]
							})]
						}),
						showRefresh && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							className: tabs_module_css_75f47fabf9_default.refresh,
							type: "button",
							"aria-label": `${refreshLabel} · ${accessibleTitle}`,
							"aria-disabled": reloading || void 0,
							"data-dsh-tab-bar": "refresh",
							"data-session-id": tab.id,
							"data-refreshing": reloading || void 0,
							tabIndex: tab.id === focusable ? 0 : -1,
							...hintProps(refreshLabel),
							onMouseDown: (event) => {
								if (event.button === 0) event.preventDefault();
							},
							onClick: () => {
								refresh(tab.id);
							},
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
								"aria-hidden": "true",
								viewBox: "0 0 16 16",
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M13 7a5.1 5.1 0 1 0-.65 4M13 3.5V7H9.5" })
							})
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							className: tabs_module_css_75f47fabf9_default.close,
							type: "button",
							title: closeLabel,
							"aria-label": closeLabel,
							"data-dsh-tab-bar": "close",
							"data-session-id": tab.panel ? void 0 : tab.id,
							"data-panel-id": tab.panel?.id,
							tabIndex: tab.id === focusable ? 0 : -1,
							onMouseDown: (event) => {
								if (event.button === 0) event.preventDefault();
							},
							onClick: (event) => close(tab.id, index, isMouseClick(event)),
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
								"aria-hidden": "true",
								viewBox: "0 0 16 16",
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "m4.5 4.5 7 7m0-7-7 7" })
							})
						})
					]
				}, tab.id);
			}
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
				(0, react_dom.createPortal)(/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					ref: strip,
					className: tabs_module_css_75f47fabf9_default.strip,
					"data-dsh-tab-bar": "strip",
					"data-window-drag": "",
					style: tabs[0]?.workspaceId ? workspaceStyle(tabs[0].workspaceId) : void 0,
					onPointerLeave: (event) => {
						if (event.pointerType === "mouse" && !scroller.current?.hasAttribute("data-reordering")) releaseWidth();
					},
					onKeyDownCapture: releaseWidth,
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							ref: scroller,
							className: tabs_module_css_75f47fabf9_default.list,
							role: "tablist",
							"aria-label": t("tabs.label"),
							onBlur: (event) => {
								if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) setFocusedId(null);
							},
							children: [Array.from(groups, ([workspaceId, members]) => {
								if (!workspaceId) return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(react.Fragment, { children: members.map((tab) => renderTab(tab, t("workspace.ungrouped"))) }, workspaceId);
								const name = workspacesById.get(workspaceId)?.name ?? workspaceId;
								const groupStyle = workspaceStyle(workspaceId);
								return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
									className: tabs_module_css_75f47fabf9_default.groupControls,
									style: groupStyle,
									role: "presentation",
									"data-workspace-id": workspaceId,
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(WorkspaceGroup, {
										workspaceId,
										name,
										openTabs: members,
										collapsed: collapsed.has(workspaceId),
										activeId: activePanel ? null : sessionId,
										previewOpen: previewWorkspaceId === workspaceId,
										setPreviewOpen: setPreviewWorkspaceId,
										controller,
										t,
										onOpen: open,
										onCreate: create,
										onToggle: () => {
											releaseWidth();
											controller.toggleGroup(workspaceId);
										}
									})
								}), members.map((tab) => renderTab(tab, name, groupStyle))] }, workspaceId);
							}), displayedPanels.map((tab) => renderTab(tab, ""))]
						}),
						showCreateButton && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							ref: createButton,
							className: tabs_module_css_75f47fabf9_default.add,
							type: "button",
							"aria-label": t("tab.create"),
							"data-dsh-tab-bar": "new",
							onClick: () => void create(),
							...hintProps(t("tab.create")),
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
								"aria-hidden": "true",
								viewBox: "0 0 16 16",
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M8 2.5v11M2.5 8h11" })
							})
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							ref: rightActions,
							className: tabs_module_css_75f47fabf9_default.rightActions,
							children: [updateLabel && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("a", {
								className: tabs_module_css_75f47fabf9_default.update,
								"data-dsh-tab-bar": "update",
								href: npmPluginUrl,
								target: "_blank",
								rel: "noopener noreferrer",
								"aria-label": updateLabel,
								title: updateLabel,
								onClick: (event) => {
									if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
									if (updates.openDetails()) event.preventDefault();
								},
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
									"aria-hidden": "true",
									viewBox: "0 0 16 16",
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M8 12.5v-9m-3.5 3.5L8 3.5 11.5 7" })
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: tabs_module_css_75f47fabf9_default.updateText,
									children: t("update.available")
								})]
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(AboutButton, {
								t,
								hint: hintProps(t("about.open")),
								hideHint,
								installer
							})]
						})
					]
				}), mount),
				visibleError && (0, react_dom.createPortal)(/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					ref: errorNode,
					className: tabs_module_css_75f47fabf9_default.error,
					role: "alert",
					"data-dsh-tab-bar": "error",
					children: t(visibleError)
				}), document.body),
				refreshToast !== null && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Toast, {
					anchor: strip.current,
					text: t("toast.refreshDone"),
					holdMs: 1800,
					onDone: dismissRefreshToast,
					icon: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
						width: "16",
						height: "16",
						viewBox: "0 0 16 16",
						fill: "none",
						stroke: "currentColor",
						strokeWidth: "1.5",
						strokeLinecap: "round",
						strokeLinejoin: "round",
						style: { color: "var(--dsw-alias-state-success-primary, #238751)" },
						"aria-hidden": "true",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
							cx: "8",
							cy: "8",
							r: "6"
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "m5.3 8 1.8 1.8 3.6-3.6" })]
					})
				}, refreshToast.sequence),
				hint && (0, react_dom.createPortal)(/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					ref: hintNode,
					className: tabs_module_css_75f47fabf9_default.hint,
					"aria-hidden": "true",
					"data-dsh-tab-bar": "tooltip",
					children: hint.text
				}), document.body),
				menuItems && (0, react_dom.createPortal)(/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: tabs_module_css_75f47fabf9_default.menuAnchor,
					"data-dsh-tab-bar": "menu",
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Menu, {
						open: true,
						portal: true,
						autoFocus: true,
						dense: true,
						anchor: null,
						items: menuItems,
						getAnchorRect: getMenuAnchor,
						onClose: dismissMenu,
						onSelect: (id) => {
							const action = menuActions.find((candidate) => candidate.id === id);
							dismissMenu();
							action?.run();
						}
					})
				}), document.body)
			] });
		}
		// \0dsh-css:src\client\workspaceLabel.module.css?bdf23c2336.mjs
		const css = ".czCDoW_label{min-width:0;max-width:min(16ch,16vw);color:var(--dsw-alias-label-secondary,GrayText);align-items:center;gap:5px;font-size:12px;line-height:1.4;display:inline-flex}.czCDoW_label svg{flex:none}.czCDoW_label span{text-overflow:ellipsis;white-space:nowrap;overflow:hidden}";
		const tagId = "dsh-tab-bar/workspaceLabel.module.css";
		if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId) + "]") === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "dsh-tab-bar";
			tag.dataset.pluginCss = tagId;
			tag.textContent = css;
			document.head.appendChild(tag);
		}
		var workspaceLabel_module_css_bdf23c2336_default = { "label": "czCDoW_label" };
		// src/client/WorkspaceLabel.tsx
		const { ReferenceIcon } = resolveWorkspaceIcons(_deepseek_ai_dsh_client_ui_primitives);
		function WorkspaceLabel({ sessionId, controller, t }) {
			const { restoringTabIds, activeId, tabs, workspaces } = (0, react.useSyncExternalStore)(controller.subscribe, controller.getSnapshot);
			if (activeId !== sessionId || restoringTabIds?.has(sessionId)) return null;
			const tab = tabs.find((item) => item.id === sessionId);
			if (!tab) return null;
			const workspace = workspaces.find((item) => item.id === tab.workspaceId);
			const name = workspace?.name ?? t("workspace.ungrouped");
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
				className: workspaceLabel_module_css_bdf23c2336_default.label,
				title: workspace?.path || name,
				"data-dsh-tab-bar": "workspace-label",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(ReferenceIcon, {
					kind: "folder",
					size: 14
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: name })]
			});
		}
		// src/client/locales.ts
		const NS = "dsh-tab-bar";
		const zh = {
			"tabs.label": "标签页",
			"empty.title": "没有打开的会话",
			"empty.hint": "从左侧栏打开已有会话或新建会话。",
			"error.moveWorkspace": "无法移动空白会话，原标签已保留。",
			"workspace.ungrouped": "未分组",
			"group.collapse": "收起「{name}」",
			"group.expand": "展开「{name}」（{count} 个标签页）",
			"group.title": "工作区：{name}",
			"group.empty": "暂无会话",
			"menu.closeRight": "关闭右侧所有标签",
			"menu.closeRightInGroup": "关闭右侧同组标签",
			"tab.untitled": "新会话页",
			"tab.running": "进行中",
			"tab.waitingAnswer": "等待回答",
			"tab.waitingApproval": "等待审批",
			"tab.planReview": "计划待审",
			"tab.unread": "已完成，未查看",
			"tab.failed": "运行出错，未查看",
			"tab.refresh": "刷新会话",
			"tab.refreshing": "正在刷新会话",
			"toast.refreshDone": "会话已刷新",
			"tab.close": "关闭标签页",
			"tab.create": "新建会话",
			"update.available": "有新版本",
			"update.details": "有新版本 v{version}，查看更新",
			"about.open": "关于插件",
			"about.title": "会话标签栏",
			"about.description": "像浏览器一样，每个会话一个标签，高效切换。",
			"about.close": "关闭介绍",
			"about.github": "GitHub 开源",
			"about.authorPlugins": "作者的其他插件",
			"about.pluginGuide": "安装说明",
			"about.pluginActionLabel": "{name} · {action}",
			"about.pluginInstall": "安装",
			"about.pluginInstalled": "已安装",
			"about.pluginInstalling": "安装中…",
			"about.pluginChecking": "检测中…",
			"about.pluginRetry": "重新检测",
			"about.pluginInventoryError": "无法读取已安装插件，请重新检测。",
			"about.pluginInstallError": "安装失败，请重试。",
			"about.pluginNotFound": "npm 官方源暂未找到 dsh-timeline。",
			"about.timelineDescription": "为 DSH 对话添加提问时间轴、收藏夹、提示词库和多格式导出。",
			"about.browserTimelineDescription": "为 ChatGPT、Gemini、DeepSeek 等网页添加对话时间轴、收藏夹和提示词库。",
			"error.create": "未能新建会话，请重试。",
			"error.open": "未能打开会话，请重试。",
			"error.refresh": "未能刷新会话，请重试。",
			"error.close": "未能关闭标签页，请重试。"
		};
		const en = {
			"tabs.label": "Tabs",
			"empty.title": "No open conversations",
			"empty.hint": "Open a conversation or start a new one from the sidebar.",
			"error.moveWorkspace": "Could not move the blank conversation. The original tab is still open.",
			"workspace.ungrouped": "Ungrouped",
			"group.collapse": "Collapse {name}",
			"group.expand": "Expand {name} (tabs: {count})",
			"group.title": "Workspace: {name}",
			"group.empty": "No conversations yet",
			"menu.closeRight": "Close all tabs to the right",
			"menu.closeRightInGroup": "Close tabs to the right in this group",
			"tab.untitled": "New conversation",
			"tab.running": "In progress",
			"tab.waitingAnswer": "Waiting for answer",
			"tab.waitingApproval": "Waiting for approval",
			"tab.planReview": "Plan awaiting review",
			"tab.unread": "Finished, not viewed",
			"tab.failed": "Run failed, not viewed",
			"tab.refresh": "Refresh conversation",
			"tab.refreshing": "Refreshing conversation",
			"toast.refreshDone": "Conversation refreshed",
			"tab.close": "Close tab",
			"tab.create": "New conversation",
			"update.available": "Update available",
			"update.details": "Update available v{version}, view details",
			"about.open": "About this plugin",
			"about.title": "Conversation Tab Bar",
			"about.description": "Add a browser-style tab bar to DSH. Give each conversation its own tab and switch between them quickly.",
			"about.close": "Close about dialog",
			"about.github": "Source on GitHub",
			"about.authorPlugins": "More plugins by this author",
			"about.pluginGuide": "Install guide",
			"about.pluginActionLabel": "{name} · {action}",
			"about.pluginInstall": "Install",
			"about.pluginInstalled": "Installed",
			"about.pluginInstalling": "Installing…",
			"about.pluginChecking": "Checking…",
			"about.pluginRetry": "Check again",
			"about.pluginInventoryError": "Could not load installed plugins. Check again.",
			"about.pluginInstallError": "Installation failed. Try again.",
			"about.pluginNotFound": "The npm registry could not find dsh-timeline.",
			"about.timelineDescription": "Add a question timeline, bookmark folders, a prompt library, and chat exports to DSH.",
			"about.browserTimelineDescription": "Add a chat timeline, bookmarks, and a prompt library to ChatGPT, Gemini, DeepSeek, and other AI chat sites.",
			"error.create": "Could not start the conversation. Try again.",
			"error.open": "Could not open the conversation. Try again.",
			"error.refresh": "Could not refresh the conversation. Try again.",
			"error.close": "Could not close the tab. Try again."
		};
		// src/client/index.ts
		const inject = [
			"slots",
			"locale",
			"sessions",
			"workspaces",
			"uiWorkspace",
			"layout"
		];
		/** Optional handshake with dsh-session-map: open one Session in its own tab. */
		const OPEN_IN_NEW_TAB_EVENT = "dsh-session-map:open-in-new-tab";
		/** Optional handshake with dsh-session-map: reuse the tab page already on screen. */
		const OPEN_IN_CURRENT_TAB_EVENT = "dsh-session-map:open-in-current-tab";
		/** Optional handshake with dsh-session-map: close a Session's page before deletion. */
		const CLOSE_TAB_EVENT = "dsh-session-map:close-tab";
		function apply(ctx) {
			ctx.effect(() => ctx.locale.register(NS, {
				zh,
				en
			}), "dsh-tab-bar: locale");
			const installer = createTimelineInstaller(ctx);
			const navigation = createNavigationTabs(ctx);
			const updates = monitorPluginUpdates(ctx);
			ctx.slots.inject("main", () => {
				const removeEmptyPanel = ctx.slots.register({
					name: "main",
					key: EMPTY_PANEL_ID,
					locale: NS
				}, EmptyPanel);
				const controller = createTabController(ctx, navigation);
				const onOpenInNewTab = (event) => {
					const detail = event.detail;
					const sessionId = detail && typeof detail === "object" ? detail.sessionId : void 0;
					if (typeof sessionId !== "string" || sessionId === "") return;
					event.preventDefault();
					controller.openDetached(sessionId);
				};
				const onOpenInCurrentTab = (event) => {
					const detail = event.detail;
					const sessionId = detail && typeof detail === "object" ? detail.sessionId : void 0;
					if (typeof sessionId !== "string" || sessionId === "") return;
					event.preventDefault();
					controller.openInCurrentTab(sessionId);
				};
				const onCloseTab = (event) => {
					const detail = event.detail;
					const sessionId = detail && typeof detail === "object" ? detail.sessionId : void 0;
					if (typeof sessionId !== "string" || sessionId === "") return;
					controller.closeForSession(sessionId);
				};
				window.addEventListener(OPEN_IN_NEW_TAB_EVENT, onOpenInNewTab);
				window.addEventListener(OPEN_IN_CURRENT_TAB_EVENT, onOpenInCurrentTab);
				window.addEventListener(CLOSE_TAB_EVENT, onCloseTab);
				const status = ctx.inject(["uiSession"], (inner) => {
					const follow = (owner, source) => {
						owner.effect(() => controller.followStatus(source), "dsh-tab-bar: read state");
					};
					if ("sessionStatus" in inner.uiSession) follow(inner, inner.uiSession.sessionStatus);
					else {
						const pending = inner.uiSession.pendingInteractions;
						if (pending) inner.effect(() => controller.followPendingInteractions(pending), "dsh-tab-bar: pending requests");
						inner.inject(["uiSession.sessionStatus"], (scoped) => {
							follow(scoped, scoped.get("uiSession.sessionStatus"));
						});
					}
				});
				const workspaceText = ctx.locale.bind("workspace");
				const menu = createTabMenuBridge({
					pinLabels: () => workspacePinLabels(workspaceText),
					fork: {
						translate: workspaceText,
						allowed: (id) => ctx.get("remoteAccess")?.source("session", id, "session/fork").getSnapshot() === true,
						create: (id) => {
							return ctx.get("uiWorkspace").forkSession(id, (childId) => {
								ctx.get("productAnalytics")?.track("branch_session_click", {
									session_id: childId,
									parent_session_id: id,
									click_position: "sidebar"
								});
							}, { allowMigration: false });
						},
						open: controller.open,
						isArchived: (id) => ctx.workspaces.list.getSnapshot().archivedSessionIds.some((archived) => archived === id)
					}
				});
				const sharedMenu = ctx.inject(["contextMenus"], (inner) => {
					const { contextMenus } = inner;
					inner.effect(() => menu.attach(contextMenus), "dsh-tab-bar: tab menu");
				});
				const removeWorkspaceLabel = ctx.slots.inject("conversation.session.header.actions", () => ctx.slots.register({
					name: "conversation.session.header.actions",
					id: "dsh-tab-bar-workspace",
					order: -20,
					locale: NS,
					inject: () => ({ controller })
				}, WorkspaceLabel));
				const removeTabStrip = ctx.slots.inject("shell.overlay", () => ctx.slots.register({
					name: "shell.overlay",
					id: "dsh-tab-bar",
					locale: NS,
					inject: () => ({
						controller,
						menu,
						installer,
						updates,
						navigation
					})
				}, TabStrip));
				return () => {
					window.removeEventListener(OPEN_IN_NEW_TAB_EVENT, onOpenInNewTab);
					window.removeEventListener(OPEN_IN_CURRENT_TAB_EVENT, onOpenInCurrentTab);
					window.removeEventListener(CLOSE_TAB_EVENT, onCloseTab);
					removeTabStrip();
					removeWorkspaceLabel();
					sharedMenu.dispose();
					status.dispose();
					controller.dispose();
					removeEmptyPanel();
				};
			});
		}
		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	}
});
