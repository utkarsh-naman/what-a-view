import { buildMediaMap, parseWhatsAppText } from "./parser.js";
import { messageMarkId } from "./messageActions.js";

let database;

function openDatabase() {
  if (!database) {
    database = new Promise((resolve, reject) => {
      // Keep the existing storage name so saved chats survive the WhatsZip rename.
      const request = indexedDB.open("what-a-view", 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore("chats", { keyPath: "id" });
        request.result.createObjectStore("preferences");
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  return database;
}

export async function readLibrary() {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(["chats", "preferences"]);
    const chats = transaction.objectStore("chats").getAll();
    const preferences = transaction.objectStore("preferences").get("workspace");
    transaction.oncomplete = () => resolve({ chats: chats.result, preferences: preferences.result });
    transaction.onabort = () => reject(transaction.error);
  });
}

async function save(store, value, key) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(store, "readwrite");
    const records = transaction.objectStore(store);
    if (key === undefined) records.put(value);
    else records.put(value, key);
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
  });
}

export const saveChat = (chat) => save("chats", chat);
export const savePreferences = (preferences) => save("preferences", preferences, "workspace");

export function removeChatPreferences(workspace, ids, deleting) {
  if (!workspace?.chats) return workspace;
  const chats = { ...workspace.chats };
  let changed = false;
  for (const id of ids) {
    const chat = chats[id];
    if (!chat) continue;
    if (deleting) {
      delete chats[id];
      changed = true;
    } else if (chat.starredMessages || chat.pinnedMessages) {
      const { starredMessages, pinnedMessages, ...remaining } = chat;
      chats[id] = remaining;
      changed = true;
    }
  }
  return changed ? { ...workspace, chats } : workspace;
}

export async function saveChatRemoval(ids, cleared) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(["chats", "preferences"], "readwrite");
    const chats = transaction.objectStore("chats");
    if (cleared) for (const chat of cleared) chats.put(chat);
    else for (const id of ids) chats.delete(id);
    const preferences = transaction.objectStore("preferences");
    const request = preferences.get("workspace");
    request.onsuccess = () => {
      const updated = removeChatPreferences(request.result, ids, !cleared);
      if (updated !== request.result) preferences.put(updated, "workspace");
    };
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
  });
}

export function clearChatExport(chat) {
  return {
    id: chat.id,
    title: chat.title,
    importedAt: chat.importedAt,
    revision: (chat.revision || 0) + 1,
    sourceName: "",
    participants: [],
    messages: [],
    mediaMap: new Map()
  };
}

const isText = (name) => /\.txt$/i.test(name);
const isZip = (name) => /\.zip$/i.test(name);
const isTranscript = (name) => /^(?:_?chat\.txt$|whatsapp chat(?: with | - ))/i.test(name);
const fileName = (path) => path.split("/").at(-1);

const mediaTypes = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp",
  gif: "image/gif", bmp: "image/bmp", heic: "image/heic", heif: "image/heif",
  mp4: "video/mp4", webm: "video/webm", mov: "video/quicktime", m4v: "video/mp4",
  mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", ogg: "audio/ogg",
  opus: "audio/ogg", wav: "audio/wav", amr: "audio/amr", pdf: "application/pdf",
  txt: "text/plain"
};

function chatTitle(sourceName, transcriptName, participants) {
  const base = (isTranscript(transcriptName) && isZip(sourceName) ? sourceName : transcriptName)
    .replace(/\.[^.]+$/, "")
    .replace(/^whatsapp chat(?: with | - )/i, "")
    .replace(/_/g, " ")
    .trim();
  return /^\s*(?:whatsapp|chat)?\s*$/i.test(base)
    ? participants.slice(0, 3).join(", ") || "WhatsApp chat"
    : base;
}

export async function importChat(source, looseMedia = []) {
  let transcriptName = source.name;
  let parsed;
  let media = looseMedia;

  if (isZip(source.name)) {
    const { default: JSZip } = await import("jszip");
    const archive = await JSZip.loadAsync(source);
    const entries = Object.values(archive.files).filter(entry =>
      !entry.dir && !entry.name.startsWith("__MACOSX/") && !fileName(entry.name).startsWith("._")
    );
    const candidates = entries.filter(entry => isText(entry.name));
    candidates.sort((a, b) => Number(isTranscript(fileName(b.name))) - Number(isTranscript(fileName(a.name))));
    if (!candidates.length) throw new Error("No .txt chat export was found in this ZIP.");

    for (const candidate of candidates) {
      const result = parseWhatsAppText(await candidate.async("string"));
      if (!result.messages.length) continue;
      parsed = result;
      transcriptName = fileName(candidate.name);
      media = await Promise.all(entries.filter(entry => entry !== candidate).map(async entry => {
        const name = fileName(entry.name);
        const type = mediaTypes[name.split(".").pop()?.toLowerCase()] || "application/octet-stream";
        return new File([await entry.async("uint8array")], name, { type });
      }));
      break;
    }
  } else {
    parsed = parseWhatsAppText(await source.text());
  }

  if (!parsed?.messages.length) throw new Error("No WhatsApp messages were found in this export.");
  const id = Array.from(crypto.getRandomValues(new Uint32Array(4)), part => part.toString(16).padStart(8, "0")).join("");
  return {
    ...parsed,
    id,
    title: chatTitle(source.name, transcriptName, parsed.participants),
    mediaMap: buildMediaMap(media),
    sourceName: source.name,
    importedAt: Date.now()
  };
}

function messageKey({ timestamp, date, time, author, text }) {
  return JSON.stringify([timestamp?.getTime() ?? [date, time], author, text]);
}

export function updateChatExport(current, incoming, mode) {
  const revision = (current.revision || 0) + 1;
  if (mode === "replace" || !current.messages.length) {
    return { ...incoming, id: current.id, title: current.title, revision };
  }

  const existingCounts = new Map();
  for (const message of current.messages) {
    const key = messageKey(message);
    existingCounts.set(key, (existingCounts.get(key) || 0) + 1);
  }

  const additions = incoming.messages.filter(message => {
    const key = messageKey(message);
    const remaining = existingCounts.get(key) || 0;
    if (!remaining) return true;
    existingCounts.set(key, remaining - 1);
    return false;
  });
  if (!additions.length) return current;

  // A stable sort keeps existing messages before new messages at the same timestamp.
  const messages = [
    ...current.messages.map(message => ({ ...message, markId: messageMarkId(current, message) })),
    ...additions.map(message => ({ ...message, markId: `${revision}:${message.id}`, mediaSource: incoming.id }))
  ].sort((a, b) => (a.timestamp?.getTime() ?? Infinity) - (b.timestamp?.getTime() ?? Infinity))
    .map((message, id) => ({ ...message, id }));

  return {
    ...current,
    revision,
    messages,
    participants: [...new Set([...current.participants, ...incoming.participants])],
    sources: [...(current.sources || [current.sourceName]), incoming.sourceName],
    mediaBySource: { ...current.mediaBySource, [incoming.id]: incoming.mediaMap }
  };
}
