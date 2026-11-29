import React, { useEffect, useRef } from "react";
import { Archive, ArrowLeft, ArrowLeftRight, FilePlus2, FileText, FolderSync, Info, LockKeyhole, MoreVertical, Paperclip, Search, X } from "lucide-react";
import { Virtuoso } from "react-virtuoso";
import { formatDate, MessageBubble } from "./ChatContent";
import { Avatar, ChatRemovalActions, IconButton, useObjectUrl } from "./Controls";

function DateDivider({ date }) {
  return <div className="date-divider"><time>{date}</time></div>;
}

function ListEdge() {
  return <div className="conversation-space" />;
}

const listComponents = { Header: ListEdge, Footer: ListEdge };
const dayKey = (message) => message?.timestamp?.toDateString() || message?.date;

export default function Conversation({ chat, details, onDetails, onClose, onPreview, onSender, onZip, onRemove, busy, jump }) {
  const photoUrl = useObjectUrl(chat.photo);
  const list = useRef(null);
  const menu = useRef(null);
  const messages = chat.messages;
  useEffect(() => {
    if (jump) list.current?.scrollToIndex({ index: jump.id, align: "center", behavior: "auto" });
  }, [jump]);

  function selectAction(action) {
    menu.current.hidePopover();
    action();
  }

  return (
    <main className="conversation" aria-label={`Conversation with ${chat.name}`}>
      <header className="conversation-header">
        <IconButton className="mobile-back" label="Back to chats" onClick={onClose}><ArrowLeft size={19} /></IconButton>
        <button className="conversation-contact" onClick={() => onDetails(details === "info" ? null : "info")} aria-label={`Contact info for ${chat.name}`} aria-expanded={Boolean(details)}>
          <Avatar name={chat.name} photoUrl={photoUrl} />
          <span><strong>{chat.name}</strong><small>{messages.length.toLocaleString()} {messages.length === 1 ? "message" : "messages"}</small></span>
        </button>
        <div className="conversation-actions">
          <IconButton label="Search messages" aria-pressed={details === "search"} onClick={() => onDetails(details === "search" ? null : "search")}><Search size={19} /></IconButton>
          <IconButton label="Chat options" popovertarget="conversation-options" onClick={event => {
            const anchor = event.currentTarget.getBoundingClientRect();
            menu.current.style.top = `${anchor.bottom + 4}px`;
            menu.current.style.right = `${Math.max(8, window.innerWidth - anchor.right)}px`;
          }}><MoreVertical size={20} /></IconButton>
          <div id="conversation-options" className="chat-actions conversation-menu" ref={menu} popover="auto" role="group" aria-label="Chat options">
            <button onClick={() => selectAction(() => onDetails("info"))}><Info size={17} /> Contact info</button>
            <button onClick={() => selectAction(() => onDetails("media"))}><Paperclip size={17} /> Media, links and docs</button>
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

      <div className="chat-canvas">
        {messages.length ? <Virtuoso
          ref={list}
          className="message-list"
          data={messages}
          components={listComponents}
          computeItemKey={(_, message) => message.id}
          initialTopMostItemIndex={{ index: messages.length - 1, align: "end" }}
          alignToBottom
          itemContent={(index, message) => (
            <>
              {dayKey(message) !== dayKey(messages[index - 1]) && <DateDivider date={formatDate(message)} />}
              <MessageBubble message={message} own={Boolean(message.author) && message.author === chat.sender} isTarget={message.id === jump?.id} chat={chat} onPreview={onPreview} />
            </>
          )}
        /> : <p className="conversation-empty">No messages</p>}
      </div>

      <footer className="conversation-status">
        {chat.sourceName && <span title={(chat.sources || [chat.sourceName]).join(", ")}>{chat.archived ? <Archive size={14} /> : <FileText size={14} />}<span>{chat.sources ? `${chat.sources.length} source files` : chat.sourceName}</span></span>}
        <span><LockKeyhole size={13} /> Read-only</span>
      </footer>
    </main>
  );
}
