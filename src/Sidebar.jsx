import React, { useEffect, useRef } from "react";
import { Archive, ArchiveRestore, Check, Folder, Import, MoreVertical, Pin, PinOff, Plus, Search } from "lucide-react";
import { formatDate, messageDisplayText } from "./ChatContent";
import { Avatar, ChatRemovalActions, IconButton, SearchField, useObjectUrl } from "./Controls";

function ChatRow({ chat, active, menu, onOpen, onMenu }) {
  const photoUrl = useObjectUrl(chat.photo);
  const last = chat.lastMessage;
  const preview = last?.attachmentType ? last.attachmentName || "Attachment" : messageDisplayText(last);

  return (
    <li className={`chat-row${active ? " selected" : ""}`}>
      <button className="chat-row-open" onClick={onOpen} aria-current={active ? "true" : undefined}>
        <Avatar name={chat.name} photoUrl={photoUrl} />
        <span className="chat-row-content"><strong>{chat.name}</strong><span>{preview || chat.sourceName || "No messages"}</span></span>
        <span className="chat-row-detail">
          <small>{last && formatDate(last, true)}</small>
          {chat.pinnedAt && <Pin size={13} aria-label="Pinned" />}
        </span>
      </button>
      <IconButton className="chat-row-menu" label={`Options for ${chat.name}`} aria-expanded={menu} onClick={onMenu}><MoreVertical size={17} /></IconButton>
    </li>
  );
}

function ChatActions({ menu, chat, lists, busy, onClose, onPin, onArchive, onMembership, onRemove }) {
  const element = useRef(null);

  useEffect(() => {
    function closeOutside(e) {
      if (!element.current?.contains(e.target) && !menu.anchor.contains(e.target)) onClose();
    }
    function closeOnEscape(e) {
      if (e.key === "Escape") {
        e.stopPropagation();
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
    <div className="chat-actions" ref={element} role="group" aria-label={`Actions for ${chat.name}`} style={menu.position}>
      {!chat.archived && <button onClick={() => act(onPin)}>{chat.pinnedAt ? <PinOff size={16} /> : <Pin size={16} />}{chat.pinnedAt ? "Unpin chat" : "Pin chat"}</button>}
      <button onClick={() => act(onArchive)}>{chat.archived ? <ArchiveRestore size={16} /> : <Archive size={16} />}{chat.archived ? "Unarchive chat" : "Archive chat"}</button>
      {lists.length > 0 && <div className="action-section">
        <span>Lists</span>
        {lists.map(list => {
          const included = chat.listIds?.includes(list.id) || false;
          return <button key={list.id} aria-pressed={included} onClick={() => act(() => onMembership(list.id))}><Folder size={16} /> <span>{list.name}</span>{included && <Check size={15} />}</button>;
        })}
      </div>}
      <div className="action-section"><ChatRemovalActions disabled={busy} onAction={action => act(() => onRemove(action))} /></div>
    </div>
  );
}

export function Sidebar({ chats, visibleChats, archivedCount, folder, setFolder, query, setQuery, lists, ready, busy, activeId, onOpen, onImport, onNewList, menu, setMenu, closeMenu, onPin, onArchive, onMembership, onRemove }) {
  const menuChat = chats.find(chat => chat.id === menu?.id);

  return (
    <aside className="sidebar" id="chat-library" aria-label="Chat library">
      <div className="sidebar-tools">
        <div className="sidebar-title"><h1>Chats</h1></div>
        <SearchField value={query} onChange={setQuery} label="Find a chat"><Search size={16} /></SearchField>
        <div className="list-buttons" role="group" aria-label="Chat lists">
          <button aria-pressed={folder === "all"} onClick={() => setFolder("all")}>All chats</button>
          {lists.map(list => <button key={list.id} aria-pressed={folder === list.id} onClick={() => setFolder(list.id)}><span>{list.name}</span></button>)}
          <IconButton className="add-list" label="Create list" disabled={!ready} onClick={onNewList}><Plus size={17} /></IconButton>
        </div>
      </div>

      <div className="sidebar-results" onScroll={closeMenu}>
        <button className="archive-button" aria-pressed={folder === "archive"} onClick={() => setFolder(folder === "archive" ? "all" : "archive")}>
          <Archive size={18} /> Archived {archivedCount > 0 && <small>{archivedCount}</small>}
        </button>
        {visibleChats.length > 0 ? (
          <ul className="chat-rows">
            {visibleChats.map(chat => <ChatRow key={chat.id} chat={chat} active={chat.id === activeId} menu={menu?.id === chat.id} onOpen={() => onOpen(chat.id)} onMenu={e => {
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

      {menuChat && <ChatActions menu={menu} chat={menuChat} lists={lists} busy={busy} onClose={closeMenu} onPin={() => onPin(menuChat)} onArchive={() => onArchive(menuChat)} onMembership={(id) => onMembership(menuChat, id)} onRemove={action => onRemove(menuChat.id, action)} />}
    </aside>
  );
}
