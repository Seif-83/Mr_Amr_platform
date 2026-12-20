import { ref, get, set, update } from 'firebase/database';
import { db } from './firebase';
import type { Lesson } from './types';

/**
 * Heavy files (PDFs / videos) used to be stored as huge base64 strings *inside*
 * `platform_content`, which meant EVERY visitor downloaded ALL of them on EVERY page.
 *
 * Now each heavy file lives in its own node  `lesson_assets/<id>`  and the lesson only keeps
 * a tiny reference like  `asset:<id>`.  The file is downloaded only when somebody opens it,
 * then cached in memory + IndexedDB so the second open is instant.
 */

export const ASSETS_PATH = 'lesson_assets';
const PREFIX = 'asset:';
// Firebase Realtime DB refuses a single string value above ~10MB.
const MAX_ASSET_CHARS = 9_800_000;

export const isAssetRef = (u?: string | null): boolean => !!u && u.startsWith(PREFIX);
export const isDataUrl = (u?: string | null): boolean => !!u && u.startsWith('data:');
/** true when the value is a file the teacher uploaded (not an external link) */
export const isUploadedFile = (u?: string | null) => isAssetRef(u) || isDataUrl(u) || !!u?.startsWith('blob:');
export const assetIdOf = (u?: string | null) => (u ?? '').slice(PREFIX.length);

const newId = () => `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export async function saveAsset(dataUrl: string): Promise<string> {
  if (dataUrl.length > MAX_ASSET_CHARS) {
    throw new Error('حجم الملف كبير جداً. الحد الأقصى حوالي 7 ميجابايت — قلّل حجم الملف أو استخدم رابطاً.');
  }
  const id = newId();
  try {
    await set(ref(db, `${ASSETS_PATH}/${id}`), dataUrl);
  } catch (e: any) {
    if (String(e?.message || e).toLowerCase().includes('permission')) {
      throw new Error(`Firebase رفض الكتابة في المسار "${ASSETS_PATH}". أضف هذا المسار في قواعد Realtime Database (Rules).`);
    }
    throw e;
  }
  return PREFIX + id;
}

export async function deleteAssets(ids: Iterable<string>) {
  const idList = [...ids];
  if (idList.length === 0) return;
  const updates: Record<string, null> = {};
  for (const id of idList) {
    updates[`${ASSETS_PATH}/${id}`] = null;
  }
  await update(ref(db), updates).catch(() => undefined);
}

/** Every asset id a lesson points to */
export function collectAssetIds(lesson: Partial<Lesson> | undefined | null): Set<string> {
  const out = new Set<string>();
  if (!lesson) return out;
  const add = (u?: string) => { if (isAssetRef(u)) out.add(assetIdOf(u)); };
  add(lesson.pdfUrl);
  add(lesson.videoUrl);
  lesson.pdfFiles?.forEach(p => add(p.pdfUrl));
  lesson.videos?.forEach(v => add(v.videoUrl));
  return out;
}

/* ------------------------------------------------------------------ */
/* Image compression (covers / hero / level images)                    */
/* ------------------------------------------------------------------ */

export function compressImage(dataUrl: string, maxWidth = 900, quality = 0.78): Promise<string> {
  return new Promise(resolve => {
    if (!dataUrl.startsWith('data:image/') || dataUrl.startsWith('data:image/svg')) return resolve(dataUrl);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxWidth / img.width);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(dataUrl);
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        let out = canvas.toDataURL('image/webp', quality);
        if (!out.startsWith('data:image/webp')) {
          out = canvas.toDataURL('image/jpeg', quality);
        }
        resolve(out.length < dataUrl.length ? out : dataUrl);
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

/* ------------------------------------------------------------------ */
/* Lesson externalisation                                              */
/* ------------------------------------------------------------------ */

/**
 * Takes a lesson that may contain `data:` URLs, uploads each heavy file to its own node,
 * shrinks the cover, and returns a lightweight lesson holding only `asset:` references.
 */
export async function externalizeLesson<T extends Partial<Lesson>>(lesson: T): Promise<T> {
  const memo = new Map<string, string>();
  const toRef = async (u?: string): Promise<string | undefined> => {
    if (!u || !isDataUrl(u)) return u;
    if (u.startsWith('data:image/')) return u;
    const hit = memo.get(u);
    if (hit) return hit;
    const r = await saveAsset(u);
    memo.set(u, r);
    return r;
  };

  const next: any = { ...lesson };
  if (lesson.coverImage && isDataUrl(lesson.coverImage)) {
    next.coverImage = await compressImage(lesson.coverImage, 800, 0.75);
  }
  if (lesson.pdfUrl !== undefined) next.pdfUrl = (await toRef(lesson.pdfUrl)) ?? '';
  if (lesson.videoUrl !== undefined) next.videoUrl = (await toRef(lesson.videoUrl)) ?? '';
  if (lesson.pdfFiles) {
    next.pdfFiles = [];
    for (const p of lesson.pdfFiles) next.pdfFiles.push({ ...p, pdfUrl: (await toRef(p.pdfUrl)) ?? '' });
  }
  if (lesson.videos) {
    next.videos = [];
    for (const v of lesson.videos) next.videos.push({ ...v, videoUrl: (await toRef(v.videoUrl)) ?? '' });
  }
  return next as T;
}

/* ------------------------------------------------------------------ */
/* Loading a file for viewing (with memory + IndexedDB cache)          */
/* ------------------------------------------------------------------ */

const memory = new Map<string, Promise<Blob>>();

const IDB_NAME = 'amr-assets';
const IDB_STORE = 'blobs';

function idb(): Promise<IDBDatabase | null> {
  return new Promise(resolve => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(IDB_STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet(key: string): Promise<Blob | null> {
  const d = await idb();
  if (!d) return null;
  return new Promise(resolve => {
    try {
      const r = d.transaction(IDB_STORE).objectStore(IDB_STORE).get(key);
      r.onsuccess = () => resolve((r.result as Blob) ?? null);
      r.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet(key: string, blob: Blob) {
  const d = await idb();
  if (!d) return;
  try {
    d.transaction(IDB_STORE, 'readwrite').objectStore(IDB_STORE).put(blob, key);
  } catch {
    /* storage may be full / private mode – caching is best-effort */
  }
}

async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

/**
 * Resolve any uploaded-file reference (`asset:` or legacy `data:`) to a Blob.
 * Returns null for ordinary web links.
 */
export function loadFileBlob(url: string): Promise<Blob> | null {
  if (!isAssetRef(url) && !isDataUrl(url)) return null;
  const key = isAssetRef(url) ? url : `data:${url.length}:${url.slice(-40)}`;
  const cached = memory.get(key);
  if (cached) return cached;

  const p = (async () => {
    if (isDataUrl(url)) return dataUrlToBlob(url);
    const id = assetIdOf(url);
    const fromIdb = await idbGet(id);
    if (fromIdb) return fromIdb;
    const snap = await get(ref(db, `${ASSETS_PATH}/${id}`));
    if (!snap.exists()) throw new Error('الملف غير موجود (ربما تم حذفه).');
    const blob = await dataUrlToBlob(snap.val() as string);
    idbSet(id, blob);
    return blob;
  })();

  memory.set(key, p);
  p.catch(() => memory.delete(key));
  return p;
}
