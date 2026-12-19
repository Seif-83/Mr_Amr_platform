import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { loadFileBlob, isAssetRef, isDataUrl } from '../assetStore';

/** true for uploaded files (need to be fetched), false for plain web links */
export const needsFetch = (url?: string) => isAssetRef(url) || isDataUrl(url);

/** warm the cache so the file opens instantly when the student taps it */
export function prefetchFile(url?: string) {
  if (!url || !needsFetch(url)) return;
  loadFileBlob(url)?.catch(() => undefined);
}

type FileState = { status: 'idle' | 'loading' | 'ready' | 'error'; src?: string; error?: string };

/** Resolves an uploaded file to a blob: URL that <iframe>/<video>/<a> can use. */
export function useFileUrl(url: string | undefined, enabled = true, mime?: string) {
  const [state, setState] = useState<FileState>({ status: 'idle' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!url || !enabled) {
      setState({ status: 'idle' });
      return;
    }
    const promise = loadFileBlob(url);
    if (!promise) {
      setState({ status: 'ready', src: url });
      return;
    }
    let cancelled = false;
    let objectUrl: string | undefined;
    setState({ status: 'loading' });
    promise
      .then(blob => {
        if (cancelled) return;
        const typed = mime && blob.type !== mime ? new Blob([blob], { type: mime }) : blob;
        objectUrl = URL.createObjectURL(typed);
        setState({ status: 'ready', src: objectUrl });
      })
      .catch(e => {
        if (!cancelled) setState({ status: 'error', error: e?.message || 'تعذر تحميل الملف' });
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url, enabled, mime, attempt]);

  return { ...state, retry: () => setAttempt(a => a + 1) };
}

const isMobileDevice = () =>
  typeof navigator !== 'undefined' &&
  (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

interface ModalProps {
  title: string;
  url: string;
  onClose: () => void;
}

/** Glass full-screen PDF viewer. Loads the file only when opened, then caches it. */
export const PdfViewerModal: React.FC<ModalProps> = ({ title, url, onClose }) => {
  const { status, src, error, retry } = useFileUrl(url, true, 'application/pdf');
  const mobile = isMobileDevice();

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const fileName = `${title.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'note'}.pdf`;

  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 md:p-6" dir="rtl">
      <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm animate-fade-in" onClick={onClose} />

      <div className="glass glass-strong relative flex h-full max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-[2rem] animate-pop-in">
        {/* header */}
        <div className="relative z-10 flex items-center justify-between gap-3 border-b border-white/60 px-4 py-3 md:px-6 md:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="icon-tile h-11 w-11 shrink-0 rounded-2xl" style={{ ['--tile-a' as any]: '#14b8a6', ['--tile-b' as any]: '#0ea5e9' }}>
              <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <h3 className="truncate text-lg font-extrabold text-slate-800 md:text-xl">{title}</h3>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {status === 'ready' && src && (
              <>
                <a href={src} target="_blank" rel="noopener noreferrer" className="btn-glass hidden !px-4 !py-2 text-sm md:inline-flex">
                  فتح في نافذة جديدة
                </a>
                <a href={src} download={fileName} className="btn-liquid !px-4 !py-2 text-sm">
                  ⬇ تحميل
                </a>
              </>
            )}
            <button onClick={onClose} aria-label="إغلاق" className="btn-glass !h-11 !w-11 !p-0 text-xl text-slate-600">
              ✕
            </button>
          </div>
        </div>

        {/* body */}
        <div className="relative z-10 min-h-0 flex-1 bg-white/40">
          {status === 'loading' && (
            <div className="flex h-full flex-col items-center justify-center gap-6 p-8 text-center">
              <div className="relative">
                <div className="absolute inset-0 animate-ring-pulse rounded-3xl" />
                <div className="icon-tile h-24 w-24 animate-science-float">
                  <svg className="h-12 w-12" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
              </div>
              <div>
                <p className="text-xl font-extrabold text-slate-800">جاري تجهيز المذكرة…</p>
                <p className="mt-1 text-sm text-slate-500">أول مرة فقط، المرات القادمة تفتح فوراً</p>
              </div>
              <div className="skeleton h-2.5 w-56 rounded-full" />
            </div>
          )}

          {status === 'error' && (
            <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center">
              <div className="text-5xl">⚠️</div>
              <p className="max-w-md font-bold text-slate-700">{error}</p>
              <button onClick={retry} className="btn-liquid">إعادة المحاولة</button>
            </div>
          )}

          {status === 'ready' && src && !mobile && (
            <iframe src={src} title={title} className="h-full w-full border-0 bg-white" />
          )}

          {status === 'ready' && src && mobile && (
            <div className="flex h-full flex-col items-center justify-center gap-5 p-8 text-center">
              <div className="icon-tile h-24 w-24 animate-science-float">
                <svg className="h-12 w-12" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <p className="text-xl font-extrabold text-slate-800">المذكرة جاهزة ✨</p>
              <a href={src} target="_blank" rel="noopener noreferrer" className="btn-liquid w-full max-w-xs !py-4 text-lg">
                👁 عرض المذكرة
              </a>
              <a href={src} download={fileName} className="btn-glass w-full max-w-xs">
                ⬇ تحميل الملف
              </a>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
