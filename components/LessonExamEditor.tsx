import React, { useState } from 'react';
import { compressImage, saveAsset, deleteAssets, isAssetRef, assetIdOf } from '../assetStore';

export interface LessonExamDraft {
    enabled: boolean;
    examId: string;
    title: string;
    timeLimitMinutes: number | null;
    externalLink: string;
    attachmentUrl: string;
    attachmentType: 'pdf' | 'image' | '';
    attachmentName: string;
    questions: {
        id: string;
        type: 'mcq' | 'text';
        prompt: string;
        promptType: 'text' | 'image';
        promptImageUrl: string;
        options: string[];
        correctOptionIndex: number;
        points: number;
    }[];
}

export const emptyLessonExamDraft = (): LessonExamDraft => ({
    enabled: false,
    examId: '',
    title: '',
    timeLimitMinutes: null,
    externalLink: '',
    attachmentUrl: '',
    attachmentType: '',
    attachmentName: '',
    questions: [],
});

interface Props {
    draft: LessonExamDraft;
    onChange: (next: LessonExamDraft) => void;
    onDeleteExam: () => void;
}

export const LessonExamEditor: React.FC<Props> = ({ draft, onChange, onDeleteExam }) => {
    const [uploading, setUploading] = useState(false);

    if (!draft.enabled) {
        return (
            <button
                type="button"
                onClick={() => onChange({ ...draft, enabled: true })}
                className="w-full py-3 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-xl font-bold hover:bg-indigo-100 transition-all flex items-center justify-center gap-2 text-sm"
            >
                + إنشاء اختبار لهذا الفيديو (اختياري)
            </button>
        );
    }

    const genQId = () => `q-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const addQuestion = () => {
        onChange({
            ...draft,
            questions: [
                ...draft.questions,
                {
                    id: genQId(),
                    type: 'mcq',
                    prompt: '',
                    promptType: 'text',
                    promptImageUrl: '',
                    options: ['', '', '', ''],
                    correctOptionIndex: 0,
                    points: 1,
                },
            ],
        });
    };

    const updateQuestion = (id: string, patch: Partial<LessonExamDraft['questions'][number]>) => {
        onChange({
            ...draft,
            questions: draft.questions.map(q => (q.id === id ? { ...q, ...patch } : q)),
        });
    };

    const removeQuestion = (id: string) => {
        onChange({
            ...draft,
            questions: draft.questions.filter(q => q.id !== id),
        });
    };

    const handleAttachmentUpload = async (file: File | null) => {
        if (!file) return;
        const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
        const isImg = file.type.startsWith('image/');
        if (!isPdf && !isImg) {
            alert('يرجى اختيار ملف PDF أو صورة فقط');
            return;
        }
        setUploading(true);
        try {
            const dataUrl = await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = ev => resolve(ev.target?.result as string);
                reader.onerror = () => reject(new Error('تعذر قراءة الملف'));
                reader.readAsDataURL(file);
            });
            const processed = isImg ? await compressImage(dataUrl, 1200, 0.82) : dataUrl;
            const storedUrl = await saveAsset(processed);
            if (isAssetRef(draft.attachmentUrl)) {
                deleteAssets([assetIdOf(draft.attachmentUrl)]).catch(() => undefined);
            }
            onChange({
                ...draft,
                attachmentUrl: storedUrl,
                attachmentType: isPdf ? 'pdf' : 'image',
                attachmentName: file.name,
            });
        } catch (err: any) {
            console.error(err);
            alert(err?.message || 'فشل رفع الملف');
        } finally {
            setUploading(false);
        }
    };

    return (
        <div className="bg-indigo-50/60 border border-indigo-200 rounded-2xl p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
                <h4 className="font-bold text-indigo-900">📝 اختبار الدرس</h4>
                <button
                    type="button"
                    onClick={onDeleteExam}
                    className="px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 font-bold text-xs border border-red-200 transition-colors"
                >
                    ✕ إزالة من الفيديو
                </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                    type="text"
                    value={draft.title}
                    onChange={e => onChange({ ...draft, title: e.target.value })}
                    placeholder="عنوان الاختبار (مثلاً: اختبار على الدرس)"
                    className="w-full p-2.5 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                <input
                    type="number"
                    min={1}
                    value={draft.timeLimitMinutes ?? ''}
                    onChange={e => onChange({ ...draft, timeLimitMinutes: e.target.value ? Number(e.target.value) : null })}
                    placeholder="زمن الاختبار بالدقائق (اختياري)"
                    className="w-full p-2.5 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                <input
                    type="url"
                    dir="ltr"
                    value={draft.externalLink}
                    onChange={e => onChange({ ...draft, externalLink: e.target.value })}
                    placeholder="رابط اختبار خارجي (مثل Google Forms أو muse.ai - اختياري)"
                    className="w-full sm:col-span-2 p-2.5 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-indigo-500/20 text-right"
                />
            </div>

            {/* PDF or Image Attachment */}
            <div className="bg-white border border-gray-200 rounded-xl p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-gray-700">إرفاق الاختبار كـ PDF أو صورة (اختياري)</span>
                    <label className="cursor-pointer px-3 py-1.5 bg-sky-50 hover:bg-sky-100 text-sky-700 font-bold rounded-lg text-xs border border-sky-200 transition-colors">
                        {uploading ? '⏳ جاري الرفع...' : '📎 اختر PDF أو صورة'}
                        <input
                            type="file"
                            accept="application/pdf,image/*"
                            className="hidden"
                            disabled={uploading}
                            onChange={e => {
                                handleAttachmentUpload(e.target.files?.[0] || null);
                                e.target.value = '';
                            }}
                        />
                    </label>
                </div>
                {draft.attachmentUrl && (
                    <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs">
                        <span className="font-bold text-emerald-700 truncate">
                            {draft.attachmentType === 'pdf' ? '📄' : '🖼️'} تم إرفاق: {draft.attachmentName || (draft.attachmentType === 'pdf' ? 'ملف PDF' : 'صورة')}
                        </span>
                        <button
                            type="button"
                            onClick={() => {
                                if (isAssetRef(draft.attachmentUrl)) {
                                    deleteAssets([assetIdOf(draft.attachmentUrl)]).catch(() => undefined);
                                }
                                onChange({ ...draft, attachmentUrl: '', attachmentType: '', attachmentName: '' });
                            }}
                            className="text-red-500 hover:text-red-700 font-bold shrink-0"
                        >
                            إزالة
                        </button>
                    </div>
                )}
            </div>

            {/* Questions */}
            <div className="space-y-3">
                <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-indigo-900">الأسئلة ({draft.questions.length})</span>
                    <button
                        type="button"
                        onClick={addQuestion}
                        className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-colors"
                    >
                        + أضف سؤال
                    </button>
                </div>

                {draft.questions.map((q, idx) => (
                    <div key={q.id} className="p-3 bg-white border border-gray-200 rounded-xl space-y-2.5">
                        <div className="flex items-center justify-between">
                            <strong className="text-xs text-indigo-700">سؤال {idx + 1}</strong>
                            <button
                                type="button"
                                onClick={() => removeQuestion(q.id)}
                                className="text-red-500 hover:text-red-700 text-xs font-bold"
                            >
                                ✕ حذف
                            </button>
                        </div>

                        <div className="flex items-center gap-4 text-xs">
                            <label className="flex items-center gap-1.5 cursor-pointer">
                                <input
                                    type="radio"
                                    name={`l-qtype-${q.id}`}
                                    checked={q.promptType !== 'image'}
                                    onChange={() => updateQuestion(q.id, { promptType: 'text' })}
                                />
                                نص
                            </label>
                            <label className="flex items-center gap-1.5 cursor-pointer">
                                <input
                                    type="radio"
                                    name={`l-qtype-${q.id}`}
                                    checked={q.promptType === 'image'}
                                    onChange={() => updateQuestion(q.id, { promptType: 'image' })}
                                />
                                صورة
                            </label>
                        </div>

                        {q.promptType !== 'image' ? (
                            <input
                                type="text"
                                className="w-full p-2 border border-gray-200 rounded-lg text-sm outline-none"
                                placeholder="نص السؤال"
                                value={q.prompt}
                                onChange={e => updateQuestion(q.id, { prompt: e.target.value })}
                            />
                        ) : (
                            <div className="space-y-2">
                                <input
                                    type="file"
                                    accept="image/*"
                                    className="w-full text-xs"
                                    onChange={e => {
                                        const file = e.target.files?.[0];
                                        if (!file) return;
                                        const reader = new FileReader();
                                        reader.onload = ev => {
                                            const dataUrl = ev.target?.result as string;
                                            compressImage(dataUrl, 1100, 0.8).then(small =>
                                                updateQuestion(q.id, { promptImageUrl: small })
                                            );
                                        };
                                        reader.readAsDataURL(file);
                                    }}
                                />
                                {q.promptImageUrl && (
                                    <img src={q.promptImageUrl} alt="preview" className="max-h-28 rounded-lg border mx-auto" />
                                )}
                            </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {q.options.map((opt, i) => (
                                <div key={i} className="flex items-center gap-1.5">
                                    <input
                                        type="text"
                                        className="flex-1 p-1.5 border border-gray-200 rounded-lg text-xs outline-none"
                                        placeholder={`اختيار ${i + 1}`}
                                        value={opt}
                                        onChange={e => {
                                            const nextOpts = [...q.options];
                                            nextOpts[i] = e.target.value;
                                            updateQuestion(q.id, { options: nextOpts });
                                        }}
                                    />
                                    <label className="text-[11px] flex items-center gap-1 shrink-0 cursor-pointer">
                                        <input
                                            type="radio"
                                            name={`l-correct-${q.id}`}
                                            checked={q.correctOptionIndex === i}
                                            onChange={() => updateQuestion(q.id, { correctOptionIndex: i })}
                                        />
                                        صحيح
                                    </label>
                                </div>
                            ))}
                        </div>

                        <div className="flex items-center gap-2">
                            <label className="text-xs text-gray-600">النقاط:</label>
                            <input
                                type="number"
                                min={0}
                                value={q.points}
                                onChange={e => updateQuestion(q.id, { points: Number(e.target.value) })}
                                className="p-1.5 border border-gray-200 rounded-lg w-20 text-xs"
                            />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};
