import { findMedia } from "./parser.js";

const blankMessage = /^[\s\p{Default_Ignorable_Code_Point}]*$/u;
const editedSuffix = /<This message was edited>[\s\p{Default_Ignorable_Code_Point}]*$/iu;
export const voiceCallLabel = "Voice call";
export const attachmentDragType = "application/x-whatszip-attachment";
export const downloadTypes = [
  ["photos", "Photos"], ["videos", "Videos"], ["gifs", "GIFs"], ["audio", "Audio"], ["text", "Text"], ["documents", "Documents"]
];

export function isVoiceCall(message) {
  return message && !message.isSystem && !message.attachmentType && !message.attachmentName && blankMessage.test(message.text ?? "");
}

export function messageDisplayText(message) {
  if (isVoiceCall(message)) return voiceCallLabel;
  const text = message?.text;
  return editedSuffix.test(text ?? "") ? text.replace(editedSuffix, "").replace(/[\s\p{Default_Ignorable_Code_Point}]+$/u, "") : text;
}

export function isEditedMessage(message) {
  return editedSuffix.test(message.text ?? "");
}

export function isAttachmentOnly(message) {
  if (!message.attachmentType) return false;
  const text = messageDisplayText(message);
  return (
    !text || message.attachmentType === "media" || text === message.attachmentName ||
    /^<attached:[^>]+>$/i.test(text) || /\(file attached\)$/i.test(text)
  );
}

export function messageSummary(message) {
  const text = isAttachmentOnly(message) ? "" : messageDisplayText(message);
  return text || message.attachmentName || "Attachment";
}

export function attachmentFile(chat, message) {
  const mediaMap = chat.mediaBySource?.[message.mediaSource] || chat.mediaMap;
  return findMedia(mediaMap, message.attachmentName);
}

export function messageMarkId(chat, message) {
  return message.markId ?? `${chat.revision || 0}:${message.id}`;
}

function attachmentCategory(file, type) {
  if (/\.gif$/i.test(file.name) || (type === "video" && /^GIF[-_]/i.test(file.name))) return "gifs";
  return { image: "photos", video: "videos", audio: "audio" }[type] || "documents";
}

export function getMessageContents(chat, messages) {
  return messages.map(message => {
    const file = attachmentFile(chat, message);
    return { message, file, category: file ? attachmentCategory(file, message.attachmentType) : null, text: isAttachmentOnly(message) ? "" : messageDisplayText(message) };
  });
}

function safeName(value, fallback) {
  const name = value.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-").trim().replace(/[. ]+$/, "");
  return name || fallback;
}

export async function buildDownload(chatName, contents, included, now = new Date()) {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  const usedNames = new Set();
  const transcript = [];
  for (const { message, file, category, text } of contents) {
    if (included.has("text") && text) {
      transcript.push(`${message.date}, ${message.time} - ${message.author ? `${message.author}: ` : ""}${text}`);
    }
    if (!file || !included.has(category)) continue;

    const name = safeName(file.name, "attachment");
    const extensionIndex = name.lastIndexOf(".");
    const base = extensionIndex > 0 ? name.slice(0, extensionIndex) : name;
    const extension = extensionIndex > 0 ? name.slice(extensionIndex) : "";
    let path = `${category}/${name}`;
    for (let number = 2; usedNames.has(path.toLowerCase()); number++) path = `${category}/${base} (${number})${extension}`;
    usedNames.add(path.toLowerCase());
    zip.file(path, await file.arrayBuffer());
  }
  if (transcript.length) zip.file("messages.txt", transcript.join("\n"));
  const pad = value => String(value).padStart(2, "0");
  const date = [now.getFullYear(), pad(now.getMonth() + 1), pad(now.getDate())].join("-");
  const time = [now.getHours(), now.getMinutes(), now.getSeconds()].map(pad).join("-");
  const name = `${safeName(chatName, "Chat").slice(0, 100)} ${date}_${time}.zip`;
  return { name, blob: await zip.generateAsync({ type: "blob" }) };
}

export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  // The browser may start reading the download after the click completes.
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export function dragAttachment(event, file, url) {
  const data = event.dataTransfer;
  data.effectAllowed = "copy";
  data.setData(attachmentDragType, "1");
  data.setData("text/uri-list", url);
  data.setData("DownloadURL", `${file.type || "application/octet-stream"}:${safeName(file.name, "attachment")}:${url}`);
  data.items.add(file);
}

async function pngBlob(file) {
  if (file.type === "image/png") return file;
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext("2d").drawImage(bitmap, 0, 0);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("Couldn’t copy the image.");
    return blob;
  } finally {
    bitmap.close();
  }
}

function dataLink(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export async function copyMessage(chat, message) {
  const file = attachmentFile(chat, message);
  const clipboard = navigator.clipboard;
  if (!file) {
    await clipboard.writeText(messageDisplayText(message) || message.attachmentName || "");
    return "Message copied.";
  }

  if (typeof ClipboardItem !== "undefined" && clipboard.write) {
    if (message.attachmentType === "image" && attachmentCategory(file, "image") === "photos") {
      await clipboard.write([new ClipboardItem({ "image/png": pngBlob(file) })]);
      return "Image copied.";
    }
    if (file.type && ClipboardItem.supports?.(file.type)) {
      await clipboard.write([new ClipboardItem({ [file.type]: file })]);
      return "Attachment copied.";
    }
    const customType = `web ${file.type || "application/octet-stream"}`;
    const formats = { "text/plain": dataLink(file).then(url => new Blob([url], { type: "text/plain" })) };
    if (ClipboardItem.supports?.(customType)) formats[customType] = file;
    await clipboard.write([new ClipboardItem(formats)]);
  } else {
    await clipboard.writeText(await dataLink(file));
  }
  return "Attachment copied as a data link for compatible apps.";
}

export function changeSelection(selection, item, extend, order) {
  const from = order ? order.indexOf(selection?.anchor) : selection?.anchor;
  const to = order ? order.indexOf(item) : item;
  if (extend && selection && from != null && from >= 0 && to >= 0) {
    const { anchor, base = selection.ids } = selection;
    const ids = new Set(base);
    for (let position = Math.min(from, to); position <= Math.max(from, to); position++) ids.add(order ? order[position] : position);
    return { ids, anchor, cursor: item, base };
  }
  const ids = new Set(selection?.ids);
  if (ids.has(item)) ids.delete(item);
  else ids.add(item);
  return ids.size ? { ids, anchor: item, cursor: item } : null;
}
