import React, { useEffect, useRef, useState } from "react";
import { Archive, ArchiveRestore, Check, ChevronRight, Eraser, Folder, Import, MoreVertical, Pencil, Pin, PinOff, Plus, Search, Settings, SquareCheck, Star, Trash2, X } from "lucide-react";
import { formatDate, messageDisplayText } from "./ChatContent";
import { Avatar, ChatRemovalActions, IconButton, positionSidebarMenu, SearchField, useObjectUrl } from "./Controls";
import { changeSelection } from "./messageActions";
import StarredSidebar from "./StarredSidebar";
import { BrandSlots } from "./BrandSlots";
import { DonateCoin, ImportChatButton, LibraryMenuButton } from "./AppNavigation";

const emptySelection = { ids: new Set(), anchor: null, cursor: null };

function ChatRow({ chat, active, menu, checked, onOpen, onMenu, onCheck }) {
  const photoUrl = useObjectUrl(chat.photo);
  const last = chat.lastMessage;
  const preview = last?.attachmentType ? last.attachmentName || "Attachment" : messageDisplayText(last);

  return (
    <li className={`chat-row${active ? " selected" : ""}`} data-chat-id={chat.id}>
      {checked !== undefined && <input type="checkbox" className="selection-checkbox chat-row-check" aria-label={`Select ${chat.name}`} checked={checked} readOnly onClick={onCheck} />}
      <button className="chat-row-open" onClick={onOpen} aria-current={active ? "true" : undefined}>
        <Avatar name={chat.name} photoUrl={photoUrl} />
        <span className="chat-row-content"><strong>{chat.name}</strong><span>{preview || chat.sourceName || "No messages"}</span></span>
        <span className="chat-row-detail">
          <small>{last && formatDate(last, true)}</small>
          {chat.pinnedAt && <Pin size={13} aria-label="Pinned" />}
        </span>
      </button>
      {checked === undefined && <IconButton className="chat-row-menu" label={`Options for ${chat.name}`} aria-expanded={menu} onClick={onMenu}><MoreVertical size={17} /></IconButton>}
    </li>
  );
}

function ChatActions({ menu, chat, lists, busy, onClose, onPin, onArchive, onMembership, onRemove, onCreateList }) {
  const element = useRef(null);
  const submenu = useRef(null);
  const listButton = useRef(null);
  const [flyout, setFlyout] = useState(null);

  useEffect(() => {
    if (flyout?.focus) submenu.current?.querySelector("button")?.focus({ preventScroll: true });
  }, [flyout]);

  function openFlyout(focus = false) {
    const menuBounds = element.current.getBoundingClientRect();
    const buttonBounds = listButton.current.getBoundingClientRect();
    const width = 196;
    const height = Math.min((lists.length + 1) * 37 + 12, 280, window.innerHeight - 16);
    const rightFits = menuBounds.right + width + 8 <= window.innerWidth;
    const leftFits = menuBounds.left >= width + 8;
    const side = rightFits || leftFits;
    const left = rightFits ? menuBounds.right - 1 : leftFits ? menuBounds.left - width + 1 : Math.max(8, menuBounds.right - width);
    const preferredTop = side ? buttonBounds.top : buttonBounds.bottom;
    const top = Math.max(8, Math.min(preferredTop, window.innerHeight - height - 8));
    setFlyout({ focus, position: { left, top, maxHeight: height } });
  }

  useEffect(() => {
    function closeOutside(e) {
      if (!element.current?.contains(e.target) && !submenu.current?.contains(e.target) && !menu.anchor.contains(e.target)) onClose();
    }
    function closeOnEscape(e) {
      if (e.key === "Escape") {
        e.stopPropagation();
        if (submenu.current) {
          setFlyout(null);
          listButton.current.focus();
          return;
        }
        menu.anchor.focus();
        onClose();
      }
    }
    element.current.querySelector("button")?.focus({ preventScroll: true });
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [menu, onClose]);

  function act(action) {
    menu.anchor.focus({ preventScroll: true });
    action();
    onClose();
  }

  return (
    <>
      <div className="chat-actions" ref={element} role="group" aria-label={`Actions for ${chat.name}`} style={menu.position} onPointerOver={event => {
        const button = event.target.closest("button");
        if (flyout && button && button !== listButton.current) setFlyout(null);
      }}>
        {!chat.archived && <button onClick={() => act(onPin)}>{chat.pinnedAt ? <PinOff size={16} /> : <Pin size={16} />}{chat.pinnedAt ? "Unpin chat" : "Pin chat"}</button>}
        <button onClick={() => act(onArchive)}>{chat.archived ? <ArchiveRestore size={16} /> : <Archive size={16} />}{chat.archived ? "Unarchive chat" : "Archive chat"}</button>
        <button type="button" ref={listButton} aria-expanded={Boolean(flyout)} aria-controls="chat-list-flyout"
          onPointerEnter={event => { if (event.pointerType !== "touch" && !flyout) openFlyout(); }}
          onClick={event => openFlyout(event.detail === 0)} onKeyDown={event => {
            if (event.key === "ArrowRight") { event.preventDefault(); openFlyout(true); }
          }}><Folder size={16} /> <span>Add to list</span><ChevronRight size={15} /></button>
        <div className="action-section"><ChatRemovalActions disabled={busy} onAction={action => act(() => onRemove(action))} /></div>
      </div>
      {flyout && <div className="chat-actions list-flyout" id="chat-list-flyout" ref={submenu} role="group" aria-label="Add to list" style={flyout.position} onKeyDown={event => {
        if (event.key === "ArrowLeft") { event.preventDefault(); setFlyout(null); listButton.current.focus(); }
      }}>
        {lists.map(list => {
          const included = chat.listIds?.includes(list.id) || false;
          return <button key={list.id} aria-pressed={included} onClick={() => act(() => onMembership(list.id))}><span>{list.name}</span>{included && <Check size={15} />}</button>;
        })}
        <div className={lists.length ? "action-section" : undefined}><button onClick={() => act(onCreateList)}><Plus size={16} /> Create list</button></div>
      </div>}
    </>
  );
}

export function Sidebar({ chats, visibleChats, archivedCount, folder, setFolder, query, setQuery, focusSearch, onSearchFocused, lists, ready, busy, activeId, onOpen, onImport, onDonate, onSettings, onPromote, onNewList, onListAction, menu, setMenu, closeMenu, onPin, onArchive, onMembership, onRemove, selection, setSelection, onArchiveSelection, onRemoveSelection, showStarred, onShowStarred, onCloseStarred, onOpenStarredMessage, onUnstar, onRequestUnstarAll }) {
  const panel = useRef(null);
  const options = useRef(null);
  const listOptions = useRef(null);
  const selectAll = useRef(null);
  const [chosenList, setChosenList] = useState(null);
  const menuChat = chats.find(chat => chat.id === menu?.id);
  const selecting = Boolean(selection);
  const visibleIds = visibleChats.map(chat => chat.id);
  const selectedIds = selecting ? visibleIds.filter(id => selection.ids.has(id)) : [];
  const allChecked = Boolean(visibleIds.length && selectedIds.length === visibleIds.length);

  useEffect(() => {
    if (selecting && !showStarred) panel.current?.focus({ preventScroll: true });
  }, [selecting, showStarred]);

  useEffect(() => {
    if (selectAll.current) selectAll.current.indeterminate = Boolean(selectedIds.length && !allChecked);
  }, [selectedIds.length, allChecked, showStarred]);

  function selectChat(id, extend) {
    setSelection(current => changeSelection(current, id, extend, visibleIds) || emptySelection);
  }

  function startSelecting() {
    closeMenu();
    setSelection(emptySelection);
  }

  function handleSelectionKey(event) {
    if (!selecting) return;
    if (event.key === "Escape" && !options.current?.matches(":popover-open")) {
      setSelection(null);
      return;
    }
    if (!visibleIds.length || !event.shiftKey || !["ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    const index = visibleIds.indexOf(selection.cursor);
    const direction = event.key === "ArrowDown" ? 1 : -1;
    const next = visibleIds[Math.max(0, Math.min(visibleIds.length - 1, index + direction))];
    selectChat(next, true);
    panel.current.querySelector(`[data-chat-id="${CSS.escape(next)}"]`)?.scrollIntoView({ block: "nearest" });
  }

  function chooseOption(action) {
    options.current.hidePopover();
    action();
  }

  function chooseList(event, id) {
    setFolder(id);
    const popup = listOptions.current;
    if (popup.matches(":popover-open") && id === chosenList) {
      popup.hidePopover();
      return;
    }
    setChosenList(id);
    positionSidebarMenu(popup, event.currentTarget);
    if (!popup.matches(":popover-open")) popup.showPopover({ source: event.currentTarget });
    popup.querySelector("button").focus({ preventScroll: true });
  }

  function moveListAction(event) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const buttons = Array.from(event.currentTarget.querySelectorAll("button"));
    const index = buttons.indexOf(document.activeElement);
    const direction = event.key === "ArrowDown" ? 1 : -1;
    buttons[(index + direction + buttons.length) % buttons.length].focus();
  }

  if (showStarred) return <StarredSidebar chats={chats} focusSearch={focusSearch} onSearchFocused={onSearchFocused} onClose={onCloseStarred} onOpenMessage={onOpenStarredMessage} onUnstar={onUnstar} onRequestUnstarAll={onRequestUnstarAll}
    ready={ready} busy={busy} onImport={onImport} onDonate={onDonate} onSettings={onSettings} />;

  return (
    <aside className="sidebar" id="chat-library" aria-label="Chat library" ref={panel} tabIndex={-1} onKeyDown={handleSelectionKey}>
      <div className="sidebar-tools">
        <div className="sidebar-title library-title"><h1>{folder === "archive" ? "Archived" : "Chats"}</h1>
          <div className="sidebar-header-actions"><DonateCoin onClick={onDonate} />
            <LibraryMenuButton label={selecting ? "Selected chat actions" : "Chats menu"} />
            <ImportChatButton onClick={onImport} disabled={!ready || busy} busy={busy} />
          </div>
        </div>
        {selecting ? <div className="chat-selection-bar">
          <IconButton label="Exit chat selection" onClick={() => setSelection(null)}><X size={19} /></IconButton>
          <span role="status">{selectedIds.length.toLocaleString()} selected</span>
          <label><input className="selection-checkbox" ref={selectAll} type="checkbox" checked={allChecked} disabled={!visibleIds.length} onChange={() => {
            setSelection(allChecked ? emptySelection : { ids: new Set(visibleIds), anchor: visibleIds[0], cursor: visibleIds[0] });
          }} />{allChecked ? "Deselect all" : "Select all"}</label>
        </div> : <>
          <SearchField value={query} onChange={setQuery} label="Find a chat" focusRequested={focusSearch} onSearchFocused={onSearchFocused} shortcut="Control+Alt+Shift+S"><Search size={16} /></SearchField>
          <div className="list-buttons" role="group" aria-label="Chat lists">
            <button aria-pressed={folder === "all"} onClick={() => setFolder("all")}>All chats</button>
            {lists.map(list => <button key={list.id} aria-pressed={folder === list.id} aria-controls="custom-list-options" onClick={event => chooseList(event, list.id)}><span>{list.name}</span></button>)}
            <IconButton className="add-list" label="Create list" aria-keyshortcuts="Control+Alt+L" disabled={!ready} onClick={() => onNewList()}><Plus size={17} /></IconButton>
          </div>
        </>}
      </div>

      <div className="sidebar-results" onScroll={closeMenu}>
        {!selecting && <button className="archive-button" aria-pressed={folder === "archive"} onClick={() => setFolder(folder === "archive" ? "all" : "archive")}>
          <Archive size={18} /> Archived {archivedCount > 0 && <small>{archivedCount}</small>}
        </button>}
        {!selecting && folder === "all" && !query.trim() && <BrandSlots onPromote={onPromote} />}
        {visibleChats.length > 0 ? (
          <ul className="chat-rows">
            {visibleChats.map(chat => <ChatRow key={chat.id} chat={chat} active={chat.id === activeId} menu={menu?.id === chat.id}
              checked={selecting ? selection.ids.has(chat.id) : undefined} onCheck={event => selectChat(chat.id, event.shiftKey)}
              onOpen={event => {
                if (selecting || event.ctrlKey || event.metaKey || event.shiftKey) selectChat(chat.id, event.shiftKey);
                else onOpen(chat.id);
              }} onMenu={e => {
              if (menu?.id === chat.id) { closeMenu(); return; }
              const anchor = e.currentTarget;
              const rectangle = anchor.getBoundingClientRect();
              const below = rectangle.bottom < window.innerHeight / 2;
              const maxHeight = (below ? window.innerHeight - rectangle.bottom : rectangle.top) - 14;
              const position = {
                left: Math.max(10, Math.min(rectangle.right - 210, window.innerWidth - 220)),
                ...(below ? { top: rectangle.bottom + 5 } : { bottom: window.innerHeight - rectangle.top + 5 }),
                maxHeight
              };
              setMenu({ id: chat.id, anchor, position });
            }} />)}
          </ul>
        ) : (
          <div className="sidebar-empty">
            <strong>{!ready ? "Opening library…" : query ? "No matching chats" : folder === "archive" ? "No archived chats" : folder === "all" ? (chats.length ? "All chats are archived" : "No chats yet") : "This list is empty"}</strong>
            {ready && folder !== "all" && folder !== "archive" && !query && <p>Use a chat’s menu to add it to this list.</p>}
            {ready && folder === "all" && !chats.length && !query && <button className="button primary mobile-import" disabled={busy} onClick={onImport}><Import size={16} /> Import a chat</button>}
          </div>
        )}
      </div>

      <div id="sidebar-options" className="chat-actions sidebar-options" ref={options} popover="auto" role="group" aria-label={selecting ? "Selected chat actions" : "Chats menu"}>
        {selecting ? <>
          <button disabled={busy || !selectedIds.length} onClick={() => chooseOption(() => onArchiveSelection(selectedIds))}>{folder === "archive" ? <ArchiveRestore size={16} /> : <Archive size={16} />} {folder === "archive" ? "Unarchive chats" : "Archive chats"}</button>
          <button className="danger" disabled={busy || !selectedIds.length} onClick={() => chooseOption(() => onRemoveSelection(selectedIds, "clear"))}><Eraser size={16} /> Clear chats</button>
          <button className="danger" disabled={busy || !selectedIds.length} onClick={() => chooseOption(() => onRemoveSelection(selectedIds, "delete"))}><Trash2 size={16} /> Delete chats</button>
        </> : <>
          <button onClick={() => chooseOption(onShowStarred)}><Star size={16} /> Starred messages</button>
          <button disabled={!visibleIds.length} onClick={() => chooseOption(startSelecting)}><SquareCheck size={16} /> Select chats</button>
        </>}
        <button className="mobile-settings-option" onClick={() => chooseOption(onSettings)}><Settings size={16} /> Settings</button>
      </div>
      {!selecting && <div id="custom-list-options" className="chat-actions sidebar-options" ref={listOptions} popover="auto" role="group" aria-label="List options" onKeyDown={moveListAction}>
        <button onClick={() => { listOptions.current.hidePopover(); onListAction(chosenList, "edit"); }}><Pencil size={16} /> Edit list</button>
        <button className="danger" onClick={() => { listOptions.current.hidePopover(); onListAction(chosenList, "remove"); }}><Trash2 size={16} /> Remove list</button>
      </div>}
      {menuChat && !selecting && <ChatActions key={menuChat.id} menu={menu} chat={menuChat} lists={lists} busy={busy} onClose={closeMenu} onPin={() => onPin(menuChat)} onArchive={() => onArchive(menuChat)} onMembership={id => onMembership(menuChat, id)} onRemove={action => onRemove(menuChat.id, action)} onCreateList={() => onNewList(menuChat.id)} />}
    </aside>
  );
}
