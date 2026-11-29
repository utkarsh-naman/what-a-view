import React, { useMemo, useState } from "react";
import { ArrowLeft, ChevronRight, Paperclip, Search, SquareCheck, Star } from "lucide-react";
import { formatDate } from "./ChatContent";
import { IconButton, SearchField, useObjectUrl } from "./Controls";
import { attachmentFile, isAttachmentOnly, messageDisplayText, messageMarkId } from "./messageActions";

const pageSize = 40;

function StarredRow({ chat, message, onOpen }) {
  const photo = useObjectUrl(message.attachmentType === "image" ? attachmentFile(chat, message) : null);
  const summary = isAttachmentOnly(message) ? message.attachmentName || "Attachment" : messageDisplayText(message);
  return (
    <li>
      <button className="starred-row" onClick={() => onOpen(chat.id, message.id)}>
        <span className="starred-row-heading"><strong>{chat.name}</strong><small>{formatDate(message, true)}</small><ChevronRight size={15} /></span>
        {photo && <img className="starred-preview" src={photo} alt="" loading="lazy" />}
        <span className="starred-summary">{message.attachmentName && <Paperclip size={13} />}{summary}</span>
        <small className="starred-meta">{message.author && message.author !== chat.name && `${message.author} · `}{message.time}</small>
      </button>
    </li>
  );
}

export default function StarredSidebar({ chats, onClose, onSelectChats, onOpenMessage }) {
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(pageSize);
  const starred = useMemo(() => {
    const results = [];
    for (const chat of chats) {
      if (!chat.starredMessages?.length) continue;
      const marks = new Set(chat.starredMessages);
      for (const message of chat.messages) {
        const key = messageMarkId(chat, message);
        if (marks.has(key)) results.push({ chat, message, key: `${chat.id}:${key}` });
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

  return (
    <aside className="sidebar" id="chat-library" aria-label="Starred messages">
      <div className="sidebar-tools">
        <div className="sidebar-title starred-title">
          <IconButton label="Back to chat list" onClick={onClose}><ArrowLeft size={20} /></IconButton>
          <h1>Starred messages</h1>
          <IconButton label="Select chats" disabled={!chats.length} onClick={onSelectChats}><SquareCheck size={19} /></IconButton>
        </div>
        <SearchField value={query} onChange={value => { setQuery(value); setLimit(pageSize); }} label="Find a starred message"><Search size={16} /></SearchField>
      </div>
      <div className="sidebar-results starred-results">
        {results.length ? (
          <ul className="chat-rows">
            {results.slice(0, limit).map(({ chat, message, key }) => <StarredRow chat={chat} message={message} key={key} onOpen={onOpenMessage} />)}
          </ul>
        ) : <div className="sidebar-empty"><Star size={21} /><strong>{term ? "No matching starred messages" : "No starred messages yet"}</strong></div>}
        {limit < results.length && <button className="button secondary show-more" onClick={() => setLimit(limit + pageSize)}>Show more</button>}
      </div>
    </aside>
  );
}
