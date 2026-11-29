import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpToLine, FolderPlus, Import, Moon, Settings, Sun, X } from "lucide-react";
import BrandButton from "./BrandButton";
import ChatDetails from "./ChatDetails";
import { attachmentFile, Preview } from "./ChatContent";
import { Dialog, IconButton } from "./Controls";
import Conversation from "./Conversation";
import EditProfile from "./EditProfile";
import ImportPane from "./ImportPane";
import { clearChatExport, importChat, readLibrary, removeChatPreferences, saveChat, saveChatRemoval, savePreferences, updateChatExport } from "./library";
import { attachmentDragType } from "./messageActions";
import { DownloadMessages } from "./MessageTools";
import { libraryRoute, useViewerNavigation } from "./navigation";
import { Sidebar } from "./Sidebar";

const minSidebarWidth = 265;
const maxSidebarWidth = 510;
const initialPreferences = { sidebarWidth: 362, theme: "dark", lists: [], chats: {} };
const sharedViews = ["media", "links", "docs"];

function NewList({ lists, onClose, onCreate }) {
  const [name, setName] = useState("");
  const normalizedName = name.trim();
  const duplicate = lists.some(list => list.name.toLowerCase() === normalizedName.toLowerCase());

  return (
    <Dialog label="Create list" onClose={onClose}>
      <form className="dialog-content" onSubmit={e => {
        e.preventDefault();
        if (normalizedName && !duplicate) onCreate(normalizedName);
      }}>
        <div className="dialog-heading"><h2>Create list</h2><IconButton label="Close" onClick={onClose}><X size={19} /></IconButton></div>
        <label className="field-label">List name<input autoFocus required value={name} maxLength={45} onChange={e => setName(e.target.value)} placeholder="e.g. Family" /></label>
        {duplicate && <p className="field-error" role="alert">A list with this name already exists.</p>}
        <div className="dialog-actions">
          <button type="button" className="button secondary" onClick={onClose}>Cancel</button>
          <button className="button primary" disabled={!normalizedName || duplicate}><FolderPlus size={17} /> Create list</button>
        </div>
      </form>
    </Dialog>
  );
}

function ViewerSettings({ theme, onChange, onClose }) {
  return (
    <Dialog label="Settings" onClose={onClose}>
      <div className="dialog-content">
        <div className="dialog-heading"><h2>Settings</h2><IconButton label="Close settings" onClick={onClose}><X size={19} /></IconButton></div>
        <div className="settings-theme" role="group" aria-label="Appearance">
          <h3>Appearance</h3>
          <button aria-pressed={theme === "light"} onClick={() => onChange("light")}><Sun size={18} /> Light</button>
          <button aria-pressed={theme === "dark"} onClick={() => onChange("dark")}><Moon size={18} /> Dark</button>
        </div>
      </div>
    </Dialog>
  );
}

function ChatRemovalDialog({ chats, deleting, busy, error, onClose, onConfirm }) {
  const verb = deleting ? "Delete" : "Clear";
  const multiple = chats.length > 1;
  const title = `${verb} ${multiple ? `${chats.length.toLocaleString()} chats` : "chat"}?`;
  const target = multiple ? <strong>these {chats.length.toLocaleString()} chats</strong> : <strong>{chats[0].name}</strong>;
  return (
    <Dialog label={title} role="alertdialog" onClose={() => { if (!busy) onClose(); }}>
      <div className="dialog-content">
        <div className="dialog-heading"><h2>{title}</h2></div>
        <p className="dialog-copy">{deleting ? <>Delete {target} and all {multiple ? "their" : "its"} contents from WhatsZip?</> : <>Remove all messages and attachments from {target}? {multiple ? "The chats stay" : "The chat stays"} in your list.</>}</p>
        {error && <p className="field-error" role="alert">{error}</p>}
        <div className="dialog-actions">
          <button className="button secondary" autoFocus disabled={busy} onClick={onClose}>Cancel</button>
          <button className="button danger" disabled={busy} onClick={onConfirm}>{busy ? (deleting ? "Deleting…" : "Clearing…") : `${verb} ${multiple ? "chats" : "chat"}`}</button>
        </div>
      </div>
    </Dialog>
  );
}

function App() {
  const [storedChats, setStoredChats] = useState([]);
  const [preferences, setPreferences] = useState(initialPreferences);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const { route, go, returnTo, getCurrentRoute } = useViewerNavigation();
  const { chatId: activeId, details, dialog: modal } = route;
  const [folder, setFolder] = useState("all");
  const [query, setQuery] = useState("");
  const [menu, setMenu] = useState(null);
  const [chatSelection, setChatSelection] = useState(null);
  const [replacement, setReplacement] = useState(null);
  const [downloadRequest, setDownloadRequest] = useState(null);
  const [removalError, setRemovalError] = useState("");
  const [bulkRemovalIds, setBulkRemovalIds] = useState([]);
  const [jump, setJump] = useState(null);
  const [notice, setNotice] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [resizing, setResizing] = useState(false);
  const picker = useRef(null);
  const zipPicker = useRef(null);
  const zipSelection = useRef(null);
  const workspace = useRef(null);
  const dragDepth = useRef(0);
  const resize = useRef(null);
  const chatOperationRunning = useRef(false);
  const persistence = useRef(true);
  const lastSaved = useRef(initialPreferences);

  useEffect(() => {
    let mounted = true;
    readLibrary().then(({ chats, preferences: saved }) => {
      if (!mounted) return;
      const restored = { ...initialPreferences, ...saved };
      lastSaved.current = restored;
      setStoredChats(chats);
      setPreferences(restored);
    }).catch(() => {
      if (!mounted) return;
      persistence.current = false;
      setNotice({ text: "Local storage is unavailable. You can still view chats in this tab.", error: true });
    }).finally(() => {
      if (mounted) setReady(true);
    });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (!ready || !persistence.current || preferences === lastSaved.current) return;
    savePreferences(preferences).then(() => { lastSaved.current = preferences; }).catch(() => {
      setNotice({ text: "The library couldn’t save your changes in this browser.", error: true });
    });
  }, [preferences, ready]);

  useEffect(() => {
    document.documentElement.dataset.theme = preferences.theme;
  }, [preferences.theme]);

  useEffect(() => {
    if (!notice || notice.error) return undefined;
    const timeout = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  const chats = useMemo(() => storedChats.map(chat => {
    const saved = preferences.chats[chat.id];
    const entry = {
      ...chat,
      name: chat.title,
      sender: chat.participants[0],
      lastMessage: chat.messages.findLast(message => !message.isSystem) || chat.messages.at(-1),
      ...saved
    };
    if (!entry.participants.includes(entry.sender)) entry.sender = entry.participants[0];
    return entry;
  }).sort((a, b) =>
    (b.pinnedAt || 0) - (a.pinnedAt || 0) ||
    (b.lastMessage?.timestamp?.getTime() || b.importedAt) - (a.lastMessage?.timestamp?.getTime() || a.importedAt) ||
    b.importedAt - a.importedAt
  ), [storedChats, preferences.chats]);

  const closeMenu = useCallback(() => setMenu(null), []);
  const chat = chats.find(entry => entry.id === activeId);
  const removal = /^(clear|delete):(.+)$/.exec(modal || "");
  const bulkRemoval = removal?.[2] === "selection";
  const removalIds = new Set(bulkRemoval ? bulkRemovalIds : removal ? [removal[2]] : []);
  const removalChats = removal ? chats.filter(entry => removalIds.has(entry.id)) : [];
  const deleting = removal?.[1] === "delete";
  const previewMessage = modal?.startsWith("preview:") ? chat?.messages[Number(modal.slice(8))] : null;
  const previewFile = previewMessage ? attachmentFile(chat, previewMessage) : null;
  const archivedCount = chats.filter(entry => entry.archived).length;
  const term = query.trim().toLowerCase();
  const visibleChats = chats.filter(entry => {
    const inFolder = folder === "archive" ? entry.archived : !entry.archived && (folder === "all" || entry.listIds?.includes(folder));
    return inFolder && (!term || [entry.name, entry.sourceName, ...entry.participants].some(value => value.toLowerCase().includes(term)));
  });

  function openChat(id) {
    if (id === activeId && id) return;
    setJump(null);
    closeMenu();
    const library = { ...libraryRoute, sidebar: route.sidebar ?? null };
    if (id) go({ ...library, chatId: id }, Boolean(activeId) && !details);
    else returnTo(library);
  }

  function showStarred() {
    closeMenu();
    setChatSelection(null);
    go({ ...route, sidebar: "starred" });
  }

  function openStarredMessage(chatId, messageId) {
    openChat(chatId);
    setJump({ id: messageId, chatId });
  }

  function openDetails(view) {
    const next = { ...route, details: view, dialog: null };
    if (!view || view === "info") {
      returnTo(next, !view);
    } else {
      if (!details) go({ ...next, details: "info" });
      go(next, sharedViews.includes(view) && sharedViews.includes(details));
    }
  }

  function setModal(dialog) {
    if (dialog) go({ ...route, dialog });
    else returnTo({ ...route, dialog: null });
  }

  function navigatePreviewMedia(direction) {
    for (let index = previewMessage.id + direction; index >= 0 && index < chat.messages.length; index += direction) {
      const message = chat.messages[index];
      const { attachmentType } = message;
      if ((attachmentType === "image" || attachmentType === "video") && attachmentFile(chat, message)) {
        go({ ...route, dialog: `preview:${message.id}` }, true);
        return;
      }
    }
  }

  function selectFolder(id) {
    setFolder(id);
    setChatSelection(null);
    closeMenu();
  }

  function updateChat(id, values) {
    setPreferences(current => {
      const previous = current.chats[id] || {};
      const changes = typeof values === "function" ? values(previous) : values;
      return { ...current, chats: { ...current.chats, [id]: { ...previous, ...changes } } };
    });
  }

  function markMessages(kind, keys) {
    const field = kind === "star" ? "starredMessages" : "pinnedMessages";
    updateChat(chat.id, previous => {
      const marked = new Set(previous[field]);
      const remove = keys.every(key => marked.has(key));
      for (const key of keys) {
        if (remove) marked.delete(key);
        else marked.add(key);
      }
      return { [field]: Array.from(marked) };
    });
  }

  function requestDownload(messages) {
    setDownloadRequest({ chatId: chat.id, revision: chat.revision, messages });
    setModal("download");
  }

  function chooseFiles() {
    if (ready && !chatOperationRunning.current) picker.current.click();
  }

  async function loadFiles(uploaded) {
    if (!ready || chatOperationRunning.current || !uploaded.length) return;
    const sources = uploaded.filter(file => /\.(zip|txt)$/i.test(file.name));
    if (!sources.length) {
      setNotice({ text: "Choose a WhatsApp export in .zip or .txt format.", error: true });
      return;
    }
    const media = uploaded.filter(file => !sources.includes(file));
    const imported = [];
    const failures = [];
    let unsaved = false;

    chatOperationRunning.current = true;
    setBusy(true);
    setNotice(null);
    try {
      for (const source of sources) {
        try {
          const newChat = await importChat(source, media);
          if (persistence.current) {
            try {
              await saveChat(newChat);
            } catch {
              unsaved = true;
            }
          }
          imported.push(newChat);
        } catch (error) {
          failures.push(`${source.name} — ${error.message}`);
        }
      }

      if (imported.length) {
        setStoredChats(current => [...current, ...imported]);
        setFolder("all");
        setChatSelection(null);
        setQuery("");
        openChat(imported[0].id);
      }

      if (failures.length || unsaved || !persistence.current) {
        const issues = [...failures, ...(unsaved || !persistence.current ? ["Some chats are available only until you close this tab."] : [])];
        setNotice({ text: issues.join(" "), error: true });
      }
    } finally {
      chatOperationRunning.current = false;
      setBusy(false);
    }
  }

  function chooseZip(mode) {
    if (chatOperationRunning.current || !chat) return;
    zipSelection.current = { mode, chatId: chat.id };
    zipPicker.current.click();
  }

  async function saveUpdatedExport(current, incoming, mode) {
    const updated = updateChatExport(current, incoming, mode);
    if (updated === current) {
      setNotice({ text: "No new messages in this export.", error: false });
      return;
    }
    if (persistence.current) await saveChat(updated);
    setStoredChats(entries => entries.map(entry => entry.id === current.id ? updated : entry));
    if (mode === "replace") updateChat(current.id, { starredMessages: [], pinnedMessages: [] });
    setJump(null);
    const added = updated.messages.length - current.messages.length;
    setNotice({
      text: mode === "replace" ? "Chat replaced." : `${added.toLocaleString()} ${added === 1 ? "message added" : "messages added"}.`,
      error: false
    });
  }

  async function readZip(file) {
    const target = zipSelection.current;
    zipSelection.current = null;
    if (!file || !target || chatOperationRunning.current) return;
    if (!/\.zip$/i.test(file.name)) {
      setNotice({ text: "Choose a WhatsApp .zip export.", error: true });
      return;
    }
    const current = storedChats.find(entry => entry.id === target.chatId);
    if (!current) return;

    chatOperationRunning.current = true;
    setBusy(true);
    setNotice(null);
    try {
      const incoming = await importChat(file);
      if (target.mode === "replace") {
        setReplacement({ current, incoming });
        setModal("replace");
      } else {
        await saveUpdatedExport(current, incoming, target.mode);
      }
    } catch (error) {
      setNotice({ text: `${file.name} — ${error.message || "The chat couldn’t be updated."}`, error: true });
    } finally {
      chatOperationRunning.current = false;
      setBusy(false);
    }
  }

  async function replaceExport() {
    if (!replacement || chatOperationRunning.current) return;
    chatOperationRunning.current = true;
    setBusy(true);
    try {
      await saveUpdatedExport(replacement.current, replacement.incoming, "replace");
      setReplacement(null);
      setModal(null);
    } catch (error) {
      setReplacement({ ...replacement, error: error.message || "The chat couldn’t be saved." });
    } finally {
      chatOperationRunning.current = false;
      setBusy(false);
    }
  }

  function requestChatRemoval(id, action) {
    if (chatOperationRunning.current) return;
    setRemovalError("");
    setModal(`${action}:${id}`);
  }

  function requestBulkRemoval(ids, action) {
    if (chatOperationRunning.current || !ids.length) return;
    setBulkRemovalIds(ids);
    requestChatRemoval("selection", action);
  }

  async function confirmChatRemoval() {
    if (!removalChats.length || chatOperationRunning.current) return;
    const ids = new Set(removalChats.map(entry => entry.id));
    chatOperationRunning.current = true;
    setBusy(true);
    setRemovalError("");

    try {
      const cleared = deleting ? null : removalChats.map(clearChatExport);
      if (persistence.current) await saveChatRemoval(ids, cleared);
      const updated = new Map(cleared?.map(entry => [entry.id, entry]));
      setStoredChats(entries => deleting ? entries.filter(entry => !ids.has(entry.id)) : entries.map(entry => updated.get(entry.id) || entry));
      setPreferences(current => removeChatPreferences(current, ids, deleting));
      if (bulkRemoval) setChatSelection(null);
      setJump(current => ids.has(current?.chatId) ? null : current);

      const currentRoute = getCurrentRoute();
      if (deleting && ids.has(currentRoute.chatId)) returnTo({ ...libraryRoute, sidebar: currentRoute.sidebar ?? null });
      else if (currentRoute.dialog === modal) returnTo({ ...currentRoute, dialog: null });
      setNotice({ text: `${ids.size === 1 ? "Chat" : `${ids.size.toLocaleString()} chats`} ${deleting ? "deleted" : "cleared"}.`, error: false });
    } catch {
      const text = `Couldn’t ${deleting ? "delete" : "clear"} ${ids.size === 1 ? "this chat" : "these chats"}. Try again.`;
      if (getCurrentRoute().dialog === modal) setRemovalError(text);
      else setNotice({ text, error: true });
    } finally {
      chatOperationRunning.current = false;
      setBusy(false);
    }
  }

  function pinChat(entry) {
    if (!entry.pinnedAt && chats.filter(item => item.pinnedAt && !item.archived).length >= 3) {
      setNotice({ text: "You can pin up to 3 chats. Unpin a chat to make room.", error: false });
      return;
    }
    updateChat(entry.id, { pinnedAt: entry.pinnedAt ? null : Date.now() });
  }

  function archiveChat(entry) {
    updateChat(entry.id, { archived: !entry.archived, pinnedAt: null });
    if (entry.id === activeId && !entry.archived) openChat(null);
  }

  function archiveSelectedChats(ids) {
    if (chatOperationRunning.current || !ids.length) return;
    const archived = folder !== "archive";
    setPreferences(current => {
      const next = { ...current.chats };
      for (const id of ids) next[id] = { ...next[id], archived, pinnedAt: null };
      return { ...current, chats: next };
    });
    setChatSelection(null);
    if (archived && ids.includes(activeId)) openChat(null);
    setNotice({ text: `${ids.length === 1 ? "Chat" : `${ids.length.toLocaleString()} chats`} ${archived ? "archived" : "unarchived"}.`, error: false });
  }

  function toggleMembership(entry, listId) {
    const ids = entry.listIds || [];
    updateChat(entry.id, { listIds: ids.includes(listId) ? ids.filter(id => id !== listId) : [...ids, listId] });
  }

  function createList(name) {
    const id = `list-${crypto.getRandomValues(new Uint32Array(2)).join("-")}`;
    setPreferences(current => ({ ...current, lists: [...current.lists, { id, name }] }));
    setQuery("");
    selectFolder(id);
    setModal(null);
  }

  function clampWidth(width) {
    const maxWidth = Math.min(maxSidebarWidth, Math.floor(window.innerWidth * 0.44));
    return Math.min(maxWidth, Math.max(minSidebarWidth, width));
  }

  function finishResize() {
    if (!resize.current) return;
    const { width } = resize.current;
    resize.current = null;
    workspace.current.style.removeProperty("--live-sidebar-width");
    setPreferences(current => current.sidebarWidth === width ? current : { ...current, sidebarWidth: width });
    setResizing(false);
  }

  return (
    <div className={`app-shell${chat ? " has-open-chat" : ""}`} onDragStart={event => {
      if (!event.dataTransfer.types.includes(attachmentDragType)) event.preventDefault();
    }} onDragEnter={e => {
      if (e.dataTransfer.types.includes(attachmentDragType)) return;
      if (!e.dataTransfer.types.includes("Files")) return;
      e.preventDefault();
      dragDepth.current++;
      setDragging(true);
    }} onDragOver={e => {
      if (e.dataTransfer.types.includes(attachmentDragType)) {
        e.preventDefault();
        e.dataTransfer.dropEffect = "none";
        return;
      }
      if (!e.dataTransfer.types.includes("Files")) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = ready && !busy ? "copy" : "none";
    }} onDragLeave={() => {
      if (dragDepth.current > 0 && --dragDepth.current === 0) setDragging(false);
    }} onDrop={e => {
      if (e.dataTransfer.types.includes(attachmentDragType)) {
        e.preventDefault();
        return;
      }
      if (!e.dataTransfer.files.length && !dragDepth.current) return;
      e.preventDefault();
      dragDepth.current = 0;
      setDragging(false);
      loadFiles(Array.from(e.dataTransfer.files));
    }}>
      <header className="topbar">
        <BrandButton onClick={() => openChat(null)} />
        <button className="button secondary header-import" onClick={chooseFiles} disabled={!ready || busy}>
          <Import size={17} />
          <span>{busy && !removal ? "Importing…" : "Import chat"}</span>
        </button>
        <IconButton label="Settings" onClick={() => setModal("settings")}><Settings size={19} /></IconButton>
        <input type="file" ref={picker} accept=".zip,.txt,application/zip,text/plain" multiple hidden onChange={e => {
          loadFiles(Array.from(e.target.files));
          e.target.value = "";
        }} />
      </header>
      <input type="file" ref={zipPicker} hidden accept=".zip,application/zip" onChange={e => {
        readZip(e.target.files[0]);
        e.target.value = "";
      }} />

      <div className={`workspace${chat ? " has-chat" : ""}${chat && details ? " has-details" : ""}${resizing ? " is-resizing" : ""}`} ref={workspace}
        style={{ "--sidebar-width": `${preferences.sidebarWidth}px` }}>
        <Sidebar chats={chats} visibleChats={visibleChats} archivedCount={archivedCount} folder={folder} setFolder={selectFolder} query={query} setQuery={value => { setQuery(value); closeMenu(); }}
          lists={preferences.lists} ready={ready} busy={busy} activeId={activeId} onOpen={openChat} onImport={chooseFiles} onNewList={() => setModal("list")} menu={menu} setMenu={setMenu}
          closeMenu={closeMenu} onPin={pinChat} onArchive={archiveChat} onMembership={toggleMembership} onRemove={requestChatRemoval}
          selection={chatSelection} setSelection={setChatSelection} onArchiveSelection={archiveSelectedChats} onRemoveSelection={requestBulkRemoval}
          showStarred={route.sidebar === "starred"} onShowStarred={showStarred} onCloseStarred={() => returnTo({ ...route, sidebar: null })} onOpenStarredMessage={openStarredMessage} />
        <div className="sidebar-divider" />
        <div className="sidebar-resizer" role="separator" tabIndex={0} aria-label="Resize chat sidebar" aria-orientation="vertical"
          aria-controls="chat-library" aria-valuemin={minSidebarWidth} aria-valuemax={maxSidebarWidth} aria-valuenow={preferences.sidebarWidth}
          onPointerDown={e => {
            if (e.button !== 0) return;
            closeMenu();
            e.currentTarget.setPointerCapture(e.pointerId);
            const width = workspace.current.querySelector(".sidebar").getBoundingClientRect().width;
            resize.current = { x: e.clientX, initial: width, width };
            setResizing(true);
          }}
          onPointerMove={e => {
            if (!resize.current) return;
            const { x, initial } = resize.current;
            resize.current.width = clampWidth(initial + e.clientX - x);
            workspace.current.style.setProperty("--live-sidebar-width", `${resize.current.width}px`);
          }}
          onLostPointerCapture={finishResize}
          onKeyDown={e => {
            if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
            e.preventDefault();
            const current = workspace.current.querySelector(".sidebar").getBoundingClientRect().width;
            const width = { ArrowLeft: current - 16, ArrowRight: current + 16, Home: minSidebarWidth, End: maxSidebarWidth }[e.key];
            setPreferences(saved => ({ ...saved, sidebarWidth: clampWidth(width) }));
          }} />

        {chat ? (
          <Conversation key={`${chat.id}:${chat.revision || 0}`} chat={chat} details={details} onDetails={openDetails} onClose={() => openChat(null)} onPreview={id => setModal(`preview:${id}`)} onZip={chooseZip} busy={busy}
            onMark={markMessages} onDownload={requestDownload} onFeedback={(text, error = false) => setNotice({ text, error })}
            onRemove={action => requestChatRemoval(chat.id, action)}
            onSender={() => updateChat(chat.id, { sender: chat.participants[(chat.participants.indexOf(chat.sender) + 1) % chat.participants.length] })} jump={jump?.chatId === chat.id ? jump : null} />
        ) : <ImportPane dragging={dragging} onChoose={chooseFiles} busy={busy} ready={ready} hasChats={Boolean(chats.length)} />}

        {chat && details && <ChatDetails key={`${chat.id}:${chat.revision || 0}`} chat={chat} view={details} onView={openDetails} onEdit={() => setModal("profile")} onProfilePhoto={() => setModal("profile-photo")} onPreview={id => setModal(`preview:${id}`)} onJump={id => {
          setJump({ id, chatId: chat.id });
          if (window.matchMedia("(max-width: 1120px)").matches) openDetails(null);
        }} />}
      </div>

      {dragging && chat && <div className="drop-overlay"><div><ArrowUpToLine size={24} /> Drop to import a chat</div></div>}
      {notice && <div className={`notice${notice.error ? " notice-error" : ""}`} role={notice.error ? "alert" : "status"}>
        <span>{notice.text}</span><IconButton label="Dismiss notification" onClick={() => setNotice(null)}><X size={17} /></IconButton>
      </div>}
      {modal === "list" && <NewList lists={preferences.lists} onClose={() => setModal(null)} onCreate={createList} />}
      {modal === "profile" && chat && <EditProfile chat={chat} onClose={() => setModal(null)} onSave={profile => { updateChat(chat.id, profile); setModal(null); }} />}
      {modal === "settings" && <ViewerSettings theme={preferences.theme} onChange={theme => setPreferences(current => ({ ...current, theme }))} onClose={() => setModal(null)} />}
      {modal === "download" && downloadRequest && chat?.id === downloadRequest.chatId && chat.revision === downloadRequest.revision && (
        <DownloadMessages chat={chat} messages={downloadRequest.messages} onClose={() => setModal(null)} onDone={() => {
          if (getCurrentRoute().dialog === "download") setModal(null);
          setNotice({ text: "ZIP download started.", error: false });
        }} />
      )}
      {removalChats.length > 0 && <ChatRemovalDialog chats={removalChats} deleting={deleting} busy={busy} error={removalError} onClose={() => setModal(null)} onConfirm={confirmChatRemoval} />}
      {modal === "replace" && replacement && chat?.id === replacement.current.id && <Dialog label="Replace chat?" role="alertdialog" onClose={() => { if (!busy) setModal(null); }}>
        <div className="dialog-content">
          <div className="dialog-heading"><h2>Replace chat?</h2></div>
          <p className="dialog-copy">Replace the current messages and attachments with those from <strong>{replacement.incoming.sourceName}</strong>?</p>
          {replacement.error && <p className="field-error" role="alert">{replacement.error}</p>}
          <div className="dialog-actions">
            <button className="button secondary" autoFocus disabled={busy} onClick={() => setModal(null)}>Cancel</button>
            <button className="button primary" disabled={busy} onClick={replaceExport}>{busy ? "Replacing…" : "Replace chat"}</button>
          </div>
        </div>
      </Dialog>}
      {previewFile && <Preview preview={{ file: previewFile, type: previewMessage.attachmentType }} onClose={() => setModal(null)}
        onNavigateMedia={navigatePreviewMedia} />}
      {modal === "profile-photo" && chat?.photo && <Preview preview={{ file: chat.photo, type: "image" }} label={`Profile picture for ${chat.name}`} onClose={() => setModal(null)} />}
    </div>
  );
}

export default App;
