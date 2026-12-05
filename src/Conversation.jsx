import React, { useEffect, useRef, useState } from "react";
import { Archive, ArrowLeft, ArrowLeftRight, ChevronDown, FilePlus2, FileText, FolderSync, Info, LockKeyhole, MoreVertical, Paperclip, Pin, Search, Star, X } from "lucide-react";
import { Virtuoso } from "react-virtuoso";
import { formatDate, MessageBubble } from "./ChatContent";
import { Avatar, ChatRemovalActions, IconButton, useObjectUrl } from "./Controls";
import { changeSelection, copyMessage, messageMarkId } from "./messageActions";
import { MessageMenu, SelectionToolbar } from "./MessageTools";
import PinnedBanner from "./PinnedBanner";

function DateDivider({ message, onCalendar }) {
  const label = formatDate(message);
  return <div className="date-divider">{message.timestamp ? (
    <button type="button" aria-label={`Go to date, ${label}`} onClick={() => onCalendar(message.timestamp)}><time>{label}</time></button>
  ) : <time>{label}</time>}</div>;
}

function ListEdge() {
  return <div className="conversation-space" />;
}

const listComponents = { Header: ListEdge, Footer: ListEdge };
const renderAhead = { top: 650, bottom: 350 };
const dayKey = (message) => message?.timestamp?.toDateString() || message?.date;

export default function Conversation({ chat, pinnedMessages, details, onDetails, onClose, onPreview, onSender, onZip, onRemove, onMark, onDownload, onFeedback, onCalendar, onJump, busy, jump }) {
  const photoUrl = useObjectUrl(chat.photo);
  const list = useRef(null);
  const menu = useRef(null);
  const pane = useRef(null);
  const messagePopup = useRef(null);
  const [menuMessage, setMenuMessage] = useState(null);
  const [selection, setSelection] = useState(null);
  const messages = chat.messages;
  const starred = new Set(chat.starredMessages);
  const pinned = new Set(chat.pinnedMessages);
  const selectedMessages = selection ? Array.from(selection.ids).sort((a, b) => a - b).map(index => messages[index]) : [];
  const selectedKeys = selectedMessages.map(message => messageMarkId(chat, message));
  const menuKey = menuMessage && messageMarkId(chat, menuMessage);

  useEffect(() => {
    if (jump) list.current?.scrollToIndex({ index: jump.id, align: jump.align || "center", behavior: "auto" });
  }, [jump]);

  function selectAction(action) {
    menu.current.hidePopover();
    action();
  }

  function showMessageMenu(event, message, point = false) {
    event.preventDefault();
    setMenuMessage(message);
    const anchor = event.currentTarget.getBoundingClientRect();
    const x = point ? event.clientX : anchor.right;
    const y = point ? event.clientY : anchor.bottom;
    const popup = messagePopup.current;
    popup.style.left = `${Math.max(8, Math.min(x - 172, window.innerWidth - 180))}px`;
    popup.style.top = `${Math.max(8, Math.min(y + 4, window.innerHeight - 212))}px`;
    if (!popup.matches(":popover-open")) popup.showPopover();
    popup.querySelector("button").focus({ preventScroll: true });
  }

  function selectMessage(index, extend) {
    setSelection(current => changeSelection(current, index, extend));
  }

  function onSelectionKeyDown(event) {
    if (!selection) return;
    if (event.key === "Escape") {
      event.preventDefault();
      setSelection(null);
      return;
    }
    if (!event.shiftKey || (event.key !== "ArrowDown" && event.key !== "ArrowUp")) return;
    event.preventDefault();
    const next = Math.max(0, Math.min(messages.length - 1, selection.cursor + (event.key === "ArrowDown" ? 1 : -1)));
    selectMessage(next, true);
    list.current?.scrollIntoView({ index: next });
  }

  async function messageAction(action) {
    if (!menuMessage) return;
    messagePopup.current.hidePopover();
    if (action === "select") {
      selectMessage(menuMessage.id, false);
      pane.current.focus({ preventScroll: true });
    } else if (action === "download") onDownload([menuMessage]);
    else if (action === "star" || action === "pin") onMark(action, [menuKey]);
    else if (action === "copy") {
      try {
        onFeedback(await copyMessage(chat, menuMessage));
      } catch {
        onFeedback("Couldn’t copy this item to the clipboard.", true);
      }
    }
  }

  return (
    <main className={`conversation${selection ? " selecting" : ""}${pinnedMessages.length ? " has-pins" : ""}`} aria-label={`Conversation with ${chat.name}`} ref={pane} tabIndex={-1} onKeyDown={onSelectionKeyDown}>
      <header className="conversation-header">
        <IconButton className="mobile-back" label="Back to chats" onClick={onClose}><ArrowLeft size={19} /></IconButton>
        <button className="conversation-contact" onClick={() => onDetails(details === "info" ? null : "info")} aria-label={`Contact info for ${chat.name}`} aria-expanded={Boolean(details)}>
          <Avatar name={chat.name} photoUrl={photoUrl} />
          <span><strong>{chat.name}</strong><small>{messages.length.toLocaleString()} {messages.length === 1 ? "message" : "messages"}</small></span>
        </button>
        <div className="conversation-actions">
          <IconButton label="Search messages" aria-keyshortcuts="Control+Alt+S" aria-pressed={details === "search"} onClick={() => onDetails(details === "search" ? null : "search")}><Search size={19} /></IconButton>
          <IconButton label="Chat options" popovertarget="conversation-options" onClick={event => {
            const anchor = event.currentTarget.getBoundingClientRect();
            menu.current.style.top = `${anchor.bottom + 4}px`;
            menu.current.style.right = `${Math.max(8, window.innerWidth - anchor.right)}px`;
          }}><MoreVertical size={20} /></IconButton>
          <div id="conversation-options" className="chat-actions conversation-menu" ref={menu} popover="auto" role="group" aria-label="Chat options">
            <button onClick={() => selectAction(() => onDetails("info"))}><Info size={17} /> Contact info</button>
            <button onClick={() => selectAction(() => onDetails("media"))}><Paperclip size={17} /> Media, links and docs</button>
            <button onClick={() => selectAction(() => onDetails("starred"))}><Star size={17} /> Starred messages</button>
            <button onClick={() => selectAction(() => onDetails("pinned"))}><Pin size={17} /> Pinned messages</button>
            {chat.participants.length > 1 && <button onClick={() => selectAction(onSender)} title={`Currently viewing as ${chat.sender}`}><ArrowLeftRight size={17} /> Switch point of view</button>}
            <hr />
            <button disabled={busy} onClick={() => selectAction(() => onZip("replace"))}><FolderSync size={17} /> Replace chat</button>
            <button disabled={busy} onClick={() => selectAction(() => onZip("extend"))}><FilePlus2 size={17} /> Extend chat</button>
            <button className="desktop-action" onClick={() => selectAction(onClose)}><X size={17} /> Close chat</button>
            <hr />
            <ChatRemovalActions disabled={busy} onAction={action => selectAction(() => onRemove(action))} />
          </div>
        </div>
      </header>

      <PinnedBanner messages={pinnedMessages} jump={jump} onJump={onJump} />
      <div className="chat-canvas">
        {messages.length ? <Virtuoso
          ref={list}
          className="message-list"
          data={messages}
          components={listComponents}
          defaultItemHeight={38}
          increaseViewportBy={renderAhead}
          computeItemKey={(_, message) => message.id}
          initialTopMostItemIndex={jump ? { index: jump.id, align: jump.align || "center" } : { index: messages.length - 1, align: "end" }}
          alignToBottom
          itemContent={(index, message) => {
            const key = messageMarkId(chat, message);
            const selected = selection?.ids.has(index) || false;
            return <>
              {dayKey(message) !== dayKey(messages[index - 1]) && <DateDivider message={message} onCalendar={onCalendar} />}
              <div className={`message-item${selected ? " selected-message" : ""}`} onClickCapture={event => {
                if (event.target.closest(".message-check, .message-action-trigger")) return;
                if (!selection && !event.ctrlKey && !event.metaKey && !event.shiftKey) return;
                event.preventDefault();
                event.stopPropagation();
                selectMessage(index, event.shiftKey);
                pane.current.focus({ preventScroll: true });
              }} onContextMenu={event => { if (!selection) showMessageMenu(event, message, true); }}>
                {selection && <input className="message-check" type="checkbox" aria-label={`Select message ${index + 1}`} checked={selected} readOnly onClick={event => selectMessage(index, event.shiftKey)} />}
                <MessageBubble message={message} own={Boolean(message.author) && message.author === chat.sender} isTarget={message.id === jump?.id} chat={chat} onPreview={onPreview}
                  starred={starred.has(key)} pinned={pinned.has(key)} actions={!selection && <IconButton className="message-action-trigger" label="Message options" aria-haspopup="true" onClick={event => showMessageMenu(event, message)}><ChevronDown size={16} /></IconButton>} />
              </div>
            </>;
          }}
        /> : <p className="conversation-empty">No messages</p>}
      </div>

      {selection ? <SelectionToolbar count={selection.ids.size} allStarred={selectedKeys.every(key => starred.has(key))} onClose={() => setSelection(null)}
        onStar={() => onMark("star", selectedKeys)} onDownload={() => onDownload(selectedMessages)} /> : <footer className="conversation-status">
        {chat.sourceName && <span title={(chat.sources || [chat.sourceName]).join(", ")}>{chat.archived ? <Archive size={14} /> : <FileText size={14} />}<span>{chat.sources ? `${chat.sources.length} source files` : chat.sourceName}</span></span>}
        <span><LockKeyhole size={13} /> Read-only</span>
      </footer>}
      <MessageMenu popup={messagePopup} starred={starred.has(menuKey)} pinned={pinned.has(menuKey)} onAction={messageAction} />
    </main>
  );
}
