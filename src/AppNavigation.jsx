import React from "react";
import { MoreVertical, Settings } from "lucide-react";
import { IconButton, positionSidebarMenu } from "./Controls";
import chatIcon from "./assets/bottom-navbar/whatszip-bar-chat.svg";
import donateIcon from "./assets/bottom-navbar/whatszip-bar-donate.svg";
import archiveIcon from "./assets/sidebar/whatszip-side-bar-archive.svg";
import selectedArchiveIcon from "./assets/sidebar/whatszip-bar-archive-selected.svg";
import selectedChatIcon from "./assets/sidebar/whatszip-bar-chat-selected.svg";
import mediaIcon from "./assets/sidebar/whatszip-side-bar-media.svg";
import selectedMediaIcon from "./assets/sidebar/whatszip-side-bar-media-selected.svg";
import importIcon from "./assets/whatszip-new-chat-icon.svg";
import coin from "./assets/only-coin.svg";

export function LibraryMenuButton({ label, target = "sidebar-options", className }) {
  return <IconButton label={label} className={className} popovertarget={target} onClick={event => {
    positionSidebarMenu(event.currentTarget.popoverTargetElement, event.currentTarget);
  }}><MoreVertical size={20} /></IconButton>;
}

export function ImportChatButton({ onClick, disabled, busy }) {
  return <IconButton label={busy ? "Importing chat…" : "Import chat"} className="import-chat-icon" onClick={onClick} disabled={disabled}
    aria-keyshortcuts="Control+Alt+N"><img src={importIcon} alt="" /></IconButton>;
}

export function DonateCoin({ onClick }) {
  return <IconButton label="Donate" className="donate-coin" onClick={onClick}><img src={coin} alt="" /></IconButton>;
}

export function DesktopRail({ active, onChats, onArchive, onMedia, onDonate, onSettings }) {
  return <nav className="desktop-rail" aria-label="Workspace navigation">
    <IconButton label="Chats" aria-current={active === "chats" ? "page" : undefined} onClick={onChats}>
      <img className={active === "chats" ? "rail-chat-selected" : "rail-chat"} src={active === "chats" ? selectedChatIcon : chatIcon} alt="" />
    </IconButton>
    <IconButton label="Archived chats" aria-current={active === "archive" ? "page" : undefined} onClick={onArchive}>
      <img className={active === "archive" ? "rail-archive-selected" : "rail-archive"} src={active === "archive" ? selectedArchiveIcon : archiveIcon} alt="" />
    </IconButton>
    <IconButton label="Media from all chats" aria-expanded={active === "media"} aria-haspopup="dialog" onClick={onMedia}>
      <img className="rail-media" src={active === "media" ? selectedMediaIcon : mediaIcon} alt="" />
    </IconButton>
    <IconButton label="Donate" aria-current={active === "donate" ? "page" : undefined} onClick={onDonate}><img src={donateIcon} alt="" /></IconButton>
    <IconButton label="Settings" className="rail-settings" aria-expanded={active === "settings"} aria-haspopup="dialog" onClick={onSettings}><Settings size={21} /></IconButton>
  </nav>;
}

export function MobileNav({ donating, onChats, onDonate }) {
  return <nav className="mobile-nav" aria-label="Workspace navigation">
    <button type="button" aria-current={!donating ? "page" : undefined} onClick={onChats}><span><img src={chatIcon} alt="" /></span>Chats</button>
    <button type="button" aria-current={donating ? "page" : undefined} onClick={onDonate}><span><img src={donateIcon} alt="" /></span>Donate</button>
  </nav>;
}
