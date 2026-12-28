import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useExamStore } from '../useExamStore';
import { ExamResult, PrepLevel } from '../types';
import { useFileUrl } from './PdfViewer';

const AdminExamResults: React.FC = () => {
  const navigate = useNavigate();
  const { exams, getResultsForExam } = useExamStore();
  const [selected, setSelected] = useState<string | null>(null);
  const [levelFilter, setLevelFilter] = useState<'all' | PrepLevel>('all');
  const [results, setResults] = useState<ExamResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [previewScreenshot, setPreviewScreenshot] = useState<string | null>(null);
  const { status: shotStatus, src: shotSrc } = useFileUrl(previewScreenshot ?? undefined, Boolean(previewScreenshot));

  const levelTabs: { id: 'all' | PrepLevel; label: string; shortLabel: string }[] = [
    { id: 'all', label: 'الكل', shortLabel: 'الكل' },
    { id: '1st-prep', label: 'الصف الأول الإعدادي', shortLabel: '1 إعدادي' },
    { id: '2nd-prep', label: 'الصف الثاني الإعدادي', shortLabel: '2 إعدادي' },
    { id: '3rd-prep', label: 'الصف الثالث الإعدادي', shortLabel: '3 إعدادي' },
    { id: '1st-sec', label: 'الصف الأول الثانوي', shortLabel: '1 ثانوي' },
    { id: '2nd-sec', label: 'الصف الثاني الثانوي', shortLabel: '2 ثانوي' },
  ];

  const levelLabel = (lvl: PrepLevel | string) =>
    lvl === '1st-prep'
      ? '1 إعدادي'
      : lvl === '2nd-prep'
        ? '2 إعدادي'
        : lvl === '3rd-prep'
          ? '3 إعدادي'
          : lvl === '1st-sec'
            ? '1 ثانوي'
            : lvl === '2nd-sec'
              ? '2 ثانوي'
              : '';

  const filteredExams = levelFilter === 'all' ? exams : exams.filter(e => e.levelId === levelFilter);

  const handleLevelChange = (lvl: 'all' | PrepLevel) => {
    setLevelFilter(lvl);
    setMenuOpen(false);
    if (lvl !== 'all' && selected) {
      const current = exams.find(e => e.id === selected);
      if (current && current.levelId !== lvl) {
        setSelected(null);
        setResults([]);
      }
    }
  };

  useEffect(() => { if (selected) load(selected); }, [selected]);

  useEffect(() => {
    if (!previewScreenshot) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [previewScreenshot]);

  const load = async (examId: string) => {
    setLoading(true);
    try {
      const res = await getResultsForExam(examId);
      setResults(res as ExamResult[]);
    } catch (err) {
      console.error(err);
      setResults([]);
    } finally { setLoading(false); }
  };

  const exportCSV = () => {
    if (!results || results.length === 0) return alert('لا توجد نتائج للتصدير');
    const rows = [['studentName', 'studentPhone', 'status', 'score', 'maxScore', 'submittedAt']];
    results.forEach(r => rows.push([
      r.studentName || '',
      r.studentPhone || '',
      r.status === 'entered' ? 'فتح الرابط فقط' : 'تم التسليم',
      String(r.score),
      String(r.maxScore),
      new Date(r.submittedAt).toLocaleString()
    ]));
    const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selected}_results.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const stats = () => {
    if (results.length === 0) return { avg: 0, max: 0, min: 0 };
    const avg = results.reduce((s, r) => s + (r.score || 0), 0) / results.length;
    const max = Math.max(...results.map(r => r.score || 0));
    const min = Math.min(...results.map(r => r.score || 0));
    return { avg, max, min };
  };

  const selectedExam = exams.find(x => x.id === selected);

  return (
    <div className="min-h-screen pb-20 relative z-10">
      {/* Header */}
      <div className="page-banner pt-24 md:pt-20 pb-24 md:pb-28 text-white text-center px-4">
        <h1 className="text-3xl md:text-5xl font-extrabold mb-3">نتائج الاختبارات</h1>
        <p className="text-sky-100 text-lg md:text-xl">عرض وتصدير نتائج الطلبة</p>
        <button onClick={() => navigate(-1)} className="mt-6 inline-block bg-white/10 hover:bg-white/20 px-6 py-2 rounded-full transition-all text-sm md:text-base">
          ← العودة للخلف
        </button>
      </div>

      <div className="max-w-6xl mx-auto px-3 sm:px-6 -mt-10">
        <div className="bg-glass rounded-2xl p-4 sm:p-6 shadow-lg">

          {/* Grade Level Filter Tabs */}
          <div className="flex flex-wrap gap-2 pb-4 mb-5 border-b border-gray-200/80">
            {levelTabs.map(tab => {
              const count = tab.id === 'all' ? exams.length : exams.filter(e => e.levelId === tab.id).length;
              const active = levelFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleLevelChange(tab.id)}
                  className={`px-3.5 py-2 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center gap-2 ${
                    active
                      ? 'bg-sky-600 text-white shadow-md shadow-sky-500/20'
                      : 'bg-white text-gray-600 hover:bg-sky-50 border border-gray-200'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className={`px-2 py-0.5 rounded-full text-xs ${active ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-600'}`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* --- Exam selector: dropdown on mobile, sidebar on desktop --- */}
          <div className="flex flex-col md:grid md:grid-cols-4 md:gap-6">

            {/* Mobile: dropdown */}
            <div className="md:hidden mb-5">
              <label className="font-bold block mb-2 text-gray-700">اختر الاختبار</label>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMenuOpen(o => !o)}
                  className="w-full flex items-center justify-between gap-2 p-3.5 bg-white border border-gray-200 rounded-xl shadow-sm font-bold text-gray-800 text-right"
                >
                  <span className="truncate">{selectedExam?.title ?? 'اختر الاختبار...'}</span>
                  <svg className={`w-5 h-5 shrink-0 transition-transform ${menuOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
                {menuOpen && (
                  <div className="mt-2 bg-white border border-gray-200 rounded-xl shadow-lg max-h-64 overflow-y-auto overscroll-contain divide-y divide-gray-100">
                    {filteredExams.length === 0 && (
                      <div className="p-4 text-gray-400 text-center text-sm">لا توجد اختبارات في هذا الصف</div>
                    )}
                    {filteredExams.map(e => (
                      <button
                        key={e.id}
                        type="button"
                        onClick={() => { setSelected(e.id); setMenuOpen(false); }}
                        className={`w-full text-right px-4 py-3 text-sm font-medium transition-colors flex items-center justify-between gap-2 ${
                          selected === e.id ? 'bg-sky-50 text-sky-700 font-bold' : 'hover:bg-gray-50 text-gray-700'
                        }`}
                      >
                        <span className="truncate">{e.title}</span>
                        {levelFilter === 'all' && (
                          <span className="shrink-0 text-[11px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-500">
                            {levelLabel(e.levelId)}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Desktop: sidebar list */}
            <div className="hidden md:block md:col-span-1">
              <h3 className="font-bold mb-3 text-gray-700">الاختبارات ({filteredExams.length})</h3>
              <div className="space-y-2 max-h-[65vh] overflow-y-auto pr-1">
                {filteredExams.map(e => (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => setSelected(e.id)}
                    className={`w-full text-right p-3 rounded-xl text-sm font-medium transition-all border ${selected === e.id ? 'bg-sky-100 border-sky-300 text-sky-700 font-bold' : 'bg-white border-gray-100 hover:bg-gray-50 text-gray-700'}`}
                  >
                    <div className="line-clamp-2">{e.title}</div>
                    {levelFilter === 'all' && (
                      <div className="text-[11px] text-gray-400 mt-1">{levelLabel(e.levelId)}</div>
                    )}
                  </button>
                ))}
                {filteredExams.length === 0 && <div className="text-gray-400 text-sm p-2">لا توجد اختبارات في هذا الصف</div>}
              </div>
            </div>

            {/* Results panel */}
            <div className="md:col-span-3">
              <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
                <h3 className="font-bold text-gray-800 text-lg">
                  {selectedExam ? `نتائج ${selectedExam.title}` : 'اختر اختباراً لعرض نتائجه'}
                </h3>
                {selected && (
                  <button
                    onClick={exportCSV}
                    className="flex items-center gap-2 px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-sm font-bold transition-colors shadow-sm"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                    </svg>
                    تصدير CSV
                  </button>
                )}
              </div>

              {/* Stats cards */}
              {selected && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
                  {[
                    { label: 'محاولات', value: results.length, color: 'bg-violet-50 text-violet-700 border-violet-100' },
                    { label: 'متوسط', value: stats().avg.toFixed(1), color: 'bg-sky-50 text-sky-700 border-sky-100' },
                    { label: 'الأعلى', value: stats().max, color: 'bg-emerald-50 text-emerald-700 border-emerald-100' },
                    { label: 'الأدنى', value: stats().min, color: 'bg-rose-50 text-rose-700 border-rose-100' },
                  ].map(s => (
                    <div key={s.label} className={`rounded-xl border p-3 text-center ${s.color}`}>
                      <div className="text-2xl font-extrabold">{s.value}</div>
                      <div className="text-xs font-semibold mt-1 opacity-80">{s.label}</div>
                    </div>
                  ))}
                </div>
              )}

              {/* Loading Skeleton */}
              {loading && (
                <div className="space-y-3 py-4" aria-busy="true">
                  {[1, 2, 3, 4].map(i => (
                    <div key={i} className="flex items-center justify-between gap-4 rounded-2xl bg-white p-4 border border-gray-100">
                      <div className="flex items-center gap-3 flex-1">
                        <div className="skeleton h-8 w-8 rounded-lg shrink-0" />
                        <div className="space-y-2 flex-1 max-w-xs">
                          <div className="skeleton h-4 w-2/3 rounded-lg" />
                          <div className="skeleton h-3 w-1/3 rounded-lg" />
                        </div>
                      </div>
                      <div className="skeleton h-7 w-16 rounded-xl shrink-0" />
                    </div>
                  ))}
                </div>
              )}

              {/* Empty */}
              {!loading && selected && results.length === 0 && (
                <div className="p-10 bg-white rounded-2xl text-center text-gray-400 border border-dashed border-gray-200">
                  <div className="text-4xl mb-3">📋</div>
                  <p className="font-medium">لا توجد نتائج لهذا الاختبار حتى الآن</p>
                </div>
              )}

              {!loading && !selected && (
                <div className="p-10 bg-white rounded-2xl text-center text-gray-400 border border-dashed border-gray-200">
                  <div className="text-4xl mb-3">📊</div>
                  <p className="font-medium">اختر اختباراً من القائمة لعرض نتائجه</p>
                </div>
              )}

              {/* Results Table — desktop */}
              {!loading && results.length > 0 && (
                <>
                  {/* Desktop table */}
                  <div className="hidden sm:block overflow-auto bg-white rounded-2xl border border-gray-100 shadow-sm">
                    <table className="w-full text-right text-sm">
                      <thead>
                        <tr className="bg-sky-600 text-white">
                          <th className="px-4 py-3 font-bold rounded-tr-2xl">#</th>
                          <th className="px-4 py-3 font-bold">الاسم</th>
                          <th className="px-4 py-3 font-bold">الهاتف</th>
                          <th className="px-4 py-3 font-bold">الدرجة</th>
                          <th className="px-4 py-3 font-bold">الحد الأقصى</th>
                          <th className="px-4 py-3 font-bold rounded-tl-2xl">الوقت</th>
                        </tr>
                      </thead>
                      <tbody>
                        {results.map((r, idx) => (
                          <tr key={r.id} className={`border-t border-gray-100 ${idx % 2 === 0 ? 'bg-white' : 'bg-sky-50/50'}`}>
                            <td className="px-4 py-3 text-gray-400 font-medium">{idx + 1}</td>
                            <td className="px-4 py-3 font-medium text-gray-800">{r.studentName || '—'}</td>
                            <td className="px-4 py-3 text-gray-600" dir="ltr">{r.studentPhone || '—'}</td>
                            <td className="px-4 py-3">
                              {r.status === 'entered' ? (
                                <span className="font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-lg text-xs">👁️ فتح الرابط فقط</span>
                              ) : (
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-bold text-sky-700 bg-sky-50 px-2 py-1 rounded-lg">{r.score}</span>
                                  {r.screenshotUrl && (
                                    <button
                                      type="button"
                                      onClick={() => setPreviewScreenshot(r.screenshotUrl!)}
                                      className="text-xs font-bold text-teal-700 bg-teal-50 hover:bg-teal-100 px-2 py-1 rounded-lg transition-colors"
                                    >
                                      🖼️ صورة
                                    </button>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3 text-gray-600">{r.maxScore}</td>
                            <td className="px-4 py-3 text-gray-500 text-xs">{new Date(r.submittedAt).toLocaleString('ar-EG')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile: card list */}
                  <div className="sm:hidden space-y-3">
                    {results.map((r, idx) => (
                      <div key={r.id} className={`rounded-2xl border p-4 ${idx % 2 === 0 ? 'bg-white border-gray-100' : 'bg-sky-50/60 border-sky-100'}`}>
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-xs text-gray-400 font-medium">#{idx + 1}</span>
                          {r.status === 'entered' ? (
                            <span className="bg-amber-100 text-amber-700 font-bold text-xs px-3 py-1 rounded-xl">
                              👁️ فتح الرابط فقط
                            </span>
                          ) : (
                            <div className="flex items-center gap-2">
                              {r.screenshotUrl && (
                                <button
                                  type="button"
                                  onClick={() => setPreviewScreenshot(r.screenshotUrl!)}
                                  className="bg-teal-100 text-teal-700 font-bold text-xs px-2.5 py-1 rounded-xl"
                                >
                                  🖼️ الصورة
                                </button>
                              )}
                              <span className="bg-sky-100 text-sky-700 font-extrabold text-lg px-3 py-1 rounded-xl">
                                {r.score} / {r.maxScore}
                              </span>
                            </div>
                          )}
                        </div>
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2">
                            <span className="text-lg">👤</span>
                            <span className="font-bold text-gray-800">{r.studentName || '—'}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-lg">📱</span>
                            <span className="text-gray-600 text-sm" dir="ltr">{r.studentPhone || '—'}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-lg">🕐</span>
                            <span className="text-gray-400 text-xs">{new Date(r.submittedAt).toLocaleString('ar-EG')}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {previewScreenshot && createPortal(
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={() => setPreviewScreenshot(null)}>
          <div className="bg-white rounded-3xl p-6 max-w-2xl w-full shadow-2xl max-h-[90vh] overflow-y-auto overscroll-contain" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg text-gray-800">🖼️ صورة نتيجة الطالب</h3>
              <button onClick={() => setPreviewScreenshot(null)} className="text-gray-400 hover:text-gray-600 text-xl font-bold">✕</button>
            </div>
            {shotStatus === 'loading' && <div className="py-12 text-center text-gray-500 font-bold">جاري تحميل الصورة...</div>}
            {shotStatus === 'error' && <div className="py-8 text-center text-red-500 font-bold">تعذر تحميل الصورة</div>}
            {shotStatus === 'ready' && shotSrc && (
              <div className="flex justify-center">
                <img src={shotSrc} alt="نتيجة الطالب" className="max-w-full max-h-[70vh] rounded-xl border" />
              </div>
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default AdminExamResults;
