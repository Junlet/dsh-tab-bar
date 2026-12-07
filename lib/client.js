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
				const archived = new Set(work.archivedSessionIds);
				if (list.phase === "ready") ids = ids.filter((id) => list.byId[id] && !archived.has(id));
				const openIds = new Set(ids);
				recent = recent.filter((id) => openIds.has(id));
				for (const [id, owner] of pendingOwners) if (owners.has(id) || !openIds.has(id) || workspaceReady && !choices.some((item) => item.id === owner)) pendingOwners.delete(id);
				const current = currentSession(list, hostActive);
				hostActive = current;
				const panel = activePanel();
				if (empty && current && panel === null && !restoreSelection) empty = false;
				const selected = !empty && current && list.byId[current] && !archived.has(current) ? current : null;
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
						ids.push(selected);
						openIds.add(selected);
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
				if (forkedFrom && forkedFrom !== id) {
					const others = ids.filter((other) => other !== id);
					const sourceIndex = others.indexOf(forkedFrom);
					if (sourceIndex >= 0) {
						others.splice(sourceIndex + 1, 0, id);
						ids = others;
						const workspace = ownerOf(forkedFrom, sessions.list.getSnapshot());
						if (workspace) pendingOwners.set(id, workspace);
					}
				}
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
		// \0dsh-css:src/client/empty.module.css?748e7b2abf.mjs
		const css$5 = ".Yv-TeG_panel{flex-direction:column;min-width:0;height:100%;min-height:0;display:flex}.Yv-TeG_content{text-align:center;flex-direction:column;flex:1;justify-content:center;align-items:center;padding:24px;display:flex}.Yv-TeG_title{color:var(--dsw-alias-label-primary,inherit);margin:0;font-size:18px;font-weight:600}.Yv-TeG_hint{color:var(--dsw-alias-label-secondary,GrayText);margin:6px 0 0;font-size:14px;line-height:1.5}";
		const tagId$5 = "dsh-tab-bar/empty.module.css";
		if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId$5) + "]") === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "dsh-tab-bar";
			tag.dataset.pluginCss = tagId$5;
			tag.textContent = css$5;
			document.head.appendChild(tag);
		}
		var empty_module_css_748e7b2abf_default = {
			"content": "Yv-TeG_content",
			"hint": "Yv-TeG_hint",
			"panel": "Yv-TeG_panel",
			"title": "Yv-TeG_title"
		};
		// src/client/EmptyPanel.tsx
		function EmptyPanel({ t }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				"data-dsh-tab-bar-empty": "",
				className: empty_module_css_748e7b2abf_default.panel,
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: empty_module_css_748e7b2abf_default.content,
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
						className: empty_module_css_748e7b2abf_default.title,
						children: t("empty.title")
					}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: empty_module_css_748e7b2abf_default.hint,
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
				isOpen: () => host?.active?.getSnapshot() != null,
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
		// docs/tab-mark-blue-white.png
		var tab_mark_blue_white_default = "data:image/png;base64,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";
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
		// \0dsh-css:src/client/about.module.css?dd000825f4.mjs
		const css$4 = ".LUr9-G_dialog{--about-bg:var(--dsw-alias-bg-base,Canvas);--about-text:var(--dsw-alias-label-primary,CanvasText);--about-muted:var(--dsw-alias-label-secondary,CanvasText);--about-edge:var(--dsw-alias-border-l3,ButtonBorder);--about-soft:color-mix(in srgb, var(--about-text) 4%, var(--about-bg));--about-hover:var(--dsw-alias-interactive-bg-hover,color-mix(in srgb, currentColor 8%, transparent));--about-focus:var(--dsw-focus-ring-color,Highlight);--about-gutter:clamp(16px, 4vw, 24px);--about-inset:12px;box-sizing:border-box;border:1px solid var(--about-edge);background:var(--about-bg);max-block-size:calc(100% - 24px);inline-size:480px;max-inline-size:calc(100% - 24px);box-shadow:var(--dsw-shadow-lv3,0 20px 64px #00000038);color:var(--about-text);font:inherit;border-radius:18px;margin:auto;padding:0;overflow:hidden}.LUr9-G_dialog[open]{grid-template-rows:auto minmax(0,1fr);display:grid}.LUr9-G_dialog::backdrop{background:#0d132470}.LUr9-G_header{padding:18px var(--about-gutter) 10px;align-items:center;gap:10px;display:flex}.LUr9-G_mark{flex:none}.LUr9-G_titles{flex-direction:column;flex:1;gap:2px;min-inline-size:0;display:flex}.LUr9-G_packageName{color:color-mix(in srgb, var(--about-muted) 50%, var(--dsw-alias-label-tertiary,GrayText));white-space:nowrap;font-size:12px;font-weight:400;line-height:1.25}.LUr9-G_header h2{overflow-wrap:anywhere;margin:0;font-size:20px;font-weight:650;line-height:1.25}.LUr9-G_close{block-size:36px;inline-size:36px;color:var(--about-muted);cursor:pointer;background:0 0;border:0;border-radius:8px;flex:none;place-items:center;margin-inline-end:-5px;padding:0;display:grid}.LUr9-G_dialog svg{fill:none;stroke:currentColor;stroke-width:1.5px;stroke-linecap:round;stroke-linejoin:round;display:block}.LUr9-G_close svg{inline-size:16px}.LUr9-G_scrollArea{overscroll-behavior:contain;overflow:auto}.LUr9-G_content{padding:0 var(--about-gutter) 18px}.LUr9-G_intro,.LUr9-G_pluginRow p{overflow-wrap:anywhere;word-break:keep-all}.LUr9-G_intro{max-inline-size:25em;color:var(--about-muted);text-wrap:balance;margin:0 0 15px;font-size:14px;line-height:1.55}.LUr9-G_recommend h3,.LUr9-G_pluginRow strong{margin:0;font-size:14px;font-weight:600;line-height:1.4}.LUr9-G_pluginRow p{color:var(--about-muted);text-wrap:pretty;margin:4px 0 0;font-size:13px;line-height:1.55}.LUr9-G_repository,.LUr9-G_pluginAction,.LUr9-G_starAction{color:var(--about-text);font-size:13px;font-weight:500;line-height:1.4;text-decoration:none}.LUr9-G_repository{box-sizing:border-box;min-block-size:40px;padding:6px var(--about-inset);background:var(--about-hover);border-radius:8px;grid-template-columns:20px minmax(0,1fr) auto;align-items:center;gap:10px;margin-block:5px 9px;display:grid;position:relative}.LUr9-G_repoIcon{inline-size:18px;color:var(--about-muted);justify-self:center}.LUr9-G_repositoryTitle{font-weight:600}.LUr9-G_starAction:after{content:\"\";position:absolute;inset:0}.LUr9-G_arrow{inline-size:13px;color:var(--about-muted);flex:none}.LUr9-G_recommend{border-block-start:1px solid var(--about-edge);padding-block-start:12px;container-type:inline-size}.LUr9-G_pluginList{padding-inline:var(--about-inset);border:1px solid var(--about-edge);border-radius:12px;margin:9px 0 0;list-style:none}.LUr9-G_pluginRow{overflow-wrap:anywhere;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:8px 10px;padding-block:12px;display:grid}.LUr9-G_pluginRow+.LUr9-G_pluginRow{border-block-start:1px solid var(--about-edge)}.LUr9-G_pluginActions{flex-wrap:wrap;gap:6px;display:flex}.LUr9-G_pluginAction,.LUr9-G_starAction{border:1px solid var(--about-edge);corner-shape:round;background:var(--dsw-static-neutral-bluish-1000,#0f1115);color:#fff;white-space:nowrap;cursor:pointer;border-radius:999px;justify-content:center;align-items:center;gap:3px;min-block-size:32px;padding-inline:9px;font-family:inherit;display:inline-flex}.LUr9-G_pluginAction .LUr9-G_arrow{color:currentColor}.LUr9-G_pluginAction:disabled{background:var(--about-soft);color:var(--about-muted);cursor:default;border-color:#0000}.LUr9-G_pluginRow .LUr9-G_installError{color:var(--dsw-alias-state-warn-label,var(--about-text));grid-column:1/-1}.LUr9-G_installError a{color:inherit}.LUr9-G_close:focus-visible,.LUr9-G_starAction:focus-visible,.LUr9-G_pluginAction:focus-visible{outline:2px solid var(--about-focus);outline-offset:2px}@media (hover:hover){.LUr9-G_close:hover{background:var(--about-hover)}.LUr9-G_pluginAction:not(:disabled):hover{background:var(--dsw-static-neutral-bluish-850,#2c2c2e)}}@container (width<=370px){.LUr9-G_pluginRow{grid-template-columns:minmax(0,1fr)}}@media (prefers-reduced-motion:no-preference){.LUr9-G_dialog[open]{animation:.15s ease-out LUr9-G_about-in}@keyframes LUr9-G_about-in{0%{opacity:0;transform:translateY(5px)}}}";
		const tagId$4 = "dsh-tab-bar/about.module.css";
		if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId$4) + "]") === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "dsh-tab-bar";
			tag.dataset.pluginCss = tagId$4;
			tag.textContent = css$4;
			document.head.appendChild(tag);
		}
		var about_module_css_dd000825f4_default = {
			"about-in": "LUr9-G_about-in",
			"arrow": "LUr9-G_arrow",
			"close": "LUr9-G_close",
			"content": "LUr9-G_content",
			"dialog": "LUr9-G_dialog",
			"header": "LUr9-G_header",
			"installError": "LUr9-G_installError",
			"intro": "LUr9-G_intro",
			"mark": "LUr9-G_mark",
			"packageName": "LUr9-G_packageName",
			"pluginAction": "LUr9-G_pluginAction",
			"pluginActions": "LUr9-G_pluginActions",
			"pluginList": "LUr9-G_pluginList",
			"pluginRow": "LUr9-G_pluginRow",
			"recommend": "LUr9-G_recommend",
			"repoIcon": "LUr9-G_repoIcon",
			"repository": "LUr9-G_repository",
			"repositoryTitle": "LUr9-G_repositoryTitle",
			"scrollArea": "LUr9-G_scrollArea",
			"starAction": "LUr9-G_starAction",
			"titles": "LUr9-G_titles"
		};
		// \0dsh-css:src/client/tabs.module.css?3fe13972dc.mjs
		const css$3 = ".LfU8Na_mount{pointer-events:auto;flex:none;width:100%;min-width:0;container-type:inline-size}.LfU8Na_strip{--tabs-page:var(--dsw-alias-bg-base,Canvas);--tabs-text:var(--dsw-alias-label-primary,CanvasText);--tabs-frame:light-dark(#f9fafb,color-mix(in srgb, var(--dsw-specific-sidebar-fill,Canvas), var(--dsw-alias-label-primary,CanvasText) 6%));--tabs-ink:var(--dsw-alias-label-secondary,CanvasText);--tabs-muted:var(--dsw-alias-label-tertiary,GrayText);--tabs-edge:var(--dsw-alias-border-l3,ButtonBorder);--tabs-divider:color-mix(in srgb, var(--tabs-text) 24%, transparent);--tabs-hover:var(--dsw-alias-interactive-bg-hover,color-mix(in srgb, currentColor 8%, transparent));--tabs-pressed:var(--dsw-alias-interactive-bg-active,var(--tabs-hover));--tabs-face-hover:color-mix(in srgb, var(--tabs-text) 11%, transparent);--tabs-face-pressed:color-mix(in srgb, var(--tabs-text) 15%, transparent);--tabs-focus:var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary,Highlight));--tabs-group-wing:12px;--tabs-leading-clearance:max(0px, var(--dsh-frame-leading-clearance,0px));--tabs-strip-height:42px;--tabs-rail-width:2px;--tabs-gap:1px;isolation:isolate;box-sizing:border-box;min-width:0;height:var(--tabs-strip-height);padding-inline:var(--tabs-leading-clearance) 8px;background:var(--tabs-frame);color:var(--tabs-ink);font:inherit;align-items:flex-end;display:flex;position:relative}.LfU8Na_strip:before{content:\"\";z-index:-1;inset-inline:0;background:var(--tabs-edge);pointer-events:none;height:1px;position:absolute;bottom:0}.LfU8Na_strip:has(>.LfU8Na_list:not([data-overflow-start])>.LfU8Na_groupControls:first-child):after{content:\"\";width:var(--tabs-leading-clearance);height:var(--tabs-rail-width);background:var(--group-rail);pointer-events:none;position:absolute;inset-block-end:0;inset-inline-start:0}.LfU8Na_list{--tabs-list-start:10px;box-sizing:border-box;min-width:0;height:100%;padding-inline:var(--tabs-list-start) var(--tabs-group-wing);overscroll-behavior-x:contain;scrollbar-width:none;-webkit-app-region:no-drag;flex:0 auto;align-items:flex-end;display:flex;overflow:auto hidden}.LfU8Na_list:has(>:last-child:not([data-active])){padding-inline-end:6px}.LfU8Na_list::-webkit-scrollbar,.LfU8Na_list:empty{display:none}.LfU8Na_list[data-overflow-start]{--tabs-fade-left:transparent}.LfU8Na_list[data-overflow-end]{--tabs-fade-right:transparent}.LfU8Na_list:is([data-overflow-start],[data-overflow-end]){mask-image:linear-gradient(to right, var(--tabs-fade-left,black), black 10px, black calc(100% - 10px), var(--tabs-fade-right,black))}.LfU8Na_groupControls,.LfU8Na_item{height:36px}.LfU8Na_groupControls,.LfU8Na_strip .LfU8Na_tab{font-size:var(--dsh-content-font-size-secondary,13px);line-height:1.4}.LfU8Na_item{isolation:isolate;--tabs-ideal-width:176px;flex:0 1 var(--tabs-close-width,var(--tabs-ideal-width));box-sizing:border-box;width:var(--tabs-close-width,var(--tabs-ideal-width));user-select:none;min-width:88px;display:flex;position:relative;container:LfU8Na_dsh-session-tab/inline-size}.LfU8Na_item+.LfU8Na_item{margin-inline-start:var(--tabs-gap)}.LfU8Na_item[data-active]{z-index:1;color:var(--tabs-text)}.LfU8Na_item[data-settling]{z-index:2}.LfU8Na_item[data-dragging]{z-index:3;will-change:transform;pointer-events:none}.LfU8Na_list[data-reordering],.LfU8Na_list[data-reordering] button{cursor:grabbing}[data-dsh-tab-workspace-drop]{outline:2px solid var(--dsw-alias-state-business-primary,Highlight);outline-offset:-2px;border-radius:8px}.LfU8Na_item[data-dragging]:not([data-active]) .LfU8Na_tab{background:var(--tabs-page);color:var(--tabs-text);box-shadow:inset 0 0 0 1px var(--tabs-edge);border-radius:8px 8px 0 0}.LfU8Na_item[data-dragging]:before,.LfU8Na_item[data-dragging]+.LfU8Na_item:before{visibility:hidden}@media (prefers-reduced-motion:no-preference){.LfU8Na_list[data-reordering]>:not([data-dragging]){transition:transform .14s cubic-bezier(.2,.7,.2,1)}}.LfU8Na_strip,.LfU8Na_groupControls,.LfU8Na_item{--group-rail:var(--workspace-line,var(--tabs-muted))}.LfU8Na_surface{--tab-wing:8px;--tab-foot-height:10px;--tab-outline:var(--tabs-edge);--tab-outline-width:1px;inset:0 calc(0px - var(--tab-wing));z-index:-1;pointer-events:none;position:absolute}.LfU8Na_item[data-tab-workspace]:not([data-tab-workspace=\"\"]) .LfU8Na_surface{--tab-wing:var(--tabs-group-wing);--tab-foot-height:12px;--tab-outline:var(--group-rail);--tab-outline-width:var(--tabs-rail-width)}.LfU8Na_surface svg{z-index:1;position:absolute;bottom:0;left:0}.LfU8Na_surface svg:last-child{left:auto;right:0;transform:scaleX(-1)}.LfU8Na_surfaceCenter{inset:0 var(--tab-wing);background:var(--tabs-page);border-radius:9px 9px 0 0;position:absolute}.LfU8Na_surfaceCenter:before{content:\"\";inset:0 0 var(--tab-foot-height);border:var(--tab-outline-width) solid var(--tab-outline);border-radius:inherit;border-bottom:0;position:absolute}.LfU8Na_item:not([data-active])+.LfU8Na_item:not([data-active]):before{content:\"\";inset-inline-start:calc(0px - var(--tabs-gap) / 2 - .5px);background:var(--tabs-divider);pointer-events:none;width:1px;height:14px;position:absolute;top:calc(50% - 7px)}.LfU8Na_strip button{appearance:none;color:inherit;font:inherit;cursor:pointer;-webkit-app-region:no-drag;background:0 0;border:0}.LfU8Na_strip button:focus-visible{outline:2px solid var(--tabs-focus);outline-offset:-2px}.LfU8Na_groupControls{--group-gap:7px;box-sizing:border-box;margin-inline:calc(var(--tabs-group-wing) + 12px) var(--group-gap);color:var(--workspace-ink,var(--tabs-page));user-select:none;flex:none;align-items:center;font-weight:500;display:inline-flex;position:relative}.LfU8Na_groupControls:first-child{margin-inline-start:0}.LfU8Na_strip .LfU8Na_groupHeader{--group-face-inset:2px;--group-highlight-shadow:inset 0 0 0 100px color-mix(in srgb, var(--workspace-ink,currentColor) 14%, transparent);isolation:isolate;box-sizing:border-box;min-block-size:28px;max-inline-size:96px;padding:var(--group-face-inset) 7px;border-radius:6px;grid-auto-flow:column;align-content:center;align-items:center;gap:4px;display:grid;position:relative}.LfU8Na_groupHeader:before{content:\"\";z-index:-1;inset:var(--group-face-inset) 0;background:var(--workspace-color,var(--tabs-muted));pointer-events:none;border-radius:6px;position:absolute}.LfU8Na_groupHeader[aria-controls]:before{box-shadow:var(--group-highlight-shadow)}.LfU8Na_groupName{min-width:0;text-overflow:ellipsis;white-space:nowrap;max-inline-size:8em;overflow:hidden}.LfU8Na_groupCount{box-sizing:border-box;corner-shape:round;background:color-mix(in srgb, var(--workspace-color,var(--tabs-muted)) 18%, var(--tabs-page));min-block-size:16px;min-inline-size:16px;color:var(--tabs-text);font-variant-numeric:tabular-nums;border-radius:999px;place-items:center;padding-inline:4px;font-size:.85em;font-weight:600;line-height:1;display:inline-grid}.LfU8Na_groupControls:after,.LfU8Na_item[data-tab-workspace]:not([data-tab-workspace=\"\"],[data-active]) .LfU8Na_tab:after{content:\"\";height:var(--tabs-rail-width);background:var(--group-rail);pointer-events:none;position:absolute}.LfU8Na_groupControls:after{border-radius:var(--tabs-rail-width);inset-block-end:0;inset-inline:-4px 2px}.LfU8Na_groupControls:first-child:after{border-start-start-radius:0;border-end-start-radius:0;inset-inline-start:calc(0px - var(--tabs-list-start))}.LfU8Na_groupControls:has(+.LfU8Na_item[data-tab-workspace]:not([data-tab-workspace=\"\"])):after{border-start-end-radius:0;border-end-end-radius:0;inset-inline-end:calc(0px - var(--group-gap))}.LfU8Na_item[data-tab-workspace]:not([data-tab-workspace=\"\"],[data-active]) .LfU8Na_tab:after{inset-block-end:0;inset-inline:0}.LfU8Na_item[data-tab-workspace]:not([data-tab-workspace=\"\"])+.LfU8Na_item[data-tab-workspace]:not([data-tab-workspace=\"\"],[data-active]) .LfU8Na_tab:after{inset-inline-start:calc(0px - var(--tabs-gap))}.LfU8Na_item:not(:has(+.LfU8Na_item[data-tab-workspace]:not([data-tab-workspace=\"\"]))) .LfU8Na_tab:after{border-start-end-radius:var(--tabs-rail-width);border-end-end-radius:var(--tabs-rail-width)}.LfU8Na_item:not([data-active]):has(+.LfU8Na_groupControls) .LfU8Na_tab:after{inset-inline-end:calc(0px - var(--tabs-group-wing))}.LfU8Na_groupControls:has(+.LfU8Na_groupControls):after{inset-inline-end:calc(0px - var(--group-gap) - var(--tabs-group-wing))}.LfU8Na_groupControls:has(+.LfU8Na_item:is([data-tab-workspace=\"\"],[data-tab-panel])),.LfU8Na_item[data-tab-workspace]:not([data-tab-workspace=\"\"]):has(+.LfU8Na_item:is([data-tab-workspace=\"\"],[data-tab-panel])){margin-inline-end:var(--tabs-group-wing)}.LfU8Na_strip .LfU8Na_tab{min-width:0;height:100%;padding-block:0;padding-inline:var(--tab-leading-inset,12px) 31px;text-align:start;border-radius:8px;flex:auto;align-items:center;column-gap:6px;font-weight:400;display:flex}.LfU8Na_item[data-active] .LfU8Na_tab{font-weight:500}.LfU8Na_tabCaption{align-items:center;gap:3px;min-width:0;display:flex}.LfU8Na_title{text-overflow:ellipsis;white-space:nowrap;min-width:0;overflow:hidden}.LfU8Na_strip :is(.LfU8Na_close,.LfU8Na_refresh){position:absolute;top:50%;transform:translateY(-50%)}.LfU8Na_unread{pointer-events:none;animation:LfU8Na_unread-in .2s var(--ds-ease-out,ease-out);flex:none}.LfU8Na_waitingDot{pointer-events:none;margin-inline:2px}@keyframes LfU8Na_unread-in{0%{opacity:0;transform:scale(.4)}}.LfU8Na_conversationIcon,.LfU8Na_status,.LfU8Na_navigationIcon{pointer-events:none;flex:none;width:14px;height:14px}.LfU8Na_navigationIcon{place-items:center;display:inline-grid}.LfU8Na_navigationIconSeat{display:contents}.LfU8Na_navigationIcon svg{width:14px;height:14px;display:block}.LfU8Na_navigationIcon:has(.LfU8Na_navigationIconSeat>svg)>svg{display:none}.LfU8Na_conversationIcon{fill:none;stroke:currentColor;stroke-width:1.5px;stroke-linejoin:round}.LfU8Na_status{color:var(--dsw-static-deepseek-450,#4d6bfe);overflow:visible}.LfU8Na_status circle{fill:none;stroke:currentColor;stroke-width:2px}.LfU8Na_statusTrack{opacity:.16}.LfU8Na_statusArc{stroke-linecap:round;stroke-dasharray:6 100;transform-box:fill-box;transform-origin:50%;animation:1.6s linear infinite LfU8Na_status-spin,1.2s ease-in-out infinite LfU8Na_status-sweep}@keyframes LfU8Na_status-spin{to{transform:rotate(360deg)}}@keyframes LfU8Na_status-sweep{0%{stroke-dasharray:6 100;stroke-dashoffset:0}50%{stroke-dasharray:56 100;stroke-dashoffset:-16px}to{stroke-dasharray:6 100;stroke-dashoffset:-94px}}.LfU8Na_strip .LfU8Na_close,.LfU8Na_strip .LfU8Na_refresh,.LfU8Na_strip .LfU8Na_add,.LfU8Na_strip .LfU8Na_about{corner-shape:round;color:var(--tabs-muted);border-radius:50%;flex:none;place-items:center;padding:0;display:inline-grid}.LfU8Na_strip .LfU8Na_close{width:24px;height:24px;inset-inline-end:5px}.LfU8Na_strip .LfU8Na_refresh{width:24px;height:24px;opacity:var(--tab-refresh-opacity,0);pointer-events:var(--tab-refresh-hit,none);inset-inline-start:calc(var(--tab-leading-inset,12px) - 5px)}.LfU8Na_item:has(>.LfU8Na_refresh) .LfU8Na_conversationIcon{opacity:calc(1 - var(--tab-refresh-opacity,0))}.LfU8Na_list:not([data-reordering]) .LfU8Na_item:has(>.LfU8Na_refresh:is(:focus-visible,[data-refreshing])){--tab-refresh-opacity:1;--tab-refresh-hit:auto}.LfU8Na_strip .LfU8Na_refresh[data-refreshing]{cursor:progress}.LfU8Na_refresh[data-refreshing] svg{animation:.9s linear infinite LfU8Na_status-spin}.LfU8Na_strip .LfU8Na_add,.LfU8Na_strip .LfU8Na_about{width:28px;height:28px;color:var(--tabs-ink);border-radius:12px;align-self:flex-end;margin-block-end:4px}.LfU8Na_strip .LfU8Na_about{position:relative;inset-inline-end:4px}.LfU8Na_rightActions{flex:none;align-items:flex-end;gap:6px;margin-inline-start:auto;display:flex}.LfU8Na_rightActions:has(>.LfU8Na_update){padding-inline-start:10px}.LfU8Na_strip .LfU8Na_update{box-sizing:border-box;corner-shape:round;color:light-dark(#2349ae,#bad0ff);height:28px;font:inherit;white-space:nowrap;-webkit-app-region:no-drag;background:light-dark(#eef3ff,#222f4e);border:1px solid light-dark(#c5d4f4,#3d507c);border-radius:999px;flex:none;justify-content:center;align-items:center;gap:4px;margin-block-end:4px;padding-inline:8px 10px;font-size:12px;font-weight:600;line-height:1.15;text-decoration:none;display:inline-flex}.LfU8Na_strip .LfU8Na_update:focus-visible{outline:2px solid var(--tabs-focus);outline-offset:1px}.LfU8Na_strip .LfU8Na_update:active{background:light-dark(#d9e6ff,#344873);border-color:light-dark(#a1b8ea,#637fb8)}.LfU8Na_update svg{fill:none;stroke:currentColor;stroke-width:1.5px;stroke-linecap:round;stroke-linejoin:round;flex:none;width:14px;height:14px;display:block}.LfU8Na_list:empty+.LfU8Na_add{margin-inline-start:12px}.LfU8Na_close svg,.LfU8Na_refresh svg,.LfU8Na_add svg,.LfU8Na_about svg{fill:none;stroke:currentColor;stroke-width:1.5px;stroke-linecap:round;width:14px;height:14px;display:block}.LfU8Na_add svg,.LfU8Na_about svg{width:16px;height:16px}.LfU8Na_error{z-index:1100;box-sizing:border-box;border:1px solid var(--dsw-alias-border-l3,ButtonBorder);background:var(--dsw-alias-bg-layer-2,Canvas);max-width:min(480px,100vw - 16px);box-shadow:var(--dsw-shadow-lv3,0 8px 24px #0000001a);color:var(--dsw-alias-label-primary,CanvasText);pointer-events:none;font-size:var(--dsh-content-font-size-secondary,13px);border-radius:8px;padding:6px 10px;line-height:1.4;position:fixed}.LfU8Na_hint{z-index:1100;background:var(--dsw-alias-tooltip-bg,InfoBackground);width:max-content;max-width:min(50vw,360px);color:var(--dsw-static-neutral-bluish-00,InfoText);overflow-wrap:break-word;pointer-events:none;animation:LfU8Na_hint-in .15s var(--ds-ease-in-out,ease-in-out);border-radius:8px;padding:3px 7px;font-size:13px;line-height:20px;position:fixed}@keyframes LfU8Na_hint-in{0%{opacity:0}}.LfU8Na_menuAnchor{position:fixed;top:0;left:0}@media (hover:hover) and (pointer:fine){.LfU8Na_groupControls,.LfU8Na_strip .LfU8Na_tab{padding-block-end:4px}.LfU8Na_strip :is(.LfU8Na_close,.LfU8Na_refresh){top:calc(50% - 2px)}.LfU8Na_strip :is(.LfU8Na_add,.LfU8Na_about,.LfU8Na_update){margin-block-end:6px}.LfU8Na_item:not([data-active])+.LfU8Na_item:not([data-active]):before{top:calc(50% - 9px)}.LfU8Na_item:not([data-active]):after{content:\"\";z-index:-1;background:var(--tabs-face-hover);opacity:0;pointer-events:none;border-radius:15px;position:absolute;inset:2px 4px 6px}.LfU8Na_list:not([data-reordering]) .LfU8Na_item:not([data-active],[data-settling]):hover:after{opacity:1}.LfU8Na_item:has(>.LfU8Na_tab:active):after{background:var(--tabs-face-pressed)}.LfU8Na_item:hover:before,.LfU8Na_item:hover+.LfU8Na_item:before{opacity:0}.LfU8Na_list:not([data-reordering]) .LfU8Na_item:hover:has(>.LfU8Na_refresh){--tab-refresh-opacity:1;--tab-refresh-hit:auto}.LfU8Na_strip :is(.LfU8Na_close,.LfU8Na_refresh):before{content:\"\";z-index:-1;corner-shape:round;pointer-events:none;border-radius:50%;position:absolute;inset:2px}.LfU8Na_list:not([data-reordering]) :is(.LfU8Na_close,.LfU8Na_refresh):hover:before{background:var(--tabs-pressed)}.LfU8Na_list:not([data-reordering]) :is(.LfU8Na_close,.LfU8Na_refresh):active:before{background:var(--dsw-alias-interactive-bg-hover-accent,var(--tabs-pressed))}.LfU8Na_strip .LfU8Na_add:hover{background:var(--tabs-hover)}.LfU8Na_strip .LfU8Na_groupHeader:hover:before{box-shadow:var(--group-highlight-shadow)}.LfU8Na_strip :is(.LfU8Na_add,.LfU8Na_about):active{background:var(--tabs-pressed)}.LfU8Na_strip :is(.LfU8Na_close,.LfU8Na_refresh,.LfU8Na_add,.LfU8Na_about):hover{color:var(--tabs-text)}.LfU8Na_strip .LfU8Na_about:hover:not(:active){background:var(--tabs-hover)}.LfU8Na_strip .LfU8Na_update:hover:not(:active){background:light-dark(#e4ecff,#2a3b60);border-color:light-dark(#afc3ef,#576fa4)}@media (prefers-reduced-motion:no-preference){.LfU8Na_item:before,.LfU8Na_item:after{transition:opacity var(--ds-transition-duration-fast,.1s) ease-out}}}@media (hover:none),(pointer:coarse){.LfU8Na_strip{--tabs-strip-height:48px}.LfU8Na_strip .LfU8Na_groupHeader{--group-face-inset:6px;min-block-size:40px}.LfU8Na_groupControls,.LfU8Na_item{height:44px}.LfU8Na_strip .LfU8Na_close{width:32px;height:32px;inset-inline-end:0}.LfU8Na_strip :is(.LfU8Na_add,.LfU8Na_about){width:36px;height:36px}.LfU8Na_strip .LfU8Na_update{height:36px}.LfU8Na_strip .LfU8Na_tab{padding-inline-end:34px}}@media (prefers-reduced-motion:reduce){.LfU8Na_statusArc{stroke-dasharray:70 100;animation:none}.LfU8Na_refresh[data-refreshing] svg,.LfU8Na_unread,.LfU8Na_hint{animation:none}}@container LfU8Na_dsh-session-tab (width<=108px){.LfU8Na_strip :is(.LfU8Na_tab,.LfU8Na_refresh){--tab-leading-inset:7px}.LfU8Na_strip .LfU8Na_tab{column-gap:4px}.LfU8Na_tabCaption{gap:2px}}@container (width<=520px){.LfU8Na_item{--tabs-ideal-width:150px;min-width:84px}.LfU8Na_groupName{max-inline-size:6em}}@container (width<=360px){.LfU8Na_groupName{max-inline-size:4em}.LfU8Na_strip .LfU8Na_update{white-space:normal;max-inline-size:58px;padding-inline:4px;font-size:11px}.LfU8Na_update svg{display:none}.LfU8Na_updateText{text-align:center}}@media (forced-colors:active){.LfU8Na_strip{--tabs-frame:Canvas;--tabs-page:Canvas;--tabs-edge:ButtonText;--tabs-divider:ButtonBorder;--tabs-focus:Highlight}.LfU8Na_surface,.LfU8Na_strip:after,.LfU8Na_groupControls:after,.LfU8Na_tab:after{forced-color-adjust:none}.LfU8Na_strip,.LfU8Na_groupControls,.LfU8Na_item{--group-rail:ButtonText}.LfU8Na_groupHeader:before{border:1px solid buttontext}.LfU8Na_groupHeader[aria-controls]:before{border-color:highlight}.LfU8Na_status{color:highlight}}";
		const tagId$3 = "dsh-tab-bar/tabs.module.css";
		if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId$3) + "]") === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "dsh-tab-bar";
			tag.dataset.pluginCss = tagId$3;
			tag.textContent = css$3;
			document.head.appendChild(tag);
		}
		var tabs_module_css_3fe13972dc_default = {
			"about": "LfU8Na_about",
			"add": "LfU8Na_add",
			"close": "LfU8Na_close",
			"conversationIcon": "LfU8Na_conversationIcon",
			"dsh-session-tab": "LfU8Na_dsh-session-tab",
			"error": "LfU8Na_error",
			"groupControls": "LfU8Na_groupControls",
			"groupCount": "LfU8Na_groupCount",
			"groupHeader": "LfU8Na_groupHeader",
			"groupName": "LfU8Na_groupName",
			"hint": "LfU8Na_hint",
			"hint-in": "LfU8Na_hint-in",
			"item": "LfU8Na_item",
			"list": "LfU8Na_list",
			"menuAnchor": "LfU8Na_menuAnchor",
			"mount": "LfU8Na_mount",
			"navigationIcon": "LfU8Na_navigationIcon",
			"navigationIconSeat": "LfU8Na_navigationIconSeat",
			"refresh": "LfU8Na_refresh",
			"rightActions": "LfU8Na_rightActions",
			"status": "LfU8Na_status",
			"status-spin": "LfU8Na_status-spin",
			"status-sweep": "LfU8Na_status-sweep",
			"statusArc": "LfU8Na_statusArc",
			"statusTrack": "LfU8Na_statusTrack",
			"strip": "LfU8Na_strip",
			"surface": "LfU8Na_surface",
			"surfaceCenter": "LfU8Na_surfaceCenter",
			"tab": "LfU8Na_tab",
			"tabCaption": "LfU8Na_tabCaption",
			"title": "LfU8Na_title",
			"unread": "LfU8Na_unread",
			"unread-in": "LfU8Na_unread-in",
			"update": "LfU8Na_update",
			"updateText": "LfU8Na_updateText",
			"waitingDot": "LfU8Na_waitingDot"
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
				className: about_module_css_dd000825f4_default.arrow,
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
				className: about_module_css_dd000825f4_default.pluginRow,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", { children: TIMELINE_PACKAGE }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", { children: t("about.timelineDescription") })] }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: about_module_css_dd000825f4_default.pluginActions,
						"aria-live": "polite",
						children: inventory === "unavailable" ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("a", {
							className: about_module_css_dd000825f4_default.pluginAction,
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
							className: about_module_css_dd000825f4_default.pluginAction,
							"aria-label": actionLabel,
							disabled: inventory === "loading" || pending || inventory === "ready" && installed,
							onClick: () => {
								inventory === "failed" ? installer.refresh() : installer.install();
							},
							children: label
						})
					}),
					inventory === "failed" && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: about_module_css_dd000825f4_default.installError,
						role: "alert",
						children: t("about.pluginInventoryError")
					}),
					error && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("p", {
						className: about_module_css_dd000825f4_default.installError,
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
				className: about_module_css_dd000825f4_default.content,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: about_module_css_dd000825f4_default.intro,
						id: descriptionId,
						children: t("about.description")
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: about_module_css_dd000825f4_default.repository,
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
								className: about_module_css_dd000825f4_default.repoIcon,
								viewBox: "0 0 16 16",
								"aria-hidden": "true",
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
									fill: "currentColor",
									stroke: "none",
									d: "M6.766 11.328c-2.063-.25-3.516-1.734-3.516-3.656 0-.781.281-1.625.75-2.188-.203-.515-.172-1.609.063-2.062.625-.078 1.468.25 1.968.703.594-.187 1.219-.281 1.985-.281.765 0 1.39.094 1.953.265.484-.437 1.344-.765 1.969-.687.218.422.25 1.515.046 2.047.5.593.766 1.39.766 2.203 0 1.922-1.453 3.375-3.547 3.64.531.344.89 1.094.89 1.954v1.625c0 .468.391.734.86.547C13.781 14.359 16 11.53 16 8.03 16 3.61 12.406 0 7.984 0 3.563 0 0 3.61 0 8.031a7.88 7.88 0 0 0 5.172 7.422c.422.156.828-.125.828-.547v-1.25c-.219.094-.5.156-.75.156-1.031 0-1.64-.562-2.078-1.609-.172-.422-.36-.672-.719-.719-.187-.015-.25-.093-.25-.187 0-.188.313-.328.625-.328.453 0 .844.281 1.25.86.313.452.64.655 1.031.655s.641-.14 1-.5c.266-.265.47-.5.657-.656"
								})
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: about_module_css_dd000825f4_default.repositoryTitle,
								children: t("about.github")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("a", {
								className: about_module_css_dd000825f4_default.starAction,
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
						className: about_module_css_dd000825f4_default.recommend,
						"aria-labelledby": pluginsHeading,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", {
							id: pluginsHeading,
							children: t("about.authorPlugins")
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("ul", {
							className: about_module_css_dd000825f4_default.pluginList,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(TimelineRecommendation, {
								t,
								installer
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", {
								className: about_module_css_dd000825f4_default.pluginRow,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", { children: "timeline" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", { children: t("about.browserTimelineDescription") })] }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
									className: about_module_css_dd000825f4_default.pluginActions,
									children: browserStores.map(({ label, href }) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("a", {
										className: about_module_css_dd000825f4_default.pluginAction,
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
				className: tabs_module_css_3fe13972dc_default.about,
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
				className: about_module_css_dd000825f4_default.dialog,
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
					className: about_module_css_dd000825f4_default.header,
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("img", {
							className: about_module_css_dd000825f4_default.mark,
							src: tab_mark_blue_white_default,
							alt: "",
							width: 40,
							height: 40
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: about_module_css_dd000825f4_default.titles,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
								id: title,
								children: t("about.title")
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: about_module_css_dd000825f4_default.packageName,
								children: "dsh-tab-bar"
							})]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							className: about_module_css_dd000825f4_default.close,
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
					className: about_module_css_dd000825f4_default.scrollArea,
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
				className: tabs_module_css_3fe13972dc_default.navigationIcon,
				"aria-hidden": "true",
				"data-dsh-tab-bar": "navigation-icon",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					className: tabs_module_css_3fe13972dc_default.navigationIconSeat,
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
				className: tabs_module_css_3fe13972dc_default.surface,
				"aria-hidden": "true",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Shoulder, { grouped }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { className: tabs_module_css_3fe13972dc_default.surfaceCenter }),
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
		// \0dsh-css:src/client/workspaceGroup.module.css?acee02f5b3.mjs
		const css$2 = ".Tcn57a_panel{--workspace-menu-fill:var(--dsw-alias-bg-layer-2,#2c2c2e);--workspace-menu-stroke:var(--dsw-elevation-stroke-color,var(--dsw-alias-border-l3,ButtonBorder));--open-session-ink:#fff;--closed-session-ink:var(--dsw-static-neutral-bluish-500,#979da6);z-index:1100;pointer-events:auto;-webkit-app-region:no-drag;inline-size:min(280px,100vw - 16px);position:fixed}.Tcn57a_arrow{z-index:1;left:clamp(16px, var(--arrow-x), calc(100% - 16px));fill:var(--workspace-menu-fill);stroke:var(--workspace-menu-stroke);stroke-width:.75px;pointer-events:bounding-box;position:absolute;bottom:100%;transform:translate(-50%)}.Tcn57a_panel[data-side=top] .Tcn57a_arrow{top:100%;bottom:auto;transform:translate(-50%)rotate(180deg)}.Tcn57a_panel .Tcn57a_menu{--heading-height:30px;z-index:0;width:100%;display:flex}.Tcn57a_menu [data-windowed-history]{overflow-anchor:none;position:relative}.Tcn57a_menu [data-windowed-history]:after{content:\"\";flex:0 0 var(--history-height)}.Tcn57a_menu [data-windowed-history]>*{inset-inline:0;top:var(--history-top);position:absolute}.Tcn57a_heading{z-index:1;box-sizing:border-box;height:var(--heading-height);border-bottom:.5px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary,CanvasText);white-space:nowrap;text-overflow:ellipsis;padding:5px 8px;font-size:12px;font-weight:600;line-height:19px;position:absolute;inset:4px 4px auto;overflow:hidden}.Tcn57a_openSession{color:var(--open-session-ink);font-weight:600}.Tcn57a_closedSession{color:var(--closed-session-ink)}.Tcn57a_menu>[role=menu]{z-index:0;width:100%;min-width:0;max-height:min(360px, var(--available-height,calc(100vh - 16px)));--dsw-menu-surface-fill:var(--workspace-menu-fill);--dsw-specific-menu:var(--workspace-menu-fill);--dsw-alias-interactive-bg-hover:var(--dsw-alias-bg-base,Canvas);padding-block-start:calc(var(--heading-height) + 7px);position:static}body:not([data-ds-dark-theme]) .Tcn57a_panel{--workspace-menu-fill:var(--dsw-static-neutral-bluish-100,#ebeef2);--workspace-menu-stroke:var(--dsw-alias-border-l4);--open-session-ink:#000;--closed-session-ink:#696b70}body:not([data-ds-dark-theme]) .Tcn57a_menu>[role=menu]{--dsw-elevation-stroke-color:var(--workspace-menu-stroke)}";
		const tagId$2 = "dsh-tab-bar/workspaceGroup.module.css";
		if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId$2) + "]") === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "dsh-tab-bar";
			tag.dataset.pluginCss = tagId$2;
			tag.textContent = css$2;
			document.head.appendChild(tag);
		}
		var workspaceGroup_module_css_acee02f5b3_default = {
			"arrow": "Tcn57a_arrow",
			"closedSession": "Tcn57a_closedSession",
			"heading": "Tcn57a_heading",
			"menu": "Tcn57a_menu",
			"openSession": "Tcn57a_openSession",
			"panel": "Tcn57a_panel"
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
				const tone = openIds.has(id) ? workspaceGroup_module_css_acee02f5b3_default.openSession : workspaceGroup_module_css_acee02f5b3_default.closedSession;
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
				className: workspaceGroup_module_css_acee02f5b3_default.heading,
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
					className: workspaceGroup_module_css_acee02f5b3_default.menu,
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
		function WorkspaceGroup({ workspaceId, name, path, contextMenu, isContextMenuOpen, openTabs, collapsed, activeId, controller, t, previewOpen, setPreviewOpen, onToggle, onOpen, onCreate }) {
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
				if (!button?.isConnected || button.closest("[data-reordering]") || isContextMenuOpen()) return;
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
			const previewKeys = { onKeyDown(event) {
				if (event.key !== "ArrowDown") return;
				event.preventDefault();
				event.stopPropagation();
				window.clearTimeout(timer.current);
				show(true);
			} };
			const hasContextMenu = contextMenu !== void 0 && path !== void 0;
			const triggerProps = hasContextMenu ? contextMenu.getTriggerProps(() => {
				window.clearTimeout(timer.current);
				setPreviewOpen(null);
				return {
					kind: "workspace",
					value: {
						workspaceId,
						path,
						displayTitle: name
					}
				};
			}, previewKeys) : previewKeys;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
				ref: anchor,
				className: tabs_module_css_3fe13972dc_default.groupHeader,
				type: "button",
				"data-dsh-tab-bar": "group",
				"aria-expanded": previewOpen,
				"aria-label": action,
				"aria-haspopup": "dialog",
				"aria-controls": previewOpen ? panelId : void 0,
				"aria-keyshortcuts": hasContextMenu ? "ArrowDown Shift+F10 ContextMenu" : "ArrowDown",
				...triggerProps,
				onPointerEnter: (event) => {
					window.clearTimeout(timer.current);
					if (event.pointerType === "mouse" && !event.buttons && !previewOpen) timer.current = window.setTimeout(() => show(false), 350);
				},
				onPointerLeave: leave,
				onPointerDown: dismiss,
				onClick: () => {
					dismiss();
					onToggle();
				},
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					className: tabs_module_css_3fe13972dc_default.groupName,
					children: name
				}), collapsed && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					className: tabs_module_css_3fe13972dc_default.groupCount,
					"data-group-count": "",
					children: count
				})]
			}), previewOpen && (0, react_dom.createPortal)(/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				id: panelId,
				ref: panel,
				className: workspaceGroup_module_css_acee02f5b3_default.panel,
				role: "dialog",
				"aria-labelledby": titleId,
				"data-dsh-tab-bar": "workspace-sessions",
				"data-workspace-id": workspaceId,
				onPointerEnter: () => window.clearTimeout(timer.current),
				onPointerLeave: leave,
				onKeyDown: navigate,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
					className: workspaceGroup_module_css_acee02f5b3_default.arrow,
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
		// \0dsh-css:src/client/compactHeader.module.css?4ee28cd005.mjs
		const css$1 = ".jS9Hbq_anchor:has([role=tab][aria-selected=true])~:is([data-slot=\"conversation.session.header\"],[data-slot=conversation\\.header])>header:not([aria-hidden=true]):has([data-conversation-header-corner]):is(:has(>[role=tablist]),:has(>[data-slot=\"conversation.session.header\"]>div>[data-conversation-tabs])){min-height:38px;padding:1px 12px 0 max(9px, var(--dsh-frame-leading-clearance,0px));flex-wrap:wrap;align-items:center;column-gap:8px;display:flex;&>[data-conversation-header-leading]{order:0}&>[data-conversation-header-leading]:empty,&>[data-conversation-header-leading]:has(>[data-slot=\"conversation.header.leading\"]:only-child:empty){display:none}&>[role=tablist],&>[data-slot=\"conversation.session.header\"]>div:has(>[data-conversation-tabs]){flex-wrap:nowrap;flex:10rem;order:1;align-self:stretch;align-items:center;gap:12px;width:auto;min-width:0;min-height:35px;margin:0;padding:0;&>[data-conversation-tabs]~*{-webkit-app-region:no-drag}&>[data-conversation-tabs]~*>button{margin-block:0}&>[data-conversation-tabs]{scrollbar-width:none;flex-wrap:nowrap;align-self:stretch;align-items:stretch;gap:0;max-width:100%;overflow-x:auto}&[role=tablist]{scrollbar-width:none;gap:0;overflow-x:auto}&>button[role=tab],&>[data-conversation-tabs]>button[role=tab]{--dsh-tab-hit-inline:8px;min-height:34px;padding:0 var(--dsh-tab-hit-inline);white-space:nowrap;transition:color var(--ds-transition-duration-fast,.1s) ease-out;-webkit-app-region:no-drag;flex:none;align-self:stretch;margin:0;@media (hover:hover){&:not([aria-selected=true]):hover{color:var(--dsw-alias-label-secondary,CanvasText)}}}}&>div:has(>[data-conversation-header-corner]),&>[data-slot=\"conversation.session.header\"]>div:has(>[data-conversation-header-corner]){flex-wrap:wrap;flex:0 auto;order:2;justify-content:flex-end;align-items:center;gap:2px 6px;min-width:0;max-width:100%;min-height:34px;margin-inline-start:auto;padding:0;container-type:normal;&>div:has(>nav+div>[data-slot=\"conversation.session.header.actions\"]){flex-wrap:wrap;flex:0 auto;align-items:center;gap:4px;max-width:100%;margin:0;padding:0;overflow:visible;mask-image:none}&>div>div:has(>[data-slot=\"conversation.session.header.actions\"]),&>div:has(>[data-slot=\"conversation.session.header.utilities\"]){flex-wrap:wrap;gap:4px;max-width:100%;margin:0}&>[data-conversation-header-corner]{margin:0}&>div>nav{-webkit-app-region:no-drag}&>div>nav>span:only-child>:is(button:disabled,span):first-child:has(+[data-slot=\"conversation.session.header.lineage\"]),&>div>nav:has(>span:only-child>:is(button:disabled,span):first-child+[data-slot=\"conversation.session.header.lineage\"]:empty){display:none}}}";
		const tagId$1 = "dsh-tab-bar/compactHeader.module.css";
		if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId$1) + "]") === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "dsh-tab-bar";
			tag.dataset.pluginCss = tagId$1;
			tag.textContent = css$1;
			document.head.appendChild(tag);
		}
		var compactHeader_module_css_4ee28cd005_default = { "anchor": "jS9Hbq_anchor" };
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
				seat.classList.add(tabs_module_css_3fe13972dc_default.mount, compactHeader_module_css_4ee28cd005_default.anchor);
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
		const noContextMenu = () => void 0;
		function TabStrip({ controller, menu, installer, updates, navigation, t, usePanelInfo, useContextMenu = noContextMenu }) {
			const contextMenu = useContextMenu();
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
				activePanel,
				contextMenu
			});
		}
		function OpenTabStrip({ controller, menu: menuBridge, installer, updates, navigation, t, snapshot, panelTabs, activePanel, contextMenu }) {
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
					className: tabs_module_css_3fe13972dc_default.item,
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
							className: tabs_module_css_3fe13972dc_default.tab,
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
								className: tabs_module_css_3fe13972dc_default.waitingDot,
								state: "warning",
								size: 10
							}) : state === "running" ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
								className: tabs_module_css_3fe13972dc_default.status,
								viewBox: "0 0 16 16",
								"aria-hidden": "true",
								"data-dsh-tab-bar": "running",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
									className: tabs_module_css_3fe13972dc_default.statusTrack,
									cx: "8",
									cy: "8",
									r: "6"
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
									className: tabs_module_css_3fe13972dc_default.statusArc,
									cx: "8",
									cy: "8",
									r: "6",
									pathLength: "100"
								})]
							}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
								className: tabs_module_css_3fe13972dc_default.conversationIcon,
								viewBox: "0 0 16 16",
								"aria-hidden": "true",
								"data-dsh-tab-bar": "conversation-icon",
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M4 3h8a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H6.5L3 13.5v-2.8a2 2 0 0 1-1-1.7V5a2 2 0 0 1 2-2Z" })
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
								className: tabs_module_css_3fe13972dc_default.tabCaption,
								children: [(state === "done" || state === "failed") && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.StateDot, {
									className: tabs_module_css_3fe13972dc_default.unread,
									state: state === "failed" ? "error" : "done",
									size: 8
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: tabs_module_css_3fe13972dc_default.title,
									children: title
								})]
							})]
						}),
						showRefresh && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							className: tabs_module_css_3fe13972dc_default.refresh,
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
							className: tabs_module_css_3fe13972dc_default.close,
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
					className: tabs_module_css_3fe13972dc_default.strip,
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
							className: tabs_module_css_3fe13972dc_default.list,
							role: "tablist",
							"aria-label": t("tabs.label"),
							onBlur: (event) => {
								if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) setFocusedId(null);
							},
							children: [Array.from(groups, ([workspaceId, members]) => {
								if (!workspaceId) return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(react.Fragment, { children: members.map((tab) => renderTab(tab, t("workspace.ungrouped"))) }, workspaceId);
								const workspace = workspacesById.get(workspaceId);
								const name = workspace?.name ?? workspaceId;
								const groupStyle = workspaceStyle(workspaceId);
								return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
									className: tabs_module_css_3fe13972dc_default.groupControls,
									style: groupStyle,
									role: "presentation",
									"data-workspace-id": workspaceId,
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(WorkspaceGroup, {
										workspaceId,
										name,
										path: workspace?.path,
										openTabs: members,
										contextMenu,
										isContextMenuOpen: menuBridge.isOpen,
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
							className: tabs_module_css_3fe13972dc_default.add,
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
							className: tabs_module_css_3fe13972dc_default.rightActions,
							children: [updateLabel && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("a", {
								className: tabs_module_css_3fe13972dc_default.update,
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
									className: tabs_module_css_3fe13972dc_default.updateText,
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
					className: tabs_module_css_3fe13972dc_default.error,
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
					className: tabs_module_css_3fe13972dc_default.hint,
					"aria-hidden": "true",
					"data-dsh-tab-bar": "tooltip",
					children: hint.text
				}), document.body),
				menuItems && (0, react_dom.createPortal)(/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: tabs_module_css_3fe13972dc_default.menuAnchor,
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
		// \0dsh-css:src/client/workspaceLabel.module.css?0452af6988.mjs
		const css = ".F67zYG_label{min-width:0;max-width:min(16ch,16vw);color:var(--dsw-alias-label-secondary,GrayText);align-items:center;gap:5px;font-size:12px;line-height:1.4;display:inline-flex}.F67zYG_label svg{flex:none}.F67zYG_label span{text-overflow:ellipsis;white-space:nowrap;overflow:hidden}";
		const tagId = "dsh-tab-bar/workspaceLabel.module.css";
		if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId) + "]") === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "dsh-tab-bar";
			tag.dataset.pluginCss = tagId;
			tag.textContent = css;
			document.head.appendChild(tag);
		}
		var workspaceLabel_module_css_0452af6988_default = { "label": "F67zYG_label" };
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
				className: workspaceLabel_module_css_0452af6988_default.label,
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
