import React, { useMemo, useState } from "react";
import { ArrowDownToLine, ArrowLeft, ArrowUpRight, ChevronRight, FileText, Image, Link2, Paperclip, Pencil, Pin, Search, Star, X } from "lucide-react";
import { Attachment, extractLinks, formatDate, messageDisplayText } from "./ChatContent";
import { Avatar, IconButton, SearchField, useObjectUrl } from "./Controls";
import { messageMarkId } from "./messageActions";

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

function MessageResults({ chat, messages, onJump, countLabel }) {
  const [limit, setLimit] = useState(pageSize);
  return (
    <div className="search-results">
      {countLabel && <p className="result-count">{messages.length.toLocaleString()} {messages.length === 1 ? "match" : "matches"}</p>}
      {messages.slice(0, limit).map(message => <button className="search-result" key={message.id} onClick={() => onJump(message.id)}>
        <span><strong>{message.author || chat.name}</strong><small>{formatDate(message, true)}</small></span>
        <span>{messageDisplayText(message) || message.attachmentName}</span>
      </button>)}
      {limit < messages.length && <button className="button secondary show-more" onClick={() => setLimit(limit + pageSize)}>Show more</button>}
    </div>
  );
}

function MarkedMessages({ chat, view, onJump }) {
  const pinned = view === "pinned";
  const marks = new Set(pinned ? chat.pinnedMessages : chat.starredMessages);
  const messages = chat.messages.filter(message => marks.has(messageMarkId(chat, message))).reverse();
  return <div className="contact-scroll">
    {messages.length ? <MessageResults chat={chat} messages={messages} onJump={onJump} /> : (
      <PanelEmpty icon={pinned ? Pin : Star} title={`No ${view} messages`} />
    )}
  </div>;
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

function SearchMessages({ chat, onJump }) {
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const results = useMemo(() => term ? chat.messages.filter(message =>
    [message.author, messageDisplayText(message), message.attachmentName].some(value => value?.toLowerCase().includes(term))
  ).reverse() : [], [chat.messages, term]);

  return (
    <>
      <div className="details-search">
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

export default function ChatDetails({ chat, view, onView, onEdit, onProfilePhoto, onPreview, onJump }) {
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
        <SearchMessages chat={chat} onJump={onJump} />
      ) : view === "starred" || view === "pinned" ? <MarkedMessages key={view} chat={chat} view={view} onJump={onJump} /> : (
        <Collections key={view} view={view} entries={collectionsData[view]} chat={chat} onView={onView} onPreview={onPreview} />
      )}
    </aside>
  );
}
