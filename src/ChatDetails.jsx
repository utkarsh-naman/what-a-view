import React, { useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowDownToLine, ArrowLeft, ArrowUpRight, CalendarDays, ChevronRight, FileText, Image, Link2, Paperclip, Pencil, Pin, PinOff, Search, SquareCheck, Star, X } from "lucide-react";
import { Attachment, extractLinks, formatDate, messageDisplayText } from "./ChatContent";
import { Avatar, IconButton, SearchField, useObjectUrl } from "./Controls";
import { messageMarkId, messageSummary } from "./messageActions";

const collections = [
  { id: "media", label: "Media", icon: Image },
  { id: "links", label: "Links", icon: Link2 },
  { id: "docs", label: "Docs", icon: FileText }
];
const pageSize = 36;

function useCollections(messages) {
  return useMemo(() => {
    const media = [];
    const links = [];
    const docs = [];
    for (let index = messages.length - 1; index >= 0; index--) {
      const message = messages[index];
      if (["image", "video", "audio"].includes(message.attachmentType)) media.push(message);
      else if (message.attachmentName) docs.push(message);
      for (const link of extractLinks(message.text)) links.push({ ...link, message });
    }
    return { media, links, docs };
  }, [messages]);
}

function PanelEmpty({ icon: Icon, title, children }) {
  return <div className="panel-empty"><Icon size={23} /><strong>{title}</strong>{children && <p>{children}</p>}</div>;
}

function matchesMessage(message, term) {
  return [message.author, messageDisplayText(message), message.attachmentName].some(value => value?.toLowerCase().includes(term));
}

function MessageResult({ chat, message, onClick, selected, pinned, summary = messageDisplayText(message) || message.attachmentName }) {
  return <button type="button" className="search-result" onClick={onClick} aria-pressed={selected}>
    <span><strong>{message.author || chat.name}</strong><small>{pinned && <Pin size={12} role="img" aria-label="Pinned" />}{formatDate(message, true)}</small></span>
    <span>{summary}</span>
  </button>;
}

function MessageResults({ chat, messages, onJump, countLabel }) {
  const [limit, setLimit] = useState(pageSize);
  return (
    <div className="search-results">
      {countLabel && <p className="result-count">{messages.length.toLocaleString()} {messages.length === 1 ? "match" : "matches"}</p>}
      {messages.slice(0, limit).map(message => <MessageResult key={message.id} chat={chat} message={message} onClick={() => onJump(message.id)} />)}
      {limit < messages.length && <button className="button secondary show-more" onClick={() => setLimit(limit + pageSize)}>Show more</button>}
    </div>
  );
}

function StarredMessages({ chat, onJump }) {
  const marks = new Set(chat.starredMessages);
  const messages = chat.messages.filter(message => marks.has(messageMarkId(chat, message))).reverse();
  return <div className="contact-scroll">
    {messages.length ? <MessageResults chat={chat} messages={messages} onJump={onJump} /> : (
      <PanelEmpty icon={Star} title="No starred messages" />
    )}
  </div>;
}

function PinnedMessages({ chat, messages, onJump, onSetPins }) {
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [limit, setLimit] = useState(pageSize);
  const [selection, setSelection] = useState(null);
  const selectAll = useRef(null);
  const term = query.trim().toLowerCase();
  const results = useMemo(() => {
    const source = showAll ? [...chat.messages].reverse() : messages;
    return term ? source.filter(message => matchesMessage(message, term)) : source;
  }, [showAll, chat.messages, messages, term]);
  const pinned = useMemo(() => new Set(messages.map(message => message.id)), [messages]);
  const selecting = selection !== null;
  const selected = selection?.size ? results.filter(message => selection.has(message.id)) : [];
  const allSelected = selected.length > 0 && selected.length === results.length;
  const partlySelected = selected.length > 0 && !allSelected;

  useLayoutEffect(() => {
    if (selectAll.current) selectAll.current.indeterminate = partlySelected;
  }, [partlySelected, selecting]);

  function resetResults() {
    setLimit(pageSize);
    if (selecting) setSelection(new Set());
  }

  function toggleSelection(id) {
    setSelection(previous => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function setPins(value) {
    onSetPins(selected, value);
    setSelection(new Set());
  }

  return <>
    <div className="details-search"><SearchField label={showAll ? "Find a message" : "Find a pinned message"} value={query} onChange={value => { setQuery(value); resetResults(); }}><Search size={16} /></SearchField></div>
    <div className="collection-tabs pinned-scope" role="group" aria-label="Messages to show">
      <button type="button" aria-pressed={!showAll} onClick={() => { if (showAll) { setShowAll(false); resetResults(); } }}>Pinned</button>
      <button type="button" aria-pressed={showAll} onClick={() => { if (!showAll) { setShowAll(true); resetResults(); } }}>All messages</button>
    </div>
    <div className="pinned-selection-tools">
      {selecting ? <div className="chat-selection-bar">
        <IconButton label="Exit message selection" onClick={() => setSelection(null)}><X size={17} /></IconButton>
        <span role="status">{selected.length.toLocaleString()} selected</span>
        <label><input type="checkbox" className="selection-checkbox" ref={selectAll} checked={allSelected} disabled={!results.length}
          onChange={event => setSelection(event.target.checked ? new Set(results.map(message => message.id)) : new Set())} />{allSelected ? "Deselect all" : "Select all"}</label>
      </div> : <button type="button" className="button secondary compact" disabled={!results.length} onClick={() => setSelection(new Set())}><SquareCheck size={16} /> Select messages</button>}
    </div>
    <div className="contact-scroll">
      {results.length ? <div className="search-results">
        {results.slice(0, limit).map(message => <div className="pinned-result" key={message.id}>
          {selecting && <input type="checkbox" className="selection-checkbox" aria-label={`Select message ${message.id + 1}`} checked={selection.has(message.id)} onChange={() => toggleSelection(message.id)} />}
          <MessageResult chat={chat} message={message} summary={messageSummary(message)} pinned={showAll && pinned.has(message.id)}
            selected={selection?.has(message.id)} onClick={() => selecting ? toggleSelection(message.id) : onJump(message.id)} />
        </div>)}
        {limit < results.length && <button type="button" className="button secondary show-more" onClick={() => setLimit(limit + pageSize)}>Show more</button>}
      </div> : <PanelEmpty icon={term ? Search : Pin} title={term ? "No matches" : showAll ? "No messages" : "No pinned messages"} />}
    </div>
    {selecting && <div className="pinned-selection-actions" role="group" aria-label="Manage selected pins">
      <button type="button" className="button secondary compact" disabled={!selected.some(message => !pinned.has(message.id))} onClick={() => setPins(true)}><Pin size={16} /> {allSelected ? "Pin all" : "Pin selected"}</button>
      <button type="button" className="button secondary compact" disabled={!selected.some(message => pinned.has(message.id))} onClick={() => setPins(false)}><PinOff size={16} /> {allSelected ? "Unpin all" : "Unpin selected"}</button>
    </div>}
  </>;
}

function ContactInfo({ chat, collectionsData, onEdit, onProfilePhoto, onView }) {
  const photoUrl = useObjectUrl(chat.photo);
  return (
    <div className="contact-scroll">
      <section className="contact-profile">
        {photoUrl ? <button type="button" className="contact-photo-button" aria-label="View profile picture" onClick={onProfilePhoto}>
          <Avatar name={chat.name} photoUrl={photoUrl} size="hero" />
        </button> : <Avatar name={chat.name} size="hero" />}
        <h3>{chat.name}</h3>
        <button className="button secondary compact" onClick={onEdit}><Pencil size={15} /> Edit profile</button>
      </section>
      <button className="detail-action" onClick={() => onView("search")}><Search size={17} /> Search messages <ChevronRight size={16} /></button>

      <section className="contact-section">
        <h3>Shared in this chat</h3>
        <div className="collection-links">
          {collections.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => onView(id)}><Icon size={19} /><span>{label}</span><small>{collectionsData[id].length.toLocaleString()}</small></button>
          ))}
        </div>
      </section>

      {chat.sourceName && <section className="contact-section source-section">
        <h3>{chat.sources ? "Source files" : "Source file"}</h3>
        {(chat.sources || [chat.sourceName]).map((source, index) => <p key={`${index}-${source}`}><Paperclip size={16} />{source}</p>)}
        {chat.participants.length > 0 && <><h3>Participants</h3><ul>{chat.participants.map(name => <li key={name}>{name}</li>)}</ul></>}
      </section>}
    </div>
  );
}

function SearchMessages({ chat, onJump, onCalendar }) {
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const results = useMemo(() => term ? chat.messages.filter(message => matchesMessage(message, term)).reverse() : [], [chat.messages, term]);

  return (
    <>
      <div className="details-search">
        <IconButton label="Go to date" onClick={() => onCalendar()} disabled={!chat.messages.length}><CalendarDays size={20} /></IconButton>
        <SearchField label="Find a message" value={query} onChange={setQuery} autoFocus><Search size={16} /></SearchField>
      </div>
      <div className="contact-scroll" aria-live="polite">
        {!term ? <PanelEmpty icon={Search} title="Search this conversation">Search by message, sender, or filename.</PanelEmpty> : results.length ? (
          <MessageResults key={term} chat={chat} messages={results} onJump={onJump} countLabel />
        ) : <PanelEmpty icon={Search} title="No matches">Try another word or filename.</PanelEmpty>}
      </div>
    </>
  );
}

function Collections({ chat, view, entries, onView, onPreview }) {
  const [limit, setLimit] = useState(pageSize);
  const collection = collections.find(item => item.id === view);
  return (
    <>
      <div className="collection-tabs" role="group" aria-label="Shared items">
        {collections.map(({ id, label }) => <button key={id} aria-pressed={view === id} onClick={() => onView(id)}>{label}</button>)}
      </div>
      <div className="contact-scroll">
        {entries.length === 0 ? <PanelEmpty icon={collection.icon} title={`No ${view === "docs" ? "documents" : view}`} /> : (
          <div className={`collection-items collection-${view}`}>
            {entries.slice(0, limit).map(entry => view === "links" ? (
              <a key={`${entry.message.id}-${entry.index}`} className="link-entry" href={entry.url} target="_blank" rel="noreferrer">
                <span className="entry-icon"><Link2 size={18} /></span>
                <span><strong>{new URL(entry.url).hostname}</strong><small>{entry.url}</small></span><ArrowUpRight size={15} />
              </a>
            ) : (
              <div key={entry.id} className={`attachment-entry entry-${entry.attachmentType}`}>
                <Attachment message={entry} chat={chat} onPreview={onPreview} tile={view === "media"} />
              </div>
            ))}
            {limit < entries.length && <button className="button secondary show-more" onClick={() => setLimit(limit + pageSize)}><ArrowDownToLine size={16} /> Show more</button>}
          </div>
        )}
      </div>
    </>
  );
}

export default function ChatDetails({ chat, view, onView, onEdit, onProfilePhoto, onPreview, onJump, onCalendar, pinnedMessages, onSetPins }) {
  const collectionsData = useCollections(chat.messages);
  const title = { info: "Contact info", search: "Search messages", starred: "Starred messages", pinned: "Pinned messages" }[view] || "Shared items";
  return (
    <aside className="chat-details" aria-label={title}>
      <header className="details-header">
        {view !== "info" && <IconButton label="Back to contact info" onClick={() => onView("info")}><ArrowLeft size={19} /></IconButton>}
        <h2>{title}</h2>
        <IconButton label="Close details" onClick={() => onView(null)}><X size={19} /></IconButton>
      </header>
      {view === "info" ? <ContactInfo chat={chat} collectionsData={collectionsData} onEdit={onEdit} onProfilePhoto={onProfilePhoto} onView={onView} /> : view === "search" ? (
        <SearchMessages chat={chat} onJump={onJump} onCalendar={onCalendar} />
      ) : view === "pinned" ? <PinnedMessages chat={chat} messages={pinnedMessages} onJump={onJump} onSetPins={onSetPins} /> : view === "starred" ? <StarredMessages chat={chat} onJump={onJump} /> : (
        <Collections key={view} view={view} entries={collectionsData[view]} chat={chat} onView={onView} onPreview={onPreview} />
      )}
    </aside>
  );
}
