import { compressImage, saveAsset, deleteAssets, isAssetRef, assetIdOf } from '../assetStore';
import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useExamStore } from '../useExamStore';
import { useContentStore } from '../useContentStore';
import { Exam, PrepLevel } from '../types';

const AdminExams: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { exams, createExam, updateExam, deleteExam } = useExamStore();
  const { levels } = useContentStore();
  const requestedLevel = searchParams.get('level') as PrepLevel | null;
  const validRequestedLevel = requestedLevel && ['1st-prep', '2nd-prep', '3rd-prep', '1st-sec', '2nd-sec'].includes(requestedLevel)
    ? requestedLevel
    : '1st-prep';

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [externalLink, setExternalLink] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [attachmentType, setAttachmentType] = useState<'pdf' | 'image' | ''>('');
  const [attachmentName, setAttachmentName] = useState('');
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [levelId, setLevelId] = useState<PrepLevel>(validRequestedLevel);
  const [timeLimit, setTimeLimit] = useState<number | null>(null);
  const [questions, setQuestions] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [publishNow, setPublishNow] = useState(true);
  const [editingExamId, setEditingExamId] = useState<string | null>(null);
  const [listLevelFilter, setListLevelFilter] = useState<'all' | PrepLevel>(requestedLevel ? validRequestedLevel : 'all');

  const levelLabel = (lvl: PrepLevel | string) =>
    lvl === '1st-prep'
      ? 'الصف الأول الإعدادي'
      : lvl === '2nd-prep'
        ? 'الصف الثاني الإعدادي'
        : lvl === '3rd-prep'
          ? 'الصف الثالث الإعدادي'
          : lvl === '1st-sec'
            ? 'الصف الأول الثانوي'
            : lvl === '2nd-sec'
              ? 'الصف الثاني الثانوي'
              : lvl;

  const filteredExams = listLevelFilter === 'all' ? exams : exams.filter(ex => ex.levelId === listLevelFilter);

  useEffect(() => {
    if (sessionStorage.getItem('admin_authenticated') !== 'true') {
      navigate('/admin-login');
    }
  }, [navigate]);

  const genId = () => `q-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

  const addQuestion = () => {
    setQuestions(qs => [...qs, {
      id: genId(),
      type: 'mcq',
      prompt: '',
      promptType: 'text', // 'text' or 'image'
      promptImageUrl: '',
      options: ['', '', '', ''],
      correctOptionIndex: 0,
      points: 1
    }]);
  };

  const updateQuestion = (id: string, patch: any) => {
    setQuestions(qs => qs.map(q => q.id === id ? { ...q, ...patch } : q));
  };

  const removeQuestion = (id: string) => setQuestions(qs => qs.filter(q => q.id !== id));

  const handleAttachmentUpload = async (file: File | null) => {
    if (!file) return;
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const isImg = file.type.startsWith('image/');
    if (!isPdf && !isImg) {
      alert('يرجى اختيار ملف PDF أو صورة فقط');
      return;
    }
    setUploadingAttachment(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (ev) => resolve(ev.target?.result as string);
        reader.onerror = () => reject(new Error('تعذر قراءة الملف'));
        reader.readAsDataURL(file);
      });
      const processed = isImg ? await compressImage(dataUrl, 1200, 0.82) : dataUrl;
      const storedUrl = await saveAsset(processed);
      if (isAssetRef(attachmentUrl)) {
        deleteAssets([assetIdOf(attachmentUrl)]).catch(() => undefined);
      }
      setAttachmentUrl(storedUrl);
      setAttachmentType(isPdf ? 'pdf' : 'image');
      setAttachmentName(file.name);
    } catch (err: any) {
      console.error(err);
      alert(err?.message || 'فشل رفع الملف');
    } finally {
      setUploadingAttachment(false);
    }
  };

  const clearAttachment = () => {
    if (isAssetRef(attachmentUrl)) {
      deleteAssets([assetIdOf(attachmentUrl)]).catch(() => undefined);
    }
    setAttachmentUrl('');
    setAttachmentType('');
    setAttachmentName('');
  };

  const resetForm = () => {
    setEditingExamId(null);
    setTitle('');
    setDescription('');
    setExternalLink('');
    setAttachmentUrl('');
    setAttachmentType('');
    setAttachmentName('');
    setTimeLimit(null);
    setQuestions([]);
    setPublishNow(true);
  };

  const startEditExam = (ex: Exam) => {
    setEditingExamId(ex.id);
    setTitle(ex.title || '');
    setDescription(ex.description || '');
    setExternalLink(ex.externalLink || '');
    setAttachmentUrl(ex.attachmentUrl || '');
    setAttachmentType(ex.attachmentType || '');
    setAttachmentName(
      ex.attachmentUrl
        ? ex.attachmentType === 'image'
          ? 'صورة مرفقة'
          : 'ملف PDF مرفق'
        : ''
    );
    setLevelId(ex.levelId);
    setTimeLimit(ex.timeLimitMinutes ?? null);
    setQuestions(
      (ex.questions || []).map(q => ({
        id: q.id,
        type: q.type || 'mcq',
        prompt: q.prompt || '',
        promptType: q.promptType || 'text',
        promptImageUrl: q.promptImageUrl || '',
        options: q.options || ['', '', '', ''],
        correctOptionIndex: q.correctOptionIndex ?? 0,
        points: q.points ?? 1,
      }))
    );
    setPublishNow(Boolean(ex.published));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSave = async () => {
    const trimmedLink = externalLink.trim();
    if (!title.trim()) return alert('يرجى إدخال عنوان الاختبار');
    if (questions.length === 0 && !trimmedLink && !attachmentUrl) {
      return alert('يرجى إضافة سؤال واحد على الأقل، أو إدخال رابط الاختبار، أو إرفاق ملف PDF / صورة');
    }
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        levelId,
        questions: questions.map(q => ({
          id: q.id,
          type: q.type,
          prompt: q.prompt,
          promptType: q.promptType || 'text',
          promptImageUrl: q.promptImageUrl || '',
          options: q.options,
          correctOptionIndex: q.correctOptionIndex,
          points: q.points
        })),
        externalLink: trimmedLink,
        attachmentUrl,
        ...(attachmentUrl && attachmentType ? { attachmentType: attachmentType as 'pdf' | 'image' } : {}),
        timeLimitMinutes: timeLimit,
        published: publishNow
      };

      if (editingExamId) {
        await updateExam(editingExamId, payload);
        resetForm();
        alert('تم تعديل الاختبار بنجاح ✓');
      } else {
        await createExam(payload);
        resetForm();
        alert(publishNow ? 'تم إنشاء الاختبار ونشره للطلاب' : 'تم إنشاء الاختبار كمسودة');
      }
    } catch (err) {
      console.error(err);
      alert(editingExamId ? 'فشل تعديل الاختبار' : 'فشل إنشاء الاختبار');
    } finally { setSaving(false); }
  };

  return (
    <div className="min-h-screen pb-20 relative z-10">
      <div className="page-banner pt-16 pb-28 text-white text-center px-4">
        <h1 className="text-4xl md:text-5xl font-extrabold mb-3">إدارة الاختبارات</h1>
        <p className="text-sky-100 text-xl">أنشئ اختبارات لتتبع مستوى الطلاب</p>
        <button onClick={() => navigate(-1)} className="mt-8 inline-block bg-white/10 hover:bg-white/20 px-6 py-2 rounded-full transition-all">
          ← العودة للخلف
        </button>
      </div>

      <div className="max-w-6xl mx-auto px-4 -mt-10">
        <div className="bg-glass rounded-2xl shadow-lg p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h3 className="text-xl font-bold">{editingExamId ? '✏️ تعديل الاختبار' : 'إنشاء اختبار جديد'}</h3>
            {editingExamId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-sm font-bold transition-colors"
              >
                ✕ إلغاء التعديل
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input className="p-3 rounded-xl border" placeholder="عنوان الاختبار" value={title} onChange={e=>setTitle(e.target.value)} />
            <select className="p-3 rounded-xl border" value={levelId} onChange={e=>setLevelId(e.target.value as PrepLevel)}>
              {levels.map(l => <option key={l.id} value={l.id}>{l.titleAr}</option>)}
            </select>
            <input type="number" min={1} className="p-3 rounded-xl border" placeholder="زمن الاختبار (دقائق)" value={timeLimit ?? ''} onChange={e=>setTimeLimit(e.target.value ? Number(e.target.value) : null)} />
            <input className="p-3 rounded-xl border col-span-1 md:col-span-2" placeholder="وصف الاختبار (اختياري)" value={description} onChange={e=>setDescription(e.target.value)} />
            <input
              type="url"
              dir="ltr"
              className="p-3 rounded-xl border col-span-1 md:col-span-2 text-right"
              placeholder="رابط الاختبار (مثل Google Forms أو رابط خارجي - اختياري)"
              value={externalLink}
              onChange={e => setExternalLink(e.target.value)}
            />
            <div className="col-span-1 md:col-span-2 rounded-xl border bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-gray-700">إرفاق ملف الاختبار (PDF أو صورة - اختياري)</p>
                  <p className="text-xs text-gray-400 mt-0.5">يمكنك رفع الاختبار كملف PDF أو صورة للطلاب</p>
                </div>
                <label className="cursor-pointer px-4 py-2 bg-sky-50 hover:bg-sky-100 text-sky-700 font-bold rounded-xl text-sm transition-colors border border-sky-200">
                  {uploadingAttachment ? '⏳ جاري الرفع...' : '📎 اختر PDF أو صورة'}
                  <input
                    type="file"
                    accept="application/pdf,image/*"
                    className="hidden"
                    disabled={uploadingAttachment}
                    onChange={e => {
                      const f = e.target.files?.[0] || null;
                      handleAttachmentUpload(f);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              {attachmentUrl && (
                <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-sm">
                  <span className="font-bold text-emerald-700 truncate">
                    {attachmentType === 'pdf' ? '📄' : '🖼️'} تم إرفاق: {attachmentName || (attachmentType === 'pdf' ? 'ملف PDF' : 'صورة')}
                  </span>
                  <button
                    type="button"
                    onClick={clearAttachment}
                    className="text-red-500 hover:text-red-700 font-bold shrink-0"
                  >
                    إزالة
                  </button>
                </div>
              )}
            </div>
            <label className="col-span-1 md:col-span-2 flex items-center gap-3 rounded-xl border bg-white p-3">
              <input type="checkbox" checked={publishNow} onChange={e => setPublishNow(e.target.checked)} />
              <span className="font-bold text-gray-700">نشر الاختبار للطلاب فور الإنشاء</span>
            </label>
          </div>

          <div className="mt-6">
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-bold">الأسئلة</h4>
              <button onClick={addQuestion} className="px-4 py-2 bg-sky-600 text-white rounded-xl">أضف سؤال</button>
            </div>

            <div className="space-y-4">
              {questions.map((q, idx) => (
                <div key={q.id} className="p-4 border rounded-xl bg-white">
                  <div className="flex items-center justify-between mb-3">
                    <strong>سؤال {idx+1}</strong>
                    <button onClick={() => removeQuestion(q.id)} className="text-red-500 text-sm">حذف</button>
                  </div>

                  {/* Prompt Type Toggle */}
                  <div className="flex items-center gap-3 mb-3 p-2 bg-gray-50 rounded">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="radio" name={`type-${q.id}`} checked={q.promptType !== 'image'} onChange={()=>updateQuestion(q.id, { promptType: 'text' })} />
                      <span className="text-sm">نص</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="radio" name={`type-${q.id}`} checked={q.promptType === 'image'} onChange={()=>updateQuestion(q.id, { promptType: 'image' })} />
                      <span className="text-sm">صورة</span>
                    </label>
                  </div>

                  {/* Text or Image Prompt */}
                  {q.promptType !== 'image' ? (
                    <input className="w-full p-2 border rounded mt-2 mb-3" placeholder="نص السؤال" value={q.prompt} onChange={e=>updateQuestion(q.id, { prompt: e.target.value })} />
                  ) : (
                    <div className="mt-2 mb-3">
                      <input type="file" accept="image/*" className="w-full p-2 border rounded" onChange={e=>{
                        const file = e.target.files?.[0];
                        if (file) {
                          const reader = new FileReader();
                          reader.onload = (ev) => {
                            const dataUrl = ev.target?.result as string;
                            // shrink before saving so exams load fast for students
                            compressImage(dataUrl, 1100, 0.8).then(small => updateQuestion(q.id, { promptImageUrl: small }));
                          };
                          reader.readAsDataURL(file);
                        }
                      }} />
                      {q.promptImageUrl && (
                        <div className="mt-2 p-2 bg-gray-50 rounded flex items-center justify-center">
                          <img src={q.promptImageUrl} alt="preview" className="max-w-xs max-h-32 rounded" />
                        </div>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {q.options.map((opt: string, i: number) => (
                      <div key={i} className="flex items-center gap-2">
                        <input className="flex-1 p-2 border rounded" value={opt} onChange={e=>{
                          const newOpts = [...q.options]; newOpts[i] = e.target.value; updateQuestion(q.id, { options: newOpts });
                        }} />
                        <label className="text-sm">صحيح
                          <input type="radio" name={`correct-${q.id}`} checked={q.correctOptionIndex===i} onChange={()=>updateQuestion(q.id, { correctOptionIndex: i })} className="mx-2" />
                        </label>
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <label className="text-sm">النقاط:</label>
                    <input type="number" min={0} value={q.points} onChange={e=>updateQuestion(q.id, { points: Number(e.target.value) })} className="p-2 border rounded w-24" />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button onClick={handleSave} disabled={saving} className="px-6 py-3 bg-green-600 hover:bg-green-700 text-white rounded-xl font-bold transition-colors">
                {saving ? 'جاري الحفظ...' : editingExamId ? '✓ حفظ التعديلات' : 'إنشاء الاختبار'}
              </button>
              {editingExamId && (
                <button type="button" onClick={resetForm} className="px-6 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-bold transition-colors">
                  إلغاء
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="mt-8 bg-glass rounded-2xl shadow-lg p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <h3 className="text-xl font-bold">الاختبارات المنشأة</h3>
          </div>

          {/* Grade Level Filter Tabs */}
          <div className="flex flex-wrap gap-2 pb-4 mb-4 border-b border-gray-200/80">
            {(
              [
                { id: 'all', label: 'الكل' },
                { id: '1st-prep', label: 'الصف الأول الإعدادي' },
                { id: '2nd-prep', label: 'الصف الثاني الإعدادي' },
                { id: '3rd-prep', label: 'الصف الثالث الإعدادي' },
                { id: '1st-sec', label: 'الصف الأول الثانوي' },
                { id: '2nd-sec', label: 'الصف الثاني الثانوي' },
              ] as const
            ).map(tab => {
              const count = tab.id === 'all' ? exams.length : exams.filter(ex => ex.levelId === tab.id).length;
              const active = listLevelFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setListLevelFilter(tab.id)}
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

          <div className="space-y-3">
            {filteredExams.length === 0 && (
              <div className="text-gray-500 py-6 text-center">
                {exams.length === 0 ? 'لا توجد اختبارات بعد.' : 'لا توجد اختبارات في هذه المرحلة.'}
              </div>
            )}
            {filteredExams.map(ex => (
              <div key={ex.id} className="p-4 bg-white rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="font-bold">{ex.title}</div>
                  <div className="text-sm text-gray-500 flex flex-wrap items-center gap-2 mt-1">
                    <span className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded-md text-xs font-bold">{levelLabel(ex.levelId)}</span>
                    <span>أسئلة: {ex.questions?.length ?? 0}</span>
                    {ex.externalLink && <span className="px-2 py-0.5 bg-sky-50 text-sky-700 rounded-md text-xs font-bold">🔗 رابط اختبار</span>}
                    {ex.attachmentUrl && (
                      <span className="px-2 py-0.5 bg-teal-50 text-teal-700 rounded-md text-xs font-bold">
                        {ex.attachmentType === 'image' ? '🖼️ صورة مرفقة' : '📄 ملف PDF'}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startEditExam(ex)}
                    className="px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-700 rounded-md font-bold text-sm transition-colors"
                  >
                    ✏️ تعديل
                  </button>
                  <button onClick={async ()=>{ await updateExam(ex.id, { published: !ex.published }); alert('تم التحديث'); }} className="px-3 py-2 bg-sky-50 hover:bg-sky-100 text-sky-600 rounded-md font-bold text-sm transition-colors">{ex.published ? 'إلغاء النشر' : 'نشر'}</button>
                  <button onClick={async ()=>{ if(confirm('حذف الاختبار؟')){ if (editingExamId === ex.id) resetForm(); await deleteExam(ex.id); alert('تم الحذف'); } }} className="px-3 py-2 bg-red-50 hover:bg-red-100 text-red-600 rounded-md font-bold text-sm transition-colors">حذف</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminExams;
