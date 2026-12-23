import React, { useState, useEffect, Suspense, lazy } from 'react';
import { HashRouter as Router, Routes, Route, useParams, Link, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import PrepLevelCard from './components/PrepLevelCard';
import ErrorBoundary from './components/ErrorBoundary';
import { LiquidBackground, Reveal, PageBanner, GlassLoader } from './components/Liquid';
import { PdfViewerModal, needsFetch, prefetchFile, useFileUrl } from './components/PdfViewer';
import { useContentStore } from './useContentStore';
import { useExamStore } from './useExamStore';
import { useStudentStore } from './useStudentStore';
import { Lesson } from './types';

// Heavy / rarely-visited pages are loaded on demand => faster first load for students
const AdminLogin = lazy(() => import('./components/AdminLogin'));
const AdminDashboard = lazy(() => import('./components/AdminDashboard'));
const AdminExams = lazy(() => import('./components/AdminExams'));
const AdminExamResults = lazy(() => import('./components/AdminExamResults'));
const StudentManagement = lazy(() => import('./components/StudentManagement'));
const StudentExams = lazy(() => import('./components/StudentExams'));
const StudentExamPage = lazy(() => import('./components/StudentExamPage'));
const StudentLogin = lazy(() => import('./components/StudentLogin'));
const LoginSelection = lazy(() => import('./components/LoginSelection'));

/* ------------------------------------------------------------------ */
/* Home                                                                */
/* ------------------------------------------------------------------ */

const FEATURES = [
  { icon: '🎥', title: 'فيديوهات شرح مبسطة', text: 'شروحات واضحة خطوة بخطوة لكل درس، تشاهدها في أي وقت.', a: '#0ea5e9', b: '#38bdf8' },
  { icon: '📚', title: 'مذكرات PDF منظمة', text: 'مذكرات مرتبة لكل مرحلة، تفتح في ثوانٍ وتقدر تحملها.', a: '#14b8a6', b: '#2dd4bf' },
  { icon: '📝', title: 'اختبارات تفاعلية', text: 'اختبر مستواك بعد كل درس واعرف نتيجتك فوراً.', a: '#6366f1', b: '#818cf8' },
];

const StudentExamsSection: React.FC<{ levelId: string }> = ({ levelId }) => {
  const { exams, isLoading } = useExamStore();
  const available = exams.filter(e => e.published && e.levelId === levelId);

  return (
    <section className="mt-24">
      <Reveal>
        <div className="mb-10 text-center">
          <h3 className="text-3xl font-black md:text-4xl">اختبارات لمرحلتك</h3>
          <p className="mt-3 text-slate-500">حل اختبارات نشرها المعلم لقياس مستواك</p>
        </div>
      </Reveal>

      <div className="mx-auto max-w-4xl">
        {isLoading ? (
          <div className="skeleton h-32 rounded-3xl" />
        ) : available.length === 0 ? (
          <Reveal>
            <div className="glass rounded-3xl p-10 text-center font-bold text-slate-500">لا توجد اختبارات منشورة لمرحلتك حالياً.</div>
          </Reveal>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {available.map((ex, i) => (
              <Reveal key={ex.id} delay={i * 90} className="h-full">
                <div className="glass glass-lift flex h-full flex-col justify-between rounded-3xl p-6">
                  <div>
                    <div className="mb-4 flex items-center gap-3">
                      <div className="icon-tile h-12 w-12 text-xl" style={{ ['--tile-a' as any]: '#6366f1', ['--tile-b' as any]: '#38bdf8' }}>
                        📝
                      </div>
                      <h4 className="text-lg font-extrabold">{ex.title}</h4>
                    </div>
                    <p className="text-sm leading-relaxed text-slate-500">{ex.description}</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <span className="chip">❓ {ex.questions?.length ?? 0} سؤال</span>
                      <span className="chip">⏱ {ex.timeLimitMinutes ? `${ex.timeLimitMinutes} دقيقة` : 'غير محدد'}</span>
                    </div>
                  </div>
                  <Link to={`/exam/${ex.id}`} className="btn-liquid mt-6 w-full">
                    ابدأ الاختبار ←
                  </Link>
                </div>
              </Reveal>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

const HomePage: React.FC = () => {
  const { levels, isLoading } = useContentStore();
  const [isStudentLoggedIn, setIsStudentLoggedIn] = useState(() => sessionStorage.getItem('student_logged_in') === 'true');
  const [studentLevel, setStudentLevel] = useState<string | null>(() => sessionStorage.getItem('student_level'));
  const { loginByPhone } = useStudentStore();

  useEffect(() => {
    const init = async () => {
      const loggedIn = sessionStorage.getItem('student_logged_in') === 'true';
      if (!loggedIn) {
        const persistedPhone = localStorage.getItem('student_phone_persist');
        if (persistedPhone) {
          try {
            const student = await loginByPhone(persistedPhone);
            if (student) {
              sessionStorage.setItem('student_logged_in', 'true');
              sessionStorage.setItem('student_name', student.name);
              sessionStorage.setItem('student_phone', student.phone);
              sessionStorage.setItem('student_level', student.level || '1st-prep');
              sessionStorage.setItem('student_id', (student as any).id || '');
              setIsStudentLoggedIn(true);
              setStudentLevel(student.level || '1st-prep');
              // let the navbar pick up the new session
              window.dispatchEvent(new Event('student-session-changed'));
              return;
            }
          } catch (e) {
            console.error('Auto-login failed', e);
          }
        }
      }
      setIsStudentLoggedIn(loggedIn);
      setStudentLevel(sessionStorage.getItem('student_level'));
    };
    init();
  }, [loginByPhone]);

  const displayedLevels = isStudentLoggedIn ? levels.filter(l => l.id === studentLevel) : [];
  const studentName = sessionStorage.getItem('student_name');

  return (
    <div className="relative">
      <Hero />

      {isStudentLoggedIn ? (
        <section id="levels" className="relative z-10 mx-auto max-w-7xl scroll-mt-28 px-4 pb-24 pt-10 sm:px-6 lg:px-8">
          <Reveal>
            <div className="mb-14 text-center">
              {studentName && <span className="chip mb-4">👋 أهلاً {studentName}</span>}
              <h2 className="text-4xl font-black md:text-5xl">مرحلتك الدراسية</h2>
              <div className="mx-auto mt-5 h-1.5 w-28 rounded-full bg-gradient-to-r from-sky-500 via-teal-400 to-indigo-400" />
              <p className="mx-auto mt-6 max-w-2xl text-lg text-slate-500">كل ما تحتاجه للتفوق في مادة الرياضيات.</p>
            </div>
          </Reveal>

          {isLoading ? (
            <div className="mx-auto grid max-w-sm grid-cols-1 gap-10">
              <div className="skeleton h-96 rounded-[2rem]" />
            </div>
          ) : displayedLevels.length > 0 ? (
            <div className="mx-auto grid max-w-md grid-cols-1 justify-center gap-10 md:max-w-none md:grid-cols-3">
              {displayedLevels.map((level, i) => (
                <Reveal key={level.id} delay={i * 120} className="md:col-start-2">
                  <PrepLevelCard data={level} />
                </Reveal>
              ))}
            </div>
          ) : (
            <div className="glass rounded-3xl p-10 text-center">
              <p className="text-xl font-bold text-slate-500">لم يتم العثور على محتوى للمرحلة المختارة.</p>
              <Link to="/student-login" className="mt-4 inline-block font-bold text-sky-600 hover:underline">
                تسجيل الخروج وتغيير المرحلة
              </Link>
            </div>
          )}

          {studentLevel && <StudentExamsSection levelId={studentLevel} />}
        </section>
      ) : (
        <>
          <section className="relative z-10 mx-auto max-w-6xl px-4 pb-10 pt-6">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {FEATURES.map((f, i) => (
                <Reveal key={f.title} delay={i * 110} className="h-full">
                  <div className="glass glass-lift tilt h-full rounded-[2rem] p-8 text-right">
                    <div className="icon-tile mb-6 h-16 w-16 text-3xl" style={{ ['--tile-a' as any]: f.a, ['--tile-b' as any]: f.b, ['--tile-shadow' as any]: `${f.a}99` }}>
                      {f.icon}
                    </div>
                    <h3 className="mb-2 text-xl font-extrabold">{f.title}</h3>
                    <p className="leading-relaxed text-slate-500">{f.text}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </section>

          <section className="relative z-10 mx-auto max-w-4xl px-4 py-16 text-center">
            <Reveal>
              <div className="relative overflow-hidden rounded-[3rem] p-10 text-white md:p-16 page-banner !rounded-[3rem]">
                <h2 className="mb-5 text-3xl font-black md:text-5xl">ابدأ رحلتك التعليمية الآن</h2>
                <p className="mx-auto mb-10 max-w-2xl text-lg font-medium text-sky-50 md:text-xl">
                  سجل دخولك الآن للوصول إلى محتوى مرحلتك الدراسية ومتابعة دروسك أولاً بأول.
                </p>
                <Link to="/login" className="btn-glass !bg-white/90 !px-12 !py-4 text-xl !text-sky-700">
                  تسجيل الدخول
                </Link>
              </div>
            </Reveal>
          </section>
        </>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Locked content                                                      */
/* ------------------------------------------------------------------ */

const LessonLock: React.FC<{
  lesson: Lesson;
  levelId: string;
  onUnlock: () => void;
  type: 'فيديوهات' | 'مذكرات';
}> = ({ lesson, levelId, onUnlock, type }) => {
  const { updateLesson } = useContentStore();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lesson.codes && lesson.codes.length > 0) {
      const entered = code.trim();
      const found = lesson.codes.find(c => c.value === entered);
      if (!found) { setError('الكود غير صحيح'); return; }
      if (found.used) { setError('هذا الكود مستخدم بالفعل'); return; }

      const studentPhone = sessionStorage.getItem('student_phone') || sessionStorage.getItem('student_name') || null;
      const updatedCodes = (lesson.codes || []).map(c => (c.value === entered ? { ...c, used: true, assignedTo: studentPhone } : c));

      setBusy(true);
      try {
        await updateLesson(levelId, lesson.id, { codes: updatedCodes });
        sessionStorage.setItem(`lesson_unlocked_${lesson.id}`, 'true');
        onUnlock();
      } catch (err) {
        console.error('Failed to mark code used', err);
        setError('حدث خطأ، يرجى المحاولة لاحقاً');
      } finally {
        setBusy(false);
      }
      return;
    }

    if (code.trim() === lesson.code) {
      sessionStorage.setItem(`lesson_unlocked_${lesson.id}`, 'true');
      onUnlock();
    } else {
      setError('الكود غير صحيح');
    }
  };

  return (
    <div className="glass glass-strong animate-pop-in rounded-[2.5rem] p-10 text-center md:p-14">
      <div className="relative mx-auto mb-7 h-24 w-24">
        <div className="absolute inset-0 animate-ring-pulse rounded-3xl" />
        <div className="icon-tile h-24 w-24 text-5xl" style={{ ['--tile-a' as any]: '#334155', ['--tile-b' as any]: '#0ea5e9', ['--tile-shadow' as any]: 'rgba(51,65,85,.55)' }}>
          🔒
        </div>
      </div>
      <h3 className="mb-2 text-2xl font-black text-slate-800">هذه الـ{type} محمية بكود</h3>
      {lesson.codes && lesson.codes.length > 0 && lesson.codes.every(c => c.used) ? (
        <div className="mx-auto mt-4 max-w-xs text-slate-500">
          <p className="mb-2 font-bold">عذراً، لا توجد أكواد متاحة حالياً.</p>
          <p>يرجى التواصل مع المعلم للحصول على أكواد جديدة.</p>
        </div>
      ) : (
        <form onSubmit={handleUnlock} className="mx-auto mt-7 w-full max-w-xs space-y-4">
          <input
            type="text"
            value={code}
            onChange={e => { setCode(e.target.value); setError(''); }}
            placeholder="أدخل كود الوصول"
            className="input-glass text-center font-bold"
          />
          {error && <p className="animate-shake text-sm font-bold text-red-500">{error}</p>}
          <button type="submit" disabled={busy} className="btn-liquid w-full">
            {busy ? 'جاري التحقق...' : 'فتح المحتوى'}
          </button>
        </form>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Videos                                                              */
/* ------------------------------------------------------------------ */

const VideoPlayer: React.FC<{ url: string; title: string }> = ({ url, title }) => {
  const upload = needsFetch(url);
  const { status, src, error, retry } = useFileUrl(url, upload);

  if (upload) {
    if (status === 'error') {
      return (
        <div className="flex h-full flex-col items-center justify-center gap-3 text-white">
          <p>{error}</p>
          <button onClick={retry} className="btn-glass !text-sky-700">إعادة المحاولة</button>
        </div>
      );
    }
    if (status !== 'ready') return <div className="skeleton h-full w-full" />;
    return (
      <video className="h-full w-full" src={src} controls controlsList="nodownload" onContextMenu={e => e.preventDefault()} />
    );
  }

  if (url.endsWith('.mp4')) {
    return <video className="h-full w-full" src={url} controls controlsList="nodownload" onContextMenu={e => e.preventDefault()} />;
  }
  return <iframe className="h-full w-full" src={url} title={title} loading="lazy" allowFullScreen />;
};

const useLocked = (lesson: Lesson) => {
  const compute = () => {
    if (sessionStorage.getItem(`lesson_unlocked_${lesson.id}`) === 'true') return false;
    return !!lesson.code || (!!lesson.codes && lesson.codes.length > 0);
  };
  const [isLocked, setIsLocked] = useState<boolean>(compute);
  useEffect(() => {
    setIsLocked(compute());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson.id, lesson.code, lesson.codes]);
  return [isLocked, setIsLocked] as const;
};

const VideoLessonCard: React.FC<{ lesson: Lesson; levelId: string }> = ({ lesson, levelId }) => {
  const [isLocked, setIsLocked] = useLocked(lesson);
  const [openPdf, setOpenPdf] = useState<{ title: string; url: string } | null>(null);

  const videos =
    lesson.videos && lesson.videos.length > 0
      ? lesson.videos
      : lesson.videoUrl
        ? [{ id: 'legacy-' + lesson.id, title: lesson.title, videoUrl: lesson.videoUrl }]
        : [];

  const pdfs =
    lesson.pdfFiles && lesson.pdfFiles.length > 0
      ? lesson.pdfFiles
      : lesson.pdfUrl
        ? [{ id: 'legacy-pdf-' + lesson.id, title: lesson.title, pdfUrl: lesson.pdfUrl }]
        : [];

  if (isLocked) {
    return <LessonLock lesson={lesson} levelId={levelId} type="فيديوهات" onUnlock={() => setIsLocked(false)} />;
  }

  return (
    <div className="space-y-8">
      {videos.map((video: any, idx: number) => (
        <Reveal key={video.id} delay={idx * 80}>
          <div className="glass overflow-hidden rounded-[2rem]">
            <div className="relative aspect-video overflow-hidden bg-slate-900">
              <VideoPlayer url={video.videoUrl} title={video.title} />
            </div>
            <div className="p-8">
              <h3 className="mb-3 text-2xl font-extrabold text-slate-800">📹 {video.title}</h3>
              {video.description && <p className="leading-relaxed text-slate-500">{video.description}</p>}
              {videos.length > 1 && (
                <p className="mt-4 text-sm text-slate-400">
                  الفيديو {idx + 1} من {videos.length}
                </p>
              )}
            </div>
          </div>
        </Reveal>
      ))}

      {pdfs.length > 0 && (
        <Reveal delay={100}>
          <div className="glass rounded-[2rem] p-6 md:p-8 space-y-4">
            <h3 className="text-xl font-extrabold text-slate-800">📚 مذكرات الدرس</h3>
            <div className="space-y-3">
              {pdfs.map((pdf, idx) => {
                const rawUrl = (pdf.pdfUrl || '').trim();
                const titleStr = (pdf.title || '').trim();
                const resolvedUrl = rawUrl || (/^https?:\/\//i.test(titleStr) ? titleStr : '');
                const displayTitle = titleStr && !/^https?:\/\//i.test(titleStr) ? titleStr : `مذكرة ${idx + 1}`;
                const rowClass =
                  'group/btn glass relative flex w-full items-center justify-between rounded-2xl px-5 py-4 text-right font-bold text-teal-800 transition-transform duration-300 hover:-translate-y-1 active:scale-[0.98]';

                return needsFetch(resolvedUrl) ? (
                  <button
                    key={pdf.id}
                    type="button"
                    className={rowClass}
                    onMouseEnter={() => prefetchFile(resolvedUrl)}
                    onClick={() => setOpenPdf({ title: displayTitle, url: resolvedUrl })}
                  >
                    <span>📄 {displayTitle}</span>
                    <span className="text-sm font-bold text-teal-600">عرض ←</span>
                  </button>
                ) : (
                  <a
                    key={pdf.id}
                    href={resolvedUrl || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={e => { if (!resolvedUrl) e.preventDefault(); }}
                    className={rowClass}
                  >
                    <span>📄 {displayTitle}</span>
                    <span className="text-sm font-bold text-teal-600">فتح ↗</span>
                  </a>
                );
              })}
            </div>
          </div>
        </Reveal>
      )}

      {(lesson.examId || lesson.examUrl) && (
        <Reveal delay={140}>
          <div className="glass rounded-[2rem] p-6 md:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-xl font-extrabold text-slate-800">📝 {lesson.examTitle || 'اختبار على الدرس'}</h3>
              <p className="text-sm text-slate-500 mt-1">اختبر فهمك بعد مشاهدة الشرح والمذكرة</p>
            </div>
            <div className="flex flex-wrap gap-3">
              {lesson.examId && (
                <Link to={`/exam/${lesson.examId}`} className="btn-liquid !px-6 !py-3">
                  ابدأ الاختبار ←
                </Link>
              )}
              {lesson.examUrl && (
                <a
                  href={lesson.examUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-glass !px-6 !py-3 font-bold text-sky-700"
                >
                  فتح رابط الاختبار ↗
                </a>
              )}
            </div>
          </div>
        </Reveal>
      )}

      {openPdf && <PdfViewerModal title={openPdf.title} url={openPdf.url} onClose={() => setOpenPdf(null)} />}
    </div>
  );
};

const CoverBox: React.FC<{ cover?: string; tint: 'sky' | 'teal'; children?: React.ReactNode; icon: React.ReactNode }> = ({ cover, tint, children, icon }) => (
  <div
    className={`relative aspect-video overflow-hidden ${tint === 'sky' ? 'bg-gradient-to-br from-sky-500 to-indigo-500' : 'bg-gradient-to-br from-teal-500 to-sky-500'}`}
    style={cover ? { backgroundImage: `url(${cover})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}}
  >
    {!cover && <div className="absolute inset-0 flex items-center justify-center text-white/50">{icon}</div>}
    <div className="absolute inset-0 flex items-end bg-gradient-to-t from-slate-900/70 via-slate-900/10 to-transparent p-5 transition-colors duration-500 group-hover:from-slate-900/80">
      {children}
    </div>
  </div>
);

const CoursesPage: React.FC = () => {
  const { levelId } = useParams<{ levelId: string }>();
  const { levels } = useContentStore();
  const level = levels.find(l => l.id === levelId);

  if (!level) return <div className="p-20 text-center text-2xl font-bold">المرحلة غير موجودة.</div>;

  const lessons = (level.lessons || []).filter(l => (l.videos && l.videos.length > 0) || (l.videoUrl && l.videoUrl.trim() !== ''));

  return (
    <div className="relative z-10 min-h-screen pb-32">
      <PageBanner title={level.titleAr} subtitle="🎥 فيديوهات الشرح" backTo="/" backLabel="العودة للرئيسية" />

      <div className="mx-auto -mt-24 max-w-7xl px-4">
        {lessons.length === 0 ? (
          <div className="glass rounded-[2rem] p-16 text-center">
            <div className="mb-4 text-6xl">🎬</div>
            <h3 className="text-2xl font-extrabold">لا توجد فيديوهات حالياً</h3>
            <p className="mt-2 text-slate-500">سيتم إضافة الفيديوهات قريباً لهذه المرحلة.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
            {lessons.map((lesson, i) => (
              <Reveal key={lesson.id} delay={(i % 3) * 100} className="h-full">
                <Link to={`/level/${levelId}/videos/${lesson.id}`} className="group block h-full">
                  <div className="glass glass-lift tilt flex h-full flex-col overflow-hidden rounded-[2rem]">
                    <CoverBox
                      cover={lesson.coverImage}
                      tint="sky"
                      icon={<svg className="h-16 w-16" fill="currentColor" viewBox="0 0 20 20"><path d="M2 6a2 2 0 012-2h12a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V6zm2 0v8h12V6H4zm3 2l5 2-5 2V8z" /></svg>}
                    >
                      <h3 className="text-lg font-extrabold text-white drop-shadow">{lesson.title}</h3>
                      <span className="absolute left-4 top-4 flex h-12 w-12 items-center justify-center rounded-full bg-white/25 text-xl text-white shadow-lg backdrop-blur-md transition-transform duration-500 group-hover:scale-125">
                        ▶
                      </span>
                    </CoverBox>
                    <div className="p-5">
                      <p className="line-clamp-2 text-sm text-slate-600">{lesson.description}</p>
                    </div>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Notes (PDF)                                                         */
/* ------------------------------------------------------------------ */

const NoteLessonCard: React.FC<{ lesson: Lesson; levelId: string }> = ({ lesson, levelId }) => {
  const [isLocked, setIsLocked] = useLocked(lesson);
  const [openPdf, setOpenPdf] = useState<{ title: string; url: string } | null>(null);

  const pdfs =
    lesson.pdfFiles && lesson.pdfFiles.length > 0
      ? lesson.pdfFiles
      : lesson.pdfUrl
        ? [{ id: 'legacy-' + lesson.id, title: lesson.title, pdfUrl: lesson.pdfUrl }]
        : [];

  // start downloading the first files in the background so they open instantly
  useEffect(() => {
    if (isLocked) return;
    pdfs.slice(0, 3).forEach(p => prefetchFile(p.pdfUrl));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLocked, lesson.id]);

  if (isLocked) {
    return <LessonLock lesson={lesson} levelId={levelId} type="مذكرات" onUnlock={() => setIsLocked(false)} />;
  }

  const rowClass =
    'group/btn glass relative flex w-full items-center justify-between rounded-2xl px-5 py-4 text-right font-bold text-teal-800 transition-transform duration-300 hover:-translate-y-1 active:scale-[0.98]';

  const rowInner = (idx: number, title: string) => (
    <>
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-teal-400 to-sky-400 text-sm font-black text-white shadow-md">
          {idx + 1}
        </span>
        <span className="line-clamp-1">{title}</span>
      </div>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/70 text-teal-600 transition-all duration-300 group-hover/btn:scale-110 group-hover/btn:bg-teal-500 group-hover/btn:text-white">
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
        </svg>
      </span>
    </>
  );

  return (
    <div className="glass animate-pop-in overflow-hidden rounded-[2rem]">
      <div className="relative flex h-44 items-center justify-center overflow-hidden bg-gradient-to-br from-teal-400/30 via-sky-300/20 to-indigo-300/30">
        <div className="icon-tile h-20 w-20 animate-science-float" style={{ ['--tile-a' as any]: '#14b8a6', ['--tile-b' as any]: '#0ea5e9' }}>
          <svg className="h-10 w-10" fill="currentColor" viewBox="0 0 20 20"><path d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9z" /><path fillRule="evenodd" d="M4 5a2 2 0 012-2 3 3 0 003 3h2a3 3 0 003-3 2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2V5zm3 4a1 1 0 000 2h.01a1 1 0 100-2H7zm3 0a1 1 0 000 2h3a1 1 0 100-2h-3zm-3 4a1 1 0 100 2h.01a1 1 0 100-2H7zm3 0a1 1 0 100 2h3a1 1 0 100-2h-3z" clipRule="evenodd" /></svg>
        </div>
      </div>
      <div className="p-8">
        <h3 className="mb-3 border-b border-white/70 pb-3 text-2xl font-extrabold text-slate-800">{lesson.title}</h3>
        {lesson.description && <p className="mb-6 text-sm leading-relaxed text-slate-500">{lesson.description}</p>}

        <div className="space-y-3">
          {pdfs.map((pdf, idx) => {
            const rawUrl = (pdf.pdfUrl || '').trim();
            const titleStr = (pdf.title || '').trim();
            const resolvedUrl = rawUrl || (/^https?:\/\//i.test(titleStr) ? titleStr : '');
            const displayTitle = titleStr && !/^https?:\/\//i.test(titleStr) ? titleStr : (titleStr || lesson.title);

            return needsFetch(resolvedUrl) ? (
              <button
                key={pdf.id}
                type="button"
                className={rowClass}
                onMouseEnter={() => prefetchFile(resolvedUrl)}
                onClick={() => setOpenPdf({ title: displayTitle, url: resolvedUrl })}
              >
                {rowInner(idx, displayTitle)}
              </button>
            ) : (
              <a
                key={pdf.id}
                href={resolvedUrl || '#'}
                target="_blank"
                rel="noopener noreferrer"
                onClick={e => { if (!resolvedUrl) e.preventDefault(); }}
                className={rowClass}
              >
                {rowInner(idx, displayTitle)}
              </a>
            );
          })}
        </div>
      </div>

      {openPdf && <PdfViewerModal title={openPdf.title} url={openPdf.url} onClose={() => setOpenPdf(null)} />}
    </div>
  );
};

const NotesPlaylistPage: React.FC = () => {
  const { levelId } = useParams<{ levelId: string }>();
  const { levels } = useContentStore();
  const level = levels.find(l => l.id === levelId);

  if (!level) return <div className="p-20 text-center text-2xl font-bold">المرحلة غير موجودة.</div>;

  const lessonsWithNotes = (level.lessons || []).filter(l => (l.pdfFiles && l.pdfFiles.length > 0) || (l.pdfUrl && l.pdfUrl.trim() !== ''));

  return (
    <div className="relative z-10 min-h-screen pb-32">
      <PageBanner title={level.titleAr} subtitle="📚 مذكرات الشرح" backTo="/" backLabel="العودة للرئيسية" />

      <div className="mx-auto -mt-24 max-w-7xl px-4">
        {lessonsWithNotes.length === 0 ? (
          <div className="glass rounded-[2rem] p-16 text-center">
            <div className="mb-6 text-6xl">📭</div>
            <h3 className="mb-2 text-2xl font-extrabold">لا توجد مذكرات حالياً</h3>
            <p className="text-slate-500">سيتم إضافة المذكرات قريباً لهذه المرحلة.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
            {lessonsWithNotes.map((lesson, i) => (
              <Reveal key={lesson.id} delay={(i % 3) * 100} className="h-full">
                <Link to={`/level/${levelId}/notes/${lesson.id}`} className="group block h-full">
                  <div className="glass glass-lift tilt flex h-full flex-col overflow-hidden rounded-[2rem]">
                    <CoverBox
                      cover={lesson.coverImage}
                      tint="teal"
                      icon={<svg className="h-16 w-16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>}
                    >
                      <h3 className="line-clamp-2 text-xl font-extrabold text-white drop-shadow">{lesson.title}</h3>
                    </CoverBox>
                    <div className="flex flex-grow flex-col p-6">
                      <p className="mb-4 line-clamp-2 flex-grow text-sm text-slate-600">{lesson.description}</p>
                      <div className="flex items-center justify-between text-sm font-bold text-teal-600">
                        <span className="transition-transform duration-300 group-hover:-translate-x-1">عرض المذكرة ←</span>
                        <span className="chip !py-1">{lesson.pdfFiles?.length || (lesson.pdfUrl ? 1 : 0)} ملف</span>
                      </div>
                    </div>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const NoteViewerPage: React.FC = () => {
  const { levelId, lessonId } = useParams<{ levelId: string; lessonId: string }>();
  const { levels } = useContentStore();
  const level = levels.find(l => l.id === levelId);
  const lesson = level?.lessons?.find(les => les.id === lessonId);

  if (!level || !lesson) return <div className="p-20 text-center text-2xl font-bold">المحتوى غير موجود.</div>;

  return (
    <div className="relative z-10 min-h-screen pb-32 text-right" dir="rtl">
      <PageBanner title={lesson.title} backTo={`/level/${levelId}/notes`} backLabel="العودة للمذكرات" compact />
      <div className="mx-auto -mt-14 max-w-4xl px-4">
        <NoteLessonCard lesson={lesson} levelId={level.id} />
      </div>
    </div>
  );
};

const VideoPlayerPage: React.FC = () => {
  const { levelId, lessonId } = useParams<{ levelId: string; lessonId: string }>();
  const { levels } = useContentStore();
  const level = levels.find(l => l.id === levelId);
  const lesson = level?.lessons?.find(les => les.id === lessonId);

  if (!level || !lesson) return <div className="p-20 text-center text-2xl font-bold">الدرس غير موجود.</div>;

  return (
    <div className="relative z-10 min-h-screen pb-32">
      <PageBanner title={lesson.title} backTo={`/level/${levelId}/courses`} backLabel="العودة للفيديوهات" compact />
      <div className="mx-auto -mt-14 max-w-4xl px-4">
        <VideoLessonCard lesson={lesson} levelId={level.id} />
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Shell                                                               */
/* ------------------------------------------------------------------ */

const SocialLink: React.FC<{ href: string; title: string; hover: string; children: React.ReactNode }> = ({ href, title, hover, children }) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    title={title}
    className={`flex h-12 w-12 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-white/80 shadow-[inset_0_1px_1px_rgba(255,255,255,.4)] transition-all duration-300 hover:-translate-y-1.5 hover:scale-110 hover:text-white ${hover}`}
  >
    {children}
  </a>
);

const Footer: React.FC = () => (
  <footer className="glass glass-dark relative z-10 mt-10 rounded-t-[3rem] px-4 py-16 !border-b-0">
    <div className="relative z-10 mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 text-center md:grid-cols-3 md:text-right">
      <div>
        <h3 className="mb-3 text-2xl font-black text-white">الأستاذ عمرو محسن</h3>
        <p className="text-lg text-slate-200">رحلتك نحو التميز في مادة الرياضيات تبدأ من هنا.</p>
      </div>
      <div className="flex justify-center gap-5">
        <SocialLink href="https://www.facebook.com/share/18EimSRbRB/" title="فيسبوك" hover="hover:bg-sky-500">
          <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" /></svg>
        </SocialLink>
        <SocialLink href="https://youtube.com/@amrmohsenhassan?si=oaRiOSRqDWX68W-L" title="يوتيوب" hover="hover:bg-red-500">
          <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" /></svg>
        </SocialLink>
        <SocialLink href="https://wa.me/201211143632" title="واتساب" hover="hover:bg-green-500">
          <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" /></svg>
        </SocialLink>
        <SocialLink href="https://t.me/EasyMathsAmr" title="تليجرام" hover="hover:bg-sky-400">
          <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" /></svg>
        </SocialLink>
      </div>
      <div className="text-sm text-slate-300">&copy; {new Date().getFullYear()} جميع الحقوق محفوظة لمنصة الأستاذ عمرو محسن التعليمية</div>
    </div>
  </footer>
);

const Shell: React.FC = () => {
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  // admin + exam pages keep their layout but get the glass look through the `legacy-glass` scope
  const legacy = /^\/(admin|exam)/.test(location.pathname) && location.pathname !== '/admin-login';

  return (
    <div className="relative flex min-h-screen flex-col">
      <LiquidBackground />
      <Navbar />
      <main className={`relative z-10 flex-grow ${legacy ? 'legacy-glass' : ''}`}>
        <ErrorBoundary>
          <Suspense fallback={<GlassLoader />}>
            <div key={location.pathname} className="animate-page-in">
              <Routes location={location}>
                <Route path="/" element={<HomePage />} />
                <Route path="/level/:levelId/courses" element={<CoursesPage />} />
                <Route path="/level/:levelId/videos/:lessonId" element={<VideoPlayerPage />} />
                <Route path="/level/:levelId/videos" element={<CoursesPage />} />
                <Route path="/level/:levelId/notes" element={<NotesPlaylistPage />} />
                <Route path="/level/:levelId/notes/:lessonId" element={<NoteViewerPage />} />
                <Route path="/admin-login" element={<AdminLogin />} />
                <Route path="/admin" element={<AdminDashboard />} />
                <Route path="/admin/exams" element={<AdminExams />} />
                <Route path="/admin/exam-results" element={<AdminExamResults />} />
                <Route path="/exams" element={<StudentExams />} />
                <Route path="/exam/:examId" element={<StudentExamPage />} />
                <Route path="/student-login" element={<StudentLogin />} />
                <Route path="/login" element={<LoginSelection />} />
                <Route path="/admin/students" element={<StudentManagement />} />
              </Routes>
            </div>
          </Suspense>
        </ErrorBoundary>
      </main>
      <Footer />
    </div>
  );
};

const App: React.FC = () => (
  <Router>
    <Shell />
  </Router>
);

export default App;
