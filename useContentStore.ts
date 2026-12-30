import { useSyncExternalStore } from 'react';
import { ref, onValue, set } from 'firebase/database';
import { db } from './firebase';
import { DB_PATH_SETTINGS, PREP_LEVELS_DATA, DEFAULT_SITE_SETTINGS } from './constants';
import { PrepData, Lesson, SiteSettings, PrepLevel } from './types';
import {
    externalizeLesson,
    collectAssetIds,
    deleteAssets,
    compressImage,
    isDataUrl,
} from './assetStore';

const DB_PATH = 'platform_content';

/* ------------------------------------------------------------------ */
/* One shared store for the whole app                                  */
/* (before: every component opened its own listener + parsed the data) */
/* ------------------------------------------------------------------ */

interface ContentState {
    levels: PrepData[];
    siteSettings: SiteSettings;
    isLoading: boolean;
    /** bytes of base64 still sitting inside the content tree (0 = optimised) */
    heavyBytes: number;
}

let state: ContentState = {
    levels: PREP_LEVELS_DATA,
    siteSettings: DEFAULT_SITE_SETTINGS,
    isLoading: true,
    heavyBytes: 0,
};
let levelKeys: string[] = [];
let started = false;
const listeners = new Set<() => void>();

function emit(patch: Partial<ContentState>) {
    state = { ...state, ...patch };
    listeners.forEach(l => l());
}

const toArray = <T,>(v: unknown): T[] =>
    Array.isArray(v) ? (v.filter(Boolean) as T[]) : v && typeof v === 'object' ? (Object.values(v).filter(Boolean) as T[]) : [];

function normalizeLesson(l: any): Lesson {
    return {
        ...l,
        videos: l.videos ? toArray(l.videos) : l.videos,
        pdfFiles: l.pdfFiles ? toArray(l.pdfFiles) : l.pdfFiles,
        codes: l.codes ? toArray(l.codes) : l.codes,
    };
}

function measureHeavy(levels: PrepData[], settings: SiteSettings): number {
    let total = 0;
    for (const level of levels) {
        if (isDataUrl(level.image) && level.image.length > 200_000) {
            total += level.image.length;
        }
        for (const lesson of level.lessons || []) {
            if (lesson.coverImage && isDataUrl(lesson.coverImage) && lesson.coverImage.length > 120_000) {
                total += lesson.coverImage.length;
            }
            const mediaUrls = [
                lesson.pdfUrl,
                lesson.videoUrl,
                ...(lesson.pdfFiles ?? []).map(p => p.pdfUrl),
                ...(lesson.videos ?? []).map(v => v.videoUrl),
            ];
            for (const u of mediaUrls) {
                if (isDataUrl(u) && !u!.startsWith('data:image/')) {
                    total += u!.length;
                }
            }
        }
    }
    if (isDataUrl(settings.heroImage) && settings.heroImage.length > 200_000) {
        total += settings.heroImage.length;
    }
    return total;
}

function start() {
    if (started) return;
    started = true;

    // Failsafe: stop showing the loader after 5s even if Firebase is slow
    const timer = setTimeout(() => emit({ isLoading: false }), 5000);

    const dbRef = ref(db, DB_PATH);
    onValue(
        dbRef,
        snapshot => {
            clearTimeout(timer);
            if (snapshot.exists()) {
                const data = snapshot.val();
                const entries: [string, any][] = Array.isArray(data)
                    ? data.map((v, i) => [String(i), v] as [string, any]).filter(([, v]) => v)
                    : Object.entries(data);
                levelKeys = entries.map(([k]) => k);
                const levels = entries.map(([, level]) => {
                    const defaultLevel = PREP_LEVELS_DATA.find(item => item.id === level.id);
                    const normalizedImage = level.image
                        ?.replace('/sections/', 'sections/')
                        .replace(/sections\/(1st|2nd|3rd)\.png$/, 'sections/$1.jpeg');
                    return {
                        ...level,
                        image: normalizedImage || defaultLevel?.image || level.image,
                        lessons: toArray<any>(level.lessons).map(normalizeLesson),
                    } as PrepData;
                });
                const missingDefaults = PREP_LEVELS_DATA.filter(def => !levels.some(l => l.id === def.id));
                if (missingDefaults.length > 0) {
                    let nextIdx = entries.length;
                    missingDefaults.forEach(def => {
                        const key = String(nextIdx++);
                        levelKeys.push(key);
                        levels.push(def);
                        set(ref(db, `${DB_PATH}/${key}`), def).catch(() => undefined);
                    });
                }
                emit({ levels, isLoading: false, heavyBytes: measureHeavy(levels, state.siteSettings) });
            } else {
                levelKeys = PREP_LEVELS_DATA.map((_, i) => String(i));
                set(dbRef, PREP_LEVELS_DATA).catch(() => undefined);
                emit({ levels: PREP_LEVELS_DATA, isLoading: false });
            }
        },
        error => {
            console.error('useContentStore: Firebase read error:', error);
            clearTimeout(timer);
            emit({ levels: PREP_LEVELS_DATA, isLoading: false });
        }
    );

    const settingsRef = ref(db, DB_PATH_SETTINGS);
    onValue(settingsRef, snapshot => {
        if (snapshot.exists()) {
            const siteSettings = snapshot.val();
            emit({ siteSettings, heavyBytes: measureHeavy(state.levels, siteSettings) });
        } else {
            set(settingsRef, DEFAULT_SITE_SETTINGS).catch(() => undefined);
            emit({ siteSettings: DEFAULT_SITE_SETTINGS });
        }
    });
}

function subscribe(cb: () => void) {
    listeners.add(cb);
    start();
    return () => {
        listeners.delete(cb);
    };
}
const getSnapshot = () => state;

/* ------------------------------------------------------------------ */
/* Writes – only the part that changed is sent (never the whole tree)  */
/* ------------------------------------------------------------------ */

const clean = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

function levelKeyFor(levelId: string): string {
    const idx = state.levels.findIndex(l => l.id === levelId);
    if (idx === -1) throw new Error('Level not found');
    return levelKeys[idx] ?? String(idx);
}

function writeLessons(levelId: string, lessons: Lesson[]) {
    return set(ref(db, `${DB_PATH}/${levelKeyFor(levelId)}/lessons`), clean(lessons));
}

async function addLesson(levelId: string, lesson: Lesson) {
    const light = await externalizeLesson(lesson);
    const level = state.levels.find(l => l.id === levelId);
    await writeLessons(levelId, [...(level?.lessons ?? []), light]);
}

async function removeLesson(levelId: string, lessonId: string) {
    const level = state.levels.find(l => l.id === levelId);
    const target = level?.lessons.find(l => l.id === lessonId);
    await writeLessons(levelId, (level?.lessons ?? []).filter(l => l.id !== lessonId));
    if (target) deleteAssets(collectAssetIds(target));
}

async function updateLesson(levelId: string, lessonId: string, data: Partial<Lesson>) {
    const level = state.levels.find(l => l.id === levelId);
    const existing = level?.lessons.find(l => l.id === lessonId);
    const light = await externalizeLesson(data);
    await writeLessons(
        levelId,
        (level?.lessons ?? []).map(l => (l.id === lessonId ? { ...l, ...light } : l))
    );
    // delete files that are no longer referenced
    if (existing) {
        const keep = collectAssetIds({ ...existing, ...light });
        const orphans = [...collectAssetIds(existing)].filter(id => !keep.has(id));
        if (orphans.length) deleteAssets(orphans);
    }
}

async function updateLevelImage(levelId: PrepLevel, imageUrl: string) {
    const img = isDataUrl(imageUrl) ? await compressImage(imageUrl, 1000, 0.8) : imageUrl;
    await set(ref(db, `${DB_PATH}/${levelKeyFor(levelId)}/image`), img);
}

async function updateSiteSettings(settings: Partial<SiteSettings>) {
    const next = { ...state.siteSettings, ...settings };
    if (isDataUrl(next.heroImage)) next.heroImage = await compressImage(next.heroImage, 1400, 0.8);
    await set(ref(db, DB_PATH_SETTINGS), next);
}

function resetToDefaults() {
    set(ref(db, DB_PATH), PREP_LEVELS_DATA);
    set(ref(db, DB_PATH_SETTINGS), DEFAULT_SITE_SETTINGS);
}

export interface MigrationReport {
    files: number;
    images: number;
    bytesBefore: number;
    bytesAfter: number;
}

/**
 * One-click optimisation for content that was uploaded the old way.
 * Moves every inline PDF/video into `lesson_assets`, shrinks covers & images.
 * Nothing is deleted until the new light version has been written successfully.
 */
async function optimizeContent(onProgress?: (msg: string) => void): Promise<MigrationReport> {
    const bytesBefore = state.heavyBytes;
    let files = 0;
    let images = 0;
    const countFiles = (l: Lesson) =>
        [l.pdfUrl, l.videoUrl, ...(l.pdfFiles ?? []).map(p => p.pdfUrl), ...(l.videos ?? []).map(v => v.videoUrl)].filter(
            u => isDataUrl(u) && !u!.startsWith('data:image/')
        ).length;

    for (const level of state.levels) {
        const lessons: Lesson[] = [];
        let changed = false;
        for (const lesson of level.lessons) {
            const heavy = countFiles(lesson) > 0 || (lesson.coverImage && isDataUrl(lesson.coverImage) && lesson.coverImage.length > 120_000);
            if (!heavy) {
                lessons.push(lesson);
                continue;
            }
            onProgress?.(`جاري تحسين: ${lesson.title}`);
            files += new Set(
                [lesson.pdfUrl, lesson.videoUrl, ...(lesson.pdfFiles ?? []).map(p => p.pdfUrl), ...(lesson.videos ?? []).map(v => v.videoUrl)].filter(
                    u => isDataUrl(u) && !u!.startsWith('data:image/')
                )
            ).size;
            if (lesson.coverImage && isDataUrl(lesson.coverImage) && lesson.coverImage.length > 120_000) images++;
            lessons.push(await externalizeLesson(lesson));
            changed = true;
        }
        if (changed) await writeLessons(level.id, lessons);

        if (isDataUrl(level.image) && level.image.length > 200_000) {
            onProgress?.(`تصغير صورة ${level.titleAr}`);
            await updateLevelImage(level.id, level.image);
            images++;
        }
    }
    if (isDataUrl(state.siteSettings.heroImage) && state.siteSettings.heroImage.length > 200_000) {
        onProgress?.('تصغير صورة الصفحة الرئيسية');
        await updateSiteSettings({});
        images++;
    }
    return { files, images, bytesBefore, bytesAfter: 0 };
}

const actions = {
    addLesson,
    removeLesson,
    updateLesson,
    resetToDefaults,
    updateLevelImage,
    updateSiteSettings,
    optimizeContent,
};

export function useContentStore() {
    const snap = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
    return { ...snap, ...actions };
}
