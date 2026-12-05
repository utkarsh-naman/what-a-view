import React, { useMemo, useRef, useState } from "react";
import { ArrowDownToLine, ArrowUpRight, FileText, Images, Link2, MessageSquare, Search, X } from "lucide-react";
import { Attachment, extractLinks, formatBytes, formatDate, MessagePreview } from "./ChatContent";
import { Dialog, IconButton, SearchField, useObjectUrl } from "./Controls";
import { attachmentFile, isAttachmentOnly, messageDisplayText } from "./messageActions";

const sections = [["media", "Media"], ["docs", "Docs"], ["links", "Links"]];
const types = [["image", "Images"], ["video", "Video"], ["audio", "Audio"]];
const pageSize = 48;

function collectEntries(chats) {
  const entries = { image: [], video: [], audio: [], docs: [], links: [] };
  for (const chat of chats) {
    for (const message of chat.messages) {
      const { attachmentType, attachmentName } = message;
      const key = `${chat.id}:${message.id}`;
      const source = { chat, message, key, time: message.timestamp?.getTime() || 0 };
      if (types.some(([type]) => type === attachmentType)) entries[attachmentType].push(source);
      else if (attachmentName) entries.docs.push(source);
      for (const link of extractLinks(message.text || "")) entries.links.push({ ...source, url: link.url, key: `${key}:${link.index}` });
    }
  }
  for (const list of Object.values(entries)) list.sort((a, b) => b.time - a.time);
  return entries;
}

function Switcher({ items, label, value, onChange, className }) {
  return <div className={className} role="group" aria-label={label}>
    {items.map(([id, name]) => <button key={id} type="button" aria-pressed={id === value} onClick={() => onChange(id)}>{name}</button>)}
  </div>;
}

function MediaTile({ entry, onJump, onPreview }) {
  const { chat, message } = entry;
  return <article className="library-tile">
    <Attachment chat={chat} message={message} tile onPreview={id => onPreview(chat.id, id)} />
    <footer><span title={chat.name}>{chat.name}</span><IconButton label={`Show in ${chat.name}`} onClick={() => onJump(chat.id, message.id)}><MessageSquare size={15} /></IconButton></footer>
  </article>;
}

function SharedRow({ entry, onJump }) {
  const { chat, message, url } = entry;
  const file = url ? null : attachmentFile(chat, message);
  const download = useObjectUrl(file);
  const text = isAttachmentOnly(message) ? "" : messageDisplayText(message) || "";
  const caption = url ? extractLinks(text).reduce((value, link) => value.replace(link.url, ""), text).trim() : text;
  return <div className="library-table-row">
    <div className="library-entry-name"><span className="library-file-icon">{url ? <Link2 size={20} /> : <FileText size={20} />}</span>
      <div>{url ? <a href={url} target="_blank" rel="noreferrer" title={url} draggable={false}>{url}</a> : <strong title={message.attachmentName}>{message.attachmentName}</strong>}
        <small>{url ? new URL(url).hostname : file ? formatBytes(file.size) : "Attachment unavailable"}</small></div>
    </div>
    <div className="library-caption" title={caption}>{caption || "—"}</div>
    <div className="library-sender"><strong>{message.author || chat.name}</strong><small>{message.author && message.author !== chat.name ? `${chat.name} · ` : ""}{formatDate(message, true)} · {message.time}</small></div>
    <div className="library-row-actions">
      {url && <a className="icon-button" aria-label="Open link" title="Open link" href={url} target="_blank" rel="noreferrer"><ArrowUpRight size={17} /></a>}
      {download && <a className="icon-button" aria-label="Download document" title="Download document" href={download} download={file.name}><ArrowDownToLine size={17} /></a>}
      <IconButton label={`Show in ${chat.name}`} onClick={() => onJump(chat.id, message.id)}><MessageSquare size={17} /></IconButton>
    </div>
  </div>;
}

export default function MediaLibrary({ chats, onClose, onJump, onPreview, previewChatId, previewId, onClosePreview, onMark }) {
  const [section, setSection] = useState("media");
  const [type, setType] = useState("image");
  const [query, setQuery] = useState("");
  const [newestFirst, setNewestFirst] = useState(true);
  const [limit, setLimit] = useState(pageSize);
  const scroller = useRef(null);
  const all = useMemo(() => collectEntries(chats), [chats]);
  const category = section === "media" ? type : section;
  const title = sections.find(([id]) => id === section)[1];
  const term = query.trim().toLowerCase();
  const entries = useMemo(() => {
    const matches = term ? all[category].filter(({ chat, message, url }) => [chat.name, message.author, message.attachmentName, messageDisplayText(message), url]
      .some(value => value?.toLowerCase().includes(term))) : all[category];
    return newestFirst ? matches : [...matches].reverse();
  }, [all, category, term, newestFirst]);
  const previewChat = previewChatId && chats.find(chat => chat.id === previewChatId);
  const previewMessage = previewChat?.messages[previewId];

  function reset(change, value) {
    setLimit(pageSize);
    scroller.current.scrollTop = 0;
    change(value);
  }

  function navigatePreview(direction) {
    const current = entries.findIndex(({ chat, message }) => chat.id === previewChatId && message.id === previewId);
    if (current < 0) return;
    for (let index = current + direction; index >= 0 && index < entries.length; index += direction) {
      const { chat, message } = entries[index];
      if (attachmentFile(chat, message)) {
        onPreview(chat.id, message.id);
        return;
      }
    }
  }

  return <>
    <Dialog label="Media from all chats" className="media-library" onClose={onClose}>
      <div className="media-library-layout">
        <header className="media-library-header">
          <h2>Shared from all chats</h2>
          <Switcher items={sections} label="Shared content" value={section} onChange={value => reset(setSection, value)} className="library-tabs" />
          <IconButton label="Close media library" onClick={onClose}><X size={20} /></IconButton>
        </header>
        <div className="media-library-tools">
          {section === "media" && <Switcher items={types} label="Media type" value={type} onChange={value => reset(setType, value)} className="library-types" />}
          <SearchField label={`Search ${title.toLowerCase()}`} value={query} onChange={value => reset(setQuery, value)}><Search size={16} /></SearchField>
          <select aria-label="Sort by date" value={newestFirst ? "newest" : "oldest"} onChange={event => reset(setNewestFirst, event.target.value === "newest")}>
            <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
          </select>
        </div>
        <div className="library-scroll" ref={scroller}>
          {entries.length ? (section === "media" ? <div className={`library-grid library-${type}`}>
            {entries.slice(0, limit).map(entry => <MediaTile key={entry.key} entry={entry} onJump={onJump} onPreview={onPreview} />)}
          </div> : <>
            <div className="library-table-row library-table-heading"><span>{section === "docs" ? "Document" : "Link"}</span><span>{section === "docs" ? "Caption" : "Message"}</span><span>Sent by</span><span /></div>
            {entries.slice(0, limit).map(entry => <SharedRow key={entry.key} entry={entry} onJump={onJump} />)}
          </>) : <div className="panel-empty"><Images size={24} /><strong>{term ? "No matches" : "Nothing shared here yet"}</strong></div>}
          {limit < entries.length && <button type="button" className="button secondary library-show-more" onClick={() => setLimit(limit + pageSize)}>Show more</button>}
        </div>
      </div>
    </Dialog>
    {previewMessage && <MessagePreview chat={previewChat} message={previewMessage} onMark={onMark} onClose={onClosePreview} onNavigateMedia={navigatePreview} />}
  </>;
}
