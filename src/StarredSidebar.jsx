import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ChevronRight, Paperclip, Search, Settings, SquareCheck, Star, StarOff, X } from "lucide-react";
import { formatDate } from "./ChatContent";
import { IconButton, SearchField, useObjectUrl } from "./Controls";
import { DonateCoin, ImportChatButton, LibraryMenuButton } from "./AppNavigation";
import { attachmentFile, changeSelection, isAttachmentOnly, messageDisplayText, messageMarkId } from "./messageActions";

const pageSize = 40;
const emptySelection = { ids: new Set(), anchor: null, cursor: null };

function StarredRow({ chat, message, checked, onSelect, onOpen }) {
  const photo = useObjectUrl(message.attachmentType === "image" ? attachmentFile(chat, message) : null);
  const summary = isAttachmentOnly(message) ? message.attachmentName || "Attachment" : messageDisplayText(message);
  return (
    <li className="starred-item">
      {checked !== undefined && <input type="checkbox" className="selection-checkbox starred-row-check" aria-label={`Select starred message in ${chat.name} at ${message.time}`} checked={checked} readOnly onClick={onSelect} />}
      <button className="starred-row" onClick={checked === undefined ? () => onOpen(chat.id, message.id) : onSelect}>
        <span className="starred-row-heading"><strong>{chat.name}</strong><small>{formatDate(message, true)}</small>{checked === undefined && <ChevronRight size={15} />}</span>
        {photo && <img className="starred-preview" src={photo} alt="" loading="lazy" />}
        <span className="starred-summary">{message.attachmentName && <Paperclip size={13} />}{summary}</span>
        <small className="starred-meta">{message.author && message.author !== chat.name && `${message.author} · `}{message.time}</small>
      </button>
    </li>
  );
}

export default function StarredSidebar({ chats, focusSearch, onSearchFocused, onClose, onOpenMessage, onUnstar, onRequestUnstarAll, ready, busy, onImport, onDonate, onSettings }) {
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(pageSize);
  const [selection, setSelection] = useState(null);
  const menu = useRef(null);

  useEffect(() => {
    if (focusSearch) setSelection(null);
  }, [focusSearch]);

  const starred = useMemo(() => {
    const results = [];
    for (const chat of chats) {
      if (!chat.starredMessages?.length) continue;
      const marks = new Set(chat.starredMessages);
      for (const message of chat.messages) {
        const markId = messageMarkId(chat, message);
        if (marks.has(markId)) results.push({ chat, message, markId, key: `${chat.id}:${markId}` });
      }
    }
    return results.sort((a, b) =>
      (b.message.timestamp?.getTime() ?? 0) - (a.message.timestamp?.getTime() ?? 0) || b.message.id - a.message.id
    );
  }, [chats]);
  const term = query.trim().toLowerCase();
  const results = term ? starred.filter(({ chat, message }) =>
    [chat.name, message.author, messageDisplayText(message), message.attachmentName].some(value => value?.toLowerCase().includes(term))
  ) : starred;
  const selected = selection ? results.filter(({ key }) => selection.ids.has(key)) : [];

  function choose(action) {
    menu.current.hidePopover();
    action();
  }

  function unstarSelected() {
    onUnstar(selected.map(({ chat, markId }) => ({ chatId: chat.id, markId })));
    setSelection(null);
  }

  return (
    <aside className="sidebar" id="chat-library" aria-label="Starred messages">
      <div className="sidebar-tools">
        <div className="sidebar-title starred-title">
          <IconButton label="Back to chat list" onClick={onClose}><ArrowLeft size={20} /></IconButton>
          <h1>Starred messages</h1>
          <div className="sidebar-header-actions"><DonateCoin onClick={onDonate} />
            <LibraryMenuButton label="Starred message actions" target="starred-options" />
            <ImportChatButton onClick={onImport} disabled={!ready || busy} busy={busy} />
          </div>
        </div>
        {selection ? <div className="chat-selection-bar">
          <IconButton label="Exit starred selection" onClick={() => setSelection(null)}><X size={19} /></IconButton>
          <span role="status">{selected.length.toLocaleString()} selected</span>
        </div> : <SearchField value={query} onChange={value => { setQuery(value); setLimit(pageSize); }} label="Find a starred message" focusRequested={focusSearch} onSearchFocused={onSearchFocused} shortcut="Control+Alt+Shift+S"><Search size={16} /></SearchField>}
      </div>
      <div className="sidebar-results starred-results">
        {results.length ? (
          <ul className="chat-rows">
            {results.slice(0, limit).map(({ chat, message, key }) => <StarredRow chat={chat} message={message} key={key} onOpen={onOpenMessage}
              checked={selection ? selection.ids.has(key) : undefined}
              onSelect={event => setSelection(current => changeSelection(current, key, event.shiftKey, results.map(entry => entry.key)) || emptySelection)} />)}
          </ul>
        ) : <div className="sidebar-empty"><Star size={21} /><strong>{term ? "No matching starred messages" : "No starred messages yet"}</strong></div>}
        {limit < results.length && <button className="button secondary show-more" onClick={() => setLimit(limit + pageSize)}>Show more</button>}
      </div>
      <div id="starred-options" className="chat-actions sidebar-options" ref={menu} popover="auto" role="group" aria-label="Starred message actions">
        {selection ? <button disabled={!selected.length} onClick={() => choose(unstarSelected)}><StarOff size={16} /> Unstar selected</button> : (
          <button disabled={!results.length} onClick={() => choose(() => setSelection(emptySelection))}><SquareCheck size={16} /> Select starred messages</button>
        )}
        <button className="danger" disabled={!starred.length} onClick={() => choose(onRequestUnstarAll)}><StarOff size={16} /> Unstar all</button>
        <button className="mobile-settings-option" onClick={() => choose(onSettings)}><Settings size={16} /> Settings</button>
      </div>
    </aside>
  );
}
