
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, Link } from 'react-router-dom';
import { useContentStore } from '../useContentStore';
import { useExamStore } from '../useExamStore';
import { PrepLevel, Lesson } from '../types';
import { isUploadedFile } from '../assetStore';
import { DEFAULT_SITE_SETTINGS } from '../constants';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { auth } from '../firebase';
import {
    isBiometricSupported,
    hasRegisteredBiometric,
    registerBiometric,
    clearBiometric
} from '../biometricAuth';
import { LessonExamEditor, LessonExamDraft, emptyLessonExamDraft } from './LessonExamEditor';

const DRIVE_NOTES_FOLDER_URL = 'https://drive.google.com/drive/folders/1XXTvPHiqoZMDEGptB9Ax6M6_LUk32E0H';

// Converts any YouTube URL format to embed format
function convertToEmbedUrl(url: string): string {
    if (!url) return '';
    const trimmed = url.trim();

    // Already in embed format
    if (trimmed.includes('youtube.com/embed/')) return trimmed;

    // Regular watch URL: https://www.youtube.com/watch?v=VIDEO_ID
    const watchMatch = trimmed.match(/(?:youtube\.com\/watch\?v=)([a-zA-Z0-9_-]+)/);
    if (watchMatch) return `https://www.youtube.com/embed/${watchMatch[1]}`;

    // Short URL: https://youtu.be/VIDEO_ID
    const shortMatch = trimmed.match(/(?:youtu\.be\/)([a-zA-Z0-9_-]+)/);
    if (shortMatch) return `https://www.youtube.com/embed/${shortMatch[1]}`;

    // Return as-is if not a recognized YouTube format
    return trimmed;
}

const AdminDashboard: React.FC = () => {
    const navigate = useNavigate();
    const {
        levels,
        siteSettings,
        addLesson,
        removeLesson,
        updateLesson,
        resetToDefaults,
        updateLevelImage,
        updateSiteSettings,
        optimizeContent,
        heavyBytes
    } = useContentStore();
    const { exams, createExam, updateExam } = useExamStore();
    const [activeTab, setActiveTab] = useState<PrepLevel>('1st-prep');
    const [addMode, setAddMode] = useState<'video' | 'pdf' | null>(null);
    const [deleteConfirm, setDeleteConfirm] = useState<{ levelId: string; lessonId: string } | null>(null);
    const [showResetConfirm, setShowResetConfirm] = useState(false);
    const [resetPassword, setResetPassword] = useState('');
    const [resetPasswordError, setResetPasswordError] = useState('');
    const [biometricSupported, setBiometricSupported] = useState(false);
    const [biometricEnabled, setBiometricEnabled] = useState(() => hasRegisteredBiometric());
    const [biometricBusy, setBiometricBusy] = useState(false);
    const [successMsg, setSuccessMsg] = useState('');
    const [editingLesson, setEditingLesson] = useState<{ levelId: string; lessonId: string } | null>(null);
    const [showImageSettings, setShowImageSettings] = useState(false);

    // Form state
    const [newTitle, setNewTitle] = useState('');
    const [newVideoUrl, setNewVideoUrl] = useState('');
    const [newPdfUrl, setNewPdfUrl] = useState('');
    const [newDescription, setNewDescription] = useState('');
    const [newCode, setNewCode] = useState('');
    const [newIsPublic, setNewIsPublic] = useState(true);
    const [newCover, setNewCover] = useState<string | null>(null);
    const [newPdfSource, setNewPdfSource] = useState<'link' | 'upload'>('link');
    // Multiple videos support
    const [newVideos, setNewVideos] = useState<{ id: string; title: string; videoUrl: string; description: string; source: 'link' | 'upload' }[]>([]);
    const [newPdfs, setNewPdfs] = useState<{ id: string; title: string; pdfUrl: string; source: 'link' | 'upload' }[]>([]);
    const [examDraft, setExamDraft] = useState<LessonExamDraft>(emptyLessonExamDraft);
    // Codes generation state
    const [codesModalOpen, setCodesModalOpen] = useState(false);
    const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
    const [generateCount, setGenerateCount] = useState<number>(5);
    const [generatedCodesPreview, setGeneratedCodesPreview] = useState<string[]>([]);

    // Auth guard
    useEffect(() => {
        if (sessionStorage.getItem('admin_authenticated') !== 'true') {
            navigate('/admin-login');
        }
    }, [navigate]);

    const openResetConfirmModal = () => {
        setResetPassword('');
        setResetPasswordError('');
        setShowResetConfirm(true);
    };

    const closeResetConfirmModal = () => {
        setShowResetConfirm(false);
        setResetPassword('');
        setResetPasswordError('');
    };

    useEffect(() => {
        window.addEventListener('open-admin-reset-confirm', openResetConfirmModal);
        return () => window.removeEventListener('open-admin-reset-confirm', openResetConfirmModal);
    }, []);

    useEffect(() => {
        isBiometricSupported().then(setBiometricSupported);
    }, []);

    const handleToggleBiometric = async () => {
        if (biometricBusy) return;
        if (biometricEnabled) {
            clearBiometric();
            setBiometricEnabled(false);
            showSuccess('تم إلغاء الدخول بالبصمة من هذا الجهاز');
            return;
        }
        setBiometricBusy(true);
        try {
            await registerBiometric();
            setBiometricEnabled(true);
            showSuccess('تم تفعيل الدخول بالبصمة على هذا الجهاز ✓');
        } catch (err) {
            console.error(err);
            alert('تعذر تفعيل البصمة. تأكد من تفعيل بصمة/قفل الشاشة على هاتفك.');
        } finally {
            setBiometricBusy(false);
        }
    };

    useEffect(() => {
        const anyModalOpen = Boolean(editingLesson || deleteConfirm || codesModalOpen || showResetConfirm);
        if (!anyModalOpen) return;
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = prevOverflow;
        };
    }, [editingLesson, deleteConfirm, codesModalOpen, showResetConfirm]);

    const activeLevel = levels.find(l => l.id === activeTab);

    const [saving, setSaving] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [optimizeMsg, setOptimizeMsg] = useState('');
    const [optimizing, setOptimizing] = useState(false);

    const showError = (err: any) => {
        console.error(err);
        setErrorMsg(err?.message || 'حدث خطأ أثناء الحفظ');
        setTimeout(() => setErrorMsg(''), 7000);
    };

    const handleOptimize = async () => {
        setOptimizing(true);
        setOptimizeMsg('جاري البدء...');
        try {
            const r = await optimizeContent(setOptimizeMsg);
            setOptimizeMsg('');
            showSuccess(`تم التحسين ✓ (${r.files} ملف، ${r.images} صورة) — المنصة الآن أسرع بكثير`);
        } catch (err) {
            setOptimizeMsg('');
            const message = err instanceof Error ? err.message : String(err);
            if (/permission[_ -]?denied|PERMISSION_DENIED/i.test(message)) {
                showError(new Error('تعذر تحسين الملفات لأن قواعد Firebase ترفض الوصول لمسار lesson_assets أو platform_content. افتح Firebase Console وحدّث قواعد Realtime Database للسماح بالقراءة والكتابة لهذه المسارات.'));
            } else {
                showError(err);
            }
        } finally {
            setOptimizing(false);
        }
    };

    const saveLessonExam = async (targetLevelId: PrepLevel, lessonTitle: string) => {
        if (!examDraft.enabled) {
            return { examId: '', examUrl: '', examTitle: '' };
        }

        const hasContent =
            examDraft.questions.length > 0 ||
            Boolean(examDraft.externalLink.trim()) ||
            Boolean(examDraft.attachmentUrl) ||
            Boolean(examDraft.title.trim());

        if (!hasContent) {
            return { examId: '', examUrl: '', examTitle: '' };
        }

        const payload = {
            title: examDraft.title.trim() || `اختبار: ${lessonTitle.trim()}`,
            description: `اختبار تابع لدرس: ${lessonTitle.trim()}`,
            levelId: targetLevelId,
            questions: examDraft.questions.map(q => ({
                id: q.id,
                type: q.type,
                prompt: q.prompt,
                promptType: q.promptType || 'text',
                promptImageUrl: q.promptImageUrl || '',
                options: q.options,
                correctOptionIndex: q.correctOptionIndex,
                points: q.points,
            })),
            ...(examDraft.externalLink.trim() ? { externalLink: examDraft.externalLink.trim() } : {}),
            ...(examDraft.attachmentUrl && examDraft.attachmentType
                ? { attachmentUrl: examDraft.attachmentUrl, attachmentType: examDraft.attachmentType as 'pdf' | 'image' }
                : {}),
            timeLimitMinutes: examDraft.timeLimitMinutes,
            published: true,
        };

        if (examDraft.examId) {
            await updateExam(examDraft.examId, payload);
            return { examId: examDraft.examId, examUrl: '', examTitle: payload.title };
        }

        const createdId = await createExam(payload);
        return { examId: createdId, examUrl: '', examTitle: payload.title };
    };

    const handleDeleteDraftExam = () => {
        if (examDraft.examId && !window.confirm('هل أنت متأكد من إزالة الاختبار من هذا الفيديو؟ (سيظل الاختبار محفوظاً في صفحة الاختبارات)')) return;
        setExamDraft(emptyLessonExamDraft());
    };

    const handleAddLesson = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newTitle.trim() || saving) return;

        const lessonId = `${activeTab.charAt(0)}-${Date.now()}`;
        const formattedVideos = addMode === 'video' ? newVideos.map(v => ({
            id: v.id,
            title: v.title.trim(),
            videoUrl: v.source === 'link' ? convertToEmbedUrl(v.videoUrl) : v.videoUrl,
            description: v.description.trim()
        })) : [];

        const formattedPdfs = newPdfs.map(p => {
            const t = p.title.trim();
            const u = p.pdfUrl.trim();
            const isTitleUrl = /^https?:\/\//i.test(t);
            return {
                id: p.id,
                title: (!u && isTitleUrl) ? 'مذكرة PDF' : t,
                pdfUrl: u || (isTitleUrl ? t : '')
            };
        }).filter(p => p.pdfUrl || p.title);

        setSaving(true);
        try {
            const examMeta = addMode === 'video' ? await saveLessonExam(activeTab, newTitle) : { examId: '', examUrl: '', examTitle: '' };

            const lessonData: any = {
                id: lessonId,
                title: newTitle.trim(),
                pdfUrl: formattedPdfs.length > 0 ? formattedPdfs[0].pdfUrl : (addMode === 'pdf' ? newPdfUrl.trim() : ''),
                description: newDescription.trim(),
                code: newIsPublic ? '' : newCode.trim(),
                codes: newIsPublic ? [] : (newCode.trim() ? [{ value: newCode.trim(), used: false }] : []),
            };

            if (formattedVideos.length > 0) lessonData.videos = formattedVideos;
            if (formattedPdfs.length > 0) lessonData.pdfFiles = formattedPdfs;
            if (examMeta.examId) lessonData.examId = examMeta.examId;
            if (examMeta.examUrl) lessonData.examUrl = examMeta.examUrl;
            if (examMeta.examTitle) lessonData.examTitle = examMeta.examTitle;
            if (newCover) lessonData.coverImage = newCover;

            await addLesson(activeTab, lessonData);
        } catch (err) {
            setSaving(false);
            showError(err);
            return;
        }
        setSaving(false);

        // Reset form
        setNewTitle('');
        setNewVideos([]);
        setNewPdfUrl('');
        setNewPdfs([]);
        setExamDraft(emptyLessonExamDraft());
        setNewDescription('');
        setNewCode('');
        setNewIsPublic(true);
        setNewCover(null);
        setAddMode(null);
        showSuccess('تم إضافة الدرس بنجاح ✓');
    };

    const handleDelete = () => {
        if (deleteConfirm) {
            removeLesson(deleteConfirm.levelId, deleteConfirm.lessonId);
            setDeleteConfirm(null);
            showSuccess('تم حذف الدرس بنجاح ✓');
        }
    };

    const openEditLesson = (levelId: string, lessonId: string) => {
        const lesson = levels.find(l => l.id === levelId)?.lessons.find(ls => ls.id === lessonId);
        if (lesson) {
            setNewTitle(lesson.title);
            setNewPdfUrl(lesson.pdfUrl || '');
            setNewDescription(lesson.description || '');
            setNewCode(lesson.code || '');
            setNewCover(lesson.coverImage || null);
            setNewIsPublic(!lesson.code && (!lesson.codes || lesson.codes.length === 0));

            // Map existing videos or fallback to legacy videoUrl
            if (lesson.videos && lesson.videos.length > 0) {
                setNewVideos(lesson.videos.map(v => ({
                    ...v,
                    source: isUploadedFile(v.videoUrl) ? 'upload' : 'link'
                } as any)));
            } else if (lesson.videoUrl) {
                setNewVideos([{
                    id: `legacy-${Date.now()}`,
                    title: 'الفيديو الأساسي',
                    videoUrl: lesson.videoUrl,
                    description: '',
                    source: isUploadedFile(lesson.videoUrl) ? 'upload' : 'link'
                }]);
            } else {
                setNewVideos([]);
            }

            if (lesson.pdfFiles && lesson.pdfFiles.length > 0) {
                setNewPdfs(lesson.pdfFiles.map(p => ({
                    ...p,
                    source: isUploadedFile(p.pdfUrl) ? 'upload' : 'link'
                })));
            } else if (lesson.pdfUrl) {
                setNewPdfs([{
                    id: `legacy-pdf-${Date.now()}`,
                    title: 'المذكرة الأساسية',
                    pdfUrl: lesson.pdfUrl,
                    source: isUploadedFile(lesson.pdfUrl) ? 'upload' : 'link'
                }]);
            } else {
                setNewPdfs([]);
            }

            setNewPdfSource(isUploadedFile(lesson.pdfUrl) ? 'upload' : 'link');
            const linkedExam = lesson.examId ? exams.find(ex => ex.id === lesson.examId) : undefined;
            if (linkedExam) {
                setExamDraft({
                    enabled: true,
                    examId: linkedExam.id,
                    title: linkedExam.title || '',
                    timeLimitMinutes: linkedExam.timeLimitMinutes ?? null,
                    externalLink: linkedExam.externalLink || '',
                    attachmentUrl: linkedExam.attachmentUrl || '',
                    attachmentType: linkedExam.attachmentType || '',
                    attachmentName: linkedExam.attachmentType === 'pdf' ? 'ملف PDF مرفق' : linkedExam.attachmentType === 'image' ? 'صورة مرفقة' : '',
                    questions: (linkedExam.questions || []).map(q => ({
                        id: q.id,
                        type: q.type || 'mcq',
                        prompt: q.prompt || '',
                        promptType: q.promptType || 'text',
                        promptImageUrl: q.promptImageUrl || '',
                        options: q.options || ['', '', '', ''],
                        correctOptionIndex: q.correctOptionIndex ?? 0,
                        points: q.points ?? 1,
                    })),
                });
            } else if (lesson.examUrl || lesson.examTitle) {
                setExamDraft({
                    ...emptyLessonExamDraft(),
                    enabled: true,
                    examId: lesson.examId || '',
                    title: lesson.examTitle || '',
                    externalLink: lesson.examUrl || '',
                });
            } else {
                setExamDraft(emptyLessonExamDraft());
            }
            setEditingLesson({ levelId, lessonId });
        }
    };

    const handleEditLesson = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingLesson || !newTitle.trim() || saving) return;

        const formattedVideos = newVideos.map(v => ({
            id: v.id,
            title: v.title.trim(),
            videoUrl: v.source === 'link' ? convertToEmbedUrl(v.videoUrl) : v.videoUrl,
            description: v.description.trim()
        }));

        const formattedPdfs = newPdfs.map(p => {
            const t = p.title.trim();
            const u = p.pdfUrl.trim();
            const isTitleUrl = /^https?:\/\//i.test(t);
            return {
                id: p.id,
                title: (!u && isTitleUrl) ? 'مذكرة PDF' : t,
                pdfUrl: u || (isTitleUrl ? t : '')
            };
        });

        setSaving(true);
        try {
            const examMeta = await saveLessonExam(editingLesson.levelId as PrepLevel, newTitle);
            const updateData: any = {
                title: newTitle.trim(),
                videos: formattedVideos,
                videoUrl: '', // Clear legacy URL
                pdfUrl: formattedPdfs.length > 0 ? formattedPdfs[0].pdfUrl : '',
                pdfFiles: formattedPdfs,
                examId: examMeta.examId,
                examUrl: examMeta.examUrl,
                examTitle: examMeta.examTitle,
                description: newDescription.trim(),
                code: newIsPublic ? '' : newCode.trim(),
            };

            if (newCover) updateData.coverImage = newCover;
            await updateLesson(editingLesson.levelId, editingLesson.lessonId, updateData);
        } catch (err) {
            setSaving(false);
            showError(err);
            return;
        }
        setSaving(false);

        // Reset state
        setEditingLesson(null);
        setNewTitle('');
        setNewVideos([]);
        setNewPdfUrl('');
        setNewPdfs([]);
        setExamDraft(emptyLessonExamDraft());
        setNewDescription('');
        setNewCode('');
        setNewIsPublic(true);
        setNewCover(null);
        showSuccess('تم تحديث الدرس بنجاح ✓');
    };

    const handleReset = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        const email = auth.currentUser?.email || localStorage.getItem('admin_last_email') || '';
        if (!email || !resetPassword.trim()) {
            setResetPasswordError('كلمة المرور غير صحيحة');
            return;
        }
        try {
            await signInWithEmailAndPassword(auth, email, resetPassword);
            resetToDefaults();
            closeResetConfirmModal();
            showSuccess('تم استعادة المحتوى الافتراضي ✓');
        } catch {
            setResetPasswordError('كلمة المرور غير صحيحة');
        }
    };

    const handleLogout = async () => {
        await signOut(auth).catch(() => undefined);
        sessionStorage.removeItem('student_logged_in');
        sessionStorage.removeItem('student_name');
        sessionStorage.removeItem('student_phone');
        sessionStorage.removeItem('student_id');
        sessionStorage.removeItem('student_level');
        localStorage.removeItem('student_phone_persist');
        sessionStorage.removeItem('admin_authenticated');
        window.dispatchEvent(new Event('student-session-changed'));
        navigate('/');
    };

    const showSuccess = (msg: string) => {
        setSuccessMsg(msg);
        setTimeout(() => setSuccessMsg(''), 3000);
    };

    // Helpers for codes
    const randomCode = (len = 8) => {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
        let out = '';
        for (let i = 0; i < len; i++) out += chars.charAt(Math.floor(Math.random() * chars.length));
        return out;
    };

    const generateUniqueCodes = (count: number, existing: string[] = []) => {
        const set = new Set(existing);
        const out: string[] = [];
        while (out.length < count) {
            const c = randomCode(8);
            if (!set.has(c) && !out.includes(c)) out.push(c);
        }
        return out;
    };

    const openCodesForLesson = (lessonId: string) => {
        setSelectedLessonId(lessonId);
        setGeneratedCodesPreview([]);
        setGenerateCount(5);
        setCodesModalOpen(true);
    };

    const handleGenerate = () => {
        if (!selectedLessonId) return;
        const lesson = activeLevel?.lessons.find(l => l.id === selectedLessonId);
        const existing = lesson?.codes?.map(c => c.value) ?? [];
        const newCodes = generateUniqueCodes(generateCount, existing);

        const merged = [
            ...(lesson?.codes ?? []),
            ...newCodes.map(v => ({ value: v, used: false }))
        ];

        // Update in DB
        updateLesson(activeTab, selectedLessonId, { codes: merged });
        setGeneratedCodesPreview(newCodes);
        showSuccess('تم توليد الأكواد بنجاح ✓');
    };

    const toggleCodeUsed = (lessonId: string, codeValue: string) => {
        const lesson = activeLevel?.lessons.find(l => l.id === lessonId);
        if (!lesson) return;
        const updatedCodes = (lesson.codes ?? []).map(c => c.value === codeValue ? { ...c, used: !c.used } : c);
        updateLesson(activeTab, lessonId, { codes: updatedCodes });
    };

    const tabs: { id: PrepLevel; label: string }[] = [
        { id: '1st-prep', label: 'الصف الأول الإعدادي' },
        { id: '2nd-prep', label: 'الصف الثاني الإعدادي' },
        { id: '3rd-prep', label: 'الصف الثالث الإعدادي' },
        { id: '1st-sec', label: 'الصف الأول الثانوي' },
        { id: '2nd-sec', label: 'الصف الثاني الثانوي' },
    ];

    const handleLevelImageUpload = (levelId: PrepLevel, file: File | null) => {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            if (e.target?.result) {
                updateLevelImage(levelId, e.target.result as string)
                    .then(() => showSuccess(`تم تحديث صورة ${levels.find(l => l.id === levelId)?.titleAr} ✓`))
                    .catch(showError);
            }
        };
        reader.readAsDataURL(file);
    };

    const handleHeroImageUpload = (file: File | null) => {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            if (e.target?.result) {
                updateSiteSettings({ heroImage: e.target.result as string })
                    .then(() => showSuccess('تم تحديث صورة الصفحة الرئيسية ✓'))
                    .catch(showError);
            }
        };
        reader.readAsDataURL(file);
    };

    return (
        <div className="min-h-screen pb-20 relative z-10 overflow-visible">
            {/* Header */}
            <div className="page-banner pt-12 md:pt-16 pb-24 md:pb-28 text-white text-center px-4">
                <h1 className="text-3xl md:text-5xl font-extrabold mb-2 md:mb-3">لوحة تحكم المعلم</h1>
                <p className="text-sky-100 text-base md:text-xl">إدارة الفيديوهات والمذكرات لكل مرحلة دراسية</p>
                <div className="mt-6 hidden md:flex flex-wrap justify-center gap-2 md:gap-4">
                    <button
                        onClick={openResetConfirmModal}
                        className="bg-white/10 hover:bg-white/20 px-3 md:px-5 py-2 rounded-full transition-all text-xs md:text-sm"
                    >
                        🔄 استعادة
                    </button>
                    <Link
                        to="/admin/students"
                        className="bg-white/10 hover:bg-white/20 px-3 md:px-5 py-2 rounded-full transition-all text-xs md:text-sm"
                    >
                        👥 الطلاب
                    </Link>
                    <Link
                        to="/admin/exams"
                        className="bg-white/10 hover:bg-white/20 px-3 md:px-5 py-2 rounded-full transition-all text-xs md:text-sm"
                    >
                        📝 اختبارات
                    </Link>
                    <Link
                        to="/admin/exam-results"
                        className="bg-white/10 hover:bg-white/20 px-3 md:px-5 py-2 rounded-full transition-all text-xs md:text-sm"
                    >
                        📊 النتائج
                    </Link>
                    <a
                        href={DRIVE_NOTES_FOLDER_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bg-white/10 hover:bg-white/20 px-3 md:px-5 py-2 rounded-full transition-all text-xs md:text-sm"
                    >
                        📁 مجلد المذكرات (Drive)
                    </a>
                    <button
                        onClick={handleLogout}
                        className="bg-red-500/80 hover:bg-red-500 px-3 md:px-5 py-2 rounded-full transition-all text-xs md:text-sm"
                    >
                        🚪 خروج
                    </button>
                </div>

                {/* Image Management & Biometric Toggle */}
                <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                    <button
                        onClick={() => setShowImageSettings(!showImageSettings)}
                        className="bg-white/20 hover:bg-white/30 backdrop-blur px-6 py-3 rounded-2xl font-bold transition-all flex items-center gap-2 border border-white/30"
                    >
                        🖼️ {showImageSettings ? 'إغلاق إدارة الصور' : 'إدارة صور المنصة'}
                    </button>
                    {biometricSupported && (
                        <button
                            type="button"
                            onClick={handleToggleBiometric}
                            disabled={biometricBusy}
                            className={`px-6 py-3 rounded-2xl font-bold transition-all flex items-center gap-2 border ${
                                biometricEnabled
                                    ? 'bg-emerald-500/30 hover:bg-emerald-500/40 border-emerald-300/60'
                                    : 'bg-white/20 hover:bg-white/30 border-white/30'
                            }`}
                        >
                            {biometricBusy
                                ? '⏳ جاري التفعيل...'
                                : biometricEnabled
                                    ? '🔐 البصمة مفعلة (إلغاء)'
                                    : '🔐 تفعيل الدخول بالبصمة'}
                        </button>
                    )}
                </div>

                {showImageSettings && (
                    <div className="mt-8 max-w-4xl mx-auto bg-white/10 backdrop-blur-xl border border-white/20 rounded-[2.5rem] p-6 md:p-10 animate-fade-in">
                        <h2 className="text-2xl font-bold mb-8 text-center">إدارة صور المنصة</h2>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                            {/* Hero Image */}
                            <div className="bg-white/5 p-4 rounded-3xl border border-white/10">
                                <p className="text-sm font-bold mb-3 text-sky-100">صورة الصفحة الرئيسية</p>
                                <div className="aspect-video bg-black/20 rounded-xl mb-4 overflow-hidden">
                                    <img src={siteSettings.heroImage} alt="Hero" className="w-full h-full object-cover" />
                                </div>
                                <input
                                    type="file"
                                    id="hero-upload"
                                    className="hidden"
                                    accept="image/*"
                                    onChange={(e) => handleHeroImageUpload(e.target.files?.[0] || null)}
                                />
                                <label
                                    htmlFor="hero-upload"
                                    className="block w-full text-center py-2 bg-sky-500 hover:bg-sky-400 text-white rounded-xl text-sm font-bold cursor-pointer transition-colors"
                                >
                                    تغيير الصورة
                                </label>
                                <button
                                    type="button"
                                    onClick={() => updateSiteSettings({ heroImage: DEFAULT_SITE_SETTINGS.heroImage })
                                        .then(() => showSuccess('تمت استعادة صورة easy math.jpeg ✓'))
                                        .catch(err => showError(new Error(`تعذر استعادة الصورة الافتراضية. تحقق من صلاحيات Firebase لمسار site_settings. ${err instanceof Error ? err.message : ''}`)))}
                                    className="mt-2 block w-full text-center py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-sm font-bold transition-colors"
                                >
                                    استعادة الصورة الافتراضية
                                </button>
                            </div>

                            {/* Prep Levels Images */}
                            {levels.map(level => (
                                <div key={level.id} className="bg-white/5 p-4 rounded-3xl border border-white/10">
                                    <p className="text-sm font-bold mb-3 text-sky-100">{level.titleAr}</p>
                                    <div className="aspect-video bg-black/20 rounded-xl mb-4 overflow-hidden">
                                        <img src={level.image} alt={level.titleAr} className="w-full h-full object-cover" />
                                    </div>
                                    <input
                                        type="file"
                                        id={`level-upload-${level.id}`}
                                        className="hidden"
                                        accept="image/*"
                                        onChange={(e) => handleLevelImageUpload(level.id, e.target.files?.[0] || null)}
                                    />
                                    <label
                                        htmlFor={`level-upload-${level.id}`}
                                        className="block w-full text-center py-2 bg-teal-500 hover:bg-teal-400 text-white rounded-xl text-sm font-bold cursor-pointer transition-colors"
                                    >
                                        تغيير الصورة
                                    </label>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            <div className="max-w-6xl mx-auto px-4 -mt-10">
                {/* Success message */}
                {successMsg && (
                    <div className="mb-6 bg-green-50 border border-green-200 text-green-700 px-6 py-4 rounded-2xl text-center font-bold text-lg animate-fade-in">
                        {successMsg}
                    </div>
                )}
                {errorMsg && (
                    <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-6 py-4 rounded-2xl text-center font-bold animate-shake">
                        ⚠️ {errorMsg}
                    </div>
                )}
                {saving && (
                    <div className="mb-6 glass rounded-2xl px-6 py-4 text-center font-bold text-sky-700 animate-fade-in">
                        ⏳ جاري رفع الملفات وحفظ الدرس... لا تغلق الصفحة
                    </div>
                )}
                {(heavyBytes > 300000 || optimizing) && (
                    <div className="mb-8 glass rounded-[2rem] p-6 flex flex-col md:flex-row items-center gap-5 border-amber-200">
                        <div className="icon-tile w-16 h-16 text-3xl flex-shrink-0" style={{ ['--tile-a' as any]: '#f59e0b', ['--tile-b' as any]: '#fbbf24', ['--tile-shadow' as any]: 'rgba(245,158,11,.6)' }}>⚡</div>
                        <div className="flex-1 text-center md:text-right">
                            <h3 className="text-lg font-black text-slate-800">تحسين سرعة المنصة</h3>
                            <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                                يوجد حوالي <b>{(heavyBytes / 1048576).toFixed(1)} ميجابايت</b> من الملفات والصور محفوظة بالطريقة القديمة، وهذا يجعل المنصة تتحمل ببطء عند الطلاب.
                                اضغط الزر لنقلها لمكان مستقل (لن يُحذف أي شيء، وتستغرق العملية دقيقة).
                            </p>
                            {optimizeMsg && <p className="text-sm font-bold text-sky-700 mt-2">⏳ {optimizeMsg}</p>}
                        </div>
                        <button onClick={handleOptimize} disabled={optimizing} className="btn-liquid btn-liquid-gold flex-shrink-0">
                            {optimizing ? 'جاري التحسين...' : '⚡ تحسين الآن'}
                        </button>
                    </div>
                )}

                {/* Tabs */}
                <div className="bg-glass rounded-2xl shadow-lg p-1 md:p-2 flex gap-1 md:gap-2 mb-8 border border-white/50 overflow-x-auto">
                    {tabs.map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => { setActiveTab(tab.id); setAddMode(null); }}
                            className={`flex-1 py-3 md:py-4 px-2 md:px-4 rounded-xl font-bold text-xs md:text-lg transition-all whitespace-nowrap ${activeTab === tab.id
                                ? 'science-gradient text-white shadow-lg'
                                : 'text-gray-600 hover:bg-gray-100'
                                }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                {/* Active Level Content */}
                {activeLevel && (
                    <div className="bg-glass rounded-[2rem] shadow-xl border border-white/50 overflow-visible">
                        {/* Level Header */}
                        <div className="p-4 md:p-8 border-b border-gray-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 md:gap-4">
                            <div>
                                <h2 className="text-xl md:text-2xl font-bold text-gray-900">{activeLevel.titleAr}</h2>
                                <p className="text-gray-500 mt-1 text-sm md:text-base">{activeLevel.lessons.length} دروس مسجلة</p>
                            </div>
                            <div className="flex flex-wrap gap-2 md:gap-3">
                                <button
                                    onClick={() => setAddMode(addMode === 'video' ? null : 'video')}
                                    className={`px-4 md:px-6 py-2 md:py-3 rounded-2xl font-bold text-sm md:text-base transition-all flex items-center gap-2 whitespace-nowrap ${addMode === 'video'
                                        ? 'bg-red-100 text-red-600 border border-red-200'
                                        : 'bg-red-500 text-white shadow-lg shadow-red-500/20 hover:shadow-xl'
                                        }`}
                                >
                                    {addMode === 'video' ? '✕ إلغاء' : '🎥 إضافة فيديوهات'}
                                </button>
                                <button
                                    onClick={() => setAddMode(addMode === 'pdf' ? null : 'pdf')}
                                    className={`px-4 md:px-6 py-2 md:py-3 rounded-2xl font-bold text-sm md:text-base transition-all flex items-center gap-2 whitespace-nowrap ${addMode === 'pdf'
                                        ? 'bg-teal-100 text-teal-600 border border-teal-200'
                                        : 'bg-teal-600 text-white shadow-lg shadow-teal-500/20 hover:shadow-xl'
                                        }`}
                                >
                                    {addMode === 'pdf' ? '✕ إلغاء' : '📚 إضافة مذكرة'}
                                </button>
                            </div>
                        </div>

                        {/* Add Form */}
                        {addMode && (
                            <div className="p-8 bg-sky-50/50 border-b border-sky-100 animate-fade-in">
                                <form onSubmit={handleAddLesson} className="space-y-5 max-w-2xl mx-auto">
                                    <h3 className="text-xl font-bold text-gray-800 mb-4">
                                        {addMode === 'video' ? '🎥 إضافة فيديوهات جديدة' : '📚 إضافة مذكرة جديدة'}
                                    </h3>
                                    <div>
                                        <label className="block text-gray-700 font-bold mb-2">عنوان الدرس *</label>
                                        <input
                                            type="text"
                                            value={newTitle}
                                            onChange={e => setNewTitle(e.target.value)}
                                            placeholder="مثال: المادة وخواصها"
                                            className="w-full p-4 bg-white border border-gray-200 rounded-xl focus:ring-4 focus:ring-sky-500/20 focus:border-sky-500 outline-none transition-all text-right"
                                            required
                                        />
                                    </div>

                                    {addMode === 'video' && (
                                        <div>
                                            <label className="block text-gray-700 font-bold mb-3">🎥 الفيديوهات</label>
                                            <div className="space-y-3">
                                                {newVideos.map((video, idx) => (
                                                    <div key={video.id} className="bg-white border border-gray-200 rounded-xl p-4 space-y-2">
                                                        <div className="flex items-center justify-between">
                                                            <h4 className="font-bold text-gray-700">فيديو #{idx + 1}</h4>
                                                            <button
                                                                type="button"
                                                                onClick={() => setNewVideos(newVideos.filter((_, i) => i !== idx))}
                                                                className="text-red-500 hover:text-red-700 font-bold"
                                                            >
                                                                ✕ حذف
                                                            </button>
                                                        </div>
                                                        <input
                                                            type="text"
                                                            value={video.title}
                                                            onChange={e => setNewVideos(newVideos.map((v, i) => i === idx ? { ...v, title: e.target.value } : v))}
                                                            placeholder="عنوان الفيديو"
                                                            className="w-full p-2 bg-gray-50 border border-gray-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-sky-500/20"
                                                        />
                                                        <textarea
                                                            value={video.description}
                                                            onChange={e => setNewVideos(newVideos.map((v, i) => i === idx ? { ...v, description: e.target.value } : v))}
                                                            placeholder="وصف الفيديو (اختياري)"
                                                            rows={2}
                                                            className="w-full p-2 bg-gray-50 border border-gray-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-sky-500/20 resize-none text-right"
                                                        />
                                                        <div className="flex items-center gap-3 mb-2 text-sm">
                                                            <label className="flex items-center gap-2">
                                                                <input
                                                                    type="radio"
                                                                    checked={video.source === 'link'}
                                                                    onChange={() => setNewVideos(newVideos.map((v, i) => i === idx ? { ...v, source: 'link' } : v))}
                                                                />
                                                                رابط
                                                            </label>
                                                            <label className="flex items-center gap-2">
                                                                <input
                                                                    type="radio"
                                                                    checked={video.source === 'upload'}
                                                                    onChange={() => setNewVideos(newVideos.map((v, i) => i === idx ? { ...v, source: 'upload' } : v))}
                                                                />
                                                                رفع من الجهاز
                                                            </label>
                                                        </div>
                                                        {video.source === 'link' ? (
                                                            <input
                                                                type="text"
                                                                value={video.videoUrl}
                                                                onChange={e => setNewVideos(newVideos.map((v, i) => i === idx ? { ...v, videoUrl: e.target.value } : v))}
                                                                placeholder="رابط اليوتيوب أو MP4"
                                                                className="w-full p-2 bg-gray-50 border border-gray-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-sky-500/20 text-left"
                                                                dir="ltr"
                                                            />
                                                        ) : (
                                                            <input
                                                                type="file"
                                                                accept="video/*"
                                                                onChange={e => {
                                                                    const file = e.target.files?.[0];
                                                                    if (!file) return;
                                                                    if (file.size > 7 * 1024 * 1024) {
                                                                        alert('حجم الملف كبير (الحد الأقصى 7 ميجابايت). قلّل حجمه أو استخدم رابطاً.');
                                                                        e.target.value = '';
                                                                        return;
                                                                    }
                                                                    const reader = new FileReader();
                                                                    reader.onload = ev => setNewVideos(newVideos.map((v, i) => i === idx ? { ...v, videoUrl: ev.target?.result as string } : v));
                                                                    reader.readAsDataURL(file);
                                                                }}
                                                                className="text-sm"
                                                            />
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setNewVideos([...newVideos, { id: `video-${Date.now()}`, title: '', videoUrl: '', description: '', source: 'link' }])}
                                                className="mt-3 w-full py-2 bg-sky-50 text-sky-600 border border-sky-200 rounded-xl font-bold hover:bg-sky-100 transition-all"
                                            >
                                                + إضافة فيديو آخر
                                            </button>
                                        </div>
                                    )}

                                    {(addMode === 'pdf' || addMode === 'video') && (
                                        <div className="space-y-4">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <label className="block text-gray-700 font-bold">
                                                    📚 المذكرات (PDF) {addMode === 'video' ? <span className="text-xs font-normal text-gray-500">(اختياري مع الفيديو)</span> : ''}
                                                </label>
                                                <a
                                                    href={DRIVE_NOTES_FOLDER_URL}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold transition-colors"
                                                >
                                                    📁 فتح مجلد Drive لرفع المذكرات ↗
                                                </a>
                                            </div>
                                            <div className="space-y-4">
                                                {newPdfs.map((pdf, idx) => (
                                                    <div key={pdf.id} className="bg-white border border-gray-200 rounded-xl p-4 space-y-3 shadow-sm relative">
                                                        <div className="flex items-center justify-between">
                                                            <h4 className="font-bold text-teal-600 text-sm">مذكرة #{idx + 1}</h4>
                                                            <button
                                                                type="button"
                                                                onClick={() => setNewPdfs(newPdfs.filter((_, i) => i !== idx))}
                                                                className="text-red-500 hover:text-red-700 font-bold text-xs"
                                                            >
                                                                ✕ حذف
                                                            </button>
                                                        </div>
                                                        <input
                                                            type="text"
                                                            value={pdf.title}
                                                            onChange={e => setNewPdfs(newPdfs.map((p, i) => i === idx ? { ...p, title: e.target.value } : p))}
                                                            placeholder="عنوان المذكرة (مثلاً: مذكرة الفصل الأول)"
                                                            className="w-full p-3 bg-gray-50 border border-gray-100 rounded-lg text-sm outline-none focus:ring-2 focus:ring-teal-500/20"
                                                        />
                                                        <div className="flex items-center gap-4 text-xs font-medium text-gray-500">
                                                            <label className="flex items-center gap-1 cursor-pointer">
                                                                <input type="radio" checked={pdf.source === 'link'} onChange={() => setNewPdfs(newPdfs.map((p, i) => i === idx ? { ...p, source: 'link' } : p))} /> رابط
                                                            </label>
                                                            <label className="flex items-center gap-1 cursor-pointer">
                                                                <input type="radio" checked={pdf.source === 'upload'} onChange={() => setNewPdfs(newPdfs.map((p, i) => i === idx ? { ...p, source: 'upload' } : p))} /> رفع
                                                            </label>
                                                        </div>
                                                        {pdf.source === 'link' ? (
                                                            <input
                                                                type="text"
                                                                value={pdf.pdfUrl}
                                                                onChange={e => setNewPdfs(newPdfs.map((p, i) => i === idx ? { ...p, pdfUrl: e.target.value } : p))}
                                                                placeholder="رابط ملف PDF"
                                                                className="w-full p-3 bg-gray-50 border border-gray-100 rounded-lg text-sm outline-none focus:ring-2 focus:ring-teal-500/20 text-left"
                                                                dir="ltr"
                                                            />
                                                        ) : (
                                                            <div className="flex items-center gap-2">
                                                                <input
                                                                    type="file"
                                                                    accept="application/pdf"
                                                                    onChange={e => {
                                                                        const file = e.target.files?.[0];
                                                                        if (!file) return;
                                                                        if (file.size > 7 * 1024 * 1024) {
                                                                            alert('حجم الملف كبير (الحد الأقصى 7 ميجابايت). قلّل حجمه أو استخدم رابطاً.');
                                                                            e.target.value = '';
                                                                            return;
                                                                        }
                                                                        const reader = new FileReader();
                                                                        reader.onload = ev => setNewPdfs(newPdfs.map((p, i) => i === idx ? { ...p, pdfUrl: ev.target?.result as string } : p));
                                                                        reader.readAsDataURL(file);
                                                                    }}
                                                                    className="text-xs"
                                                                />
                                                                {pdf.pdfUrl && <span className="text-green-600 font-bold text-xs">✓ تم الرفع</span>}
                                                            </div>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setNewPdfs([...newPdfs, { id: `pdf-${Date.now()}`, title: '', pdfUrl: '', source: 'link' }])}
                                                className="mt-3 w-full py-3 bg-teal-50 text-teal-600 border border-teal-200 rounded-xl font-bold hover:bg-teal-100 transition-all flex items-center justify-center gap-2"
                                            >
                                                {newPdfs.length === 0 && addMode === 'video' ? '+ إضافة مذكرة لهذا الفيديو' : '+ إضافة مذكرة أخرى'}
                                            </button>
                                        </div>
                                    )}

                                    {addMode === 'video' && (
                                        <LessonExamEditor
                                            draft={examDraft}
                                            onChange={setExamDraft}
                                            onDeleteExam={handleDeleteDraftExam}
                                        />
                                    )}

                                    <div>
                                        <label className="block text-gray-700 font-bold mb-2">وصف الدرس</label>
                                        <textarea
                                            value={newDescription}
                                            onChange={e => setNewDescription(e.target.value)}
                                            placeholder="وصف مختصر عن محتوى الدرس"
                                            rows={3}
                                            className="w-full p-4 bg-white border border-gray-200 rounded-xl focus:ring-4 focus:ring-sky-500/20 focus:border-sky-500 outline-none transition-all resize-none text-right"
                                        />
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <input id="newIsPublic" type="checkbox" checked={newIsPublic} onChange={e => setNewIsPublic(e.target.checked)} className="w-4 h-4" />
                                        <label htmlFor="newIsPublic" className="text-gray-700">اجعل الدرس عاماً (لا يتطلب كود)</label>
                                    </div>
                                    <div>
                                        <label className="block text-gray-700 font-bold mb-2">صورة الغلاف (اختياري)</label>
                                        <input type="file" accept="image/*" onChange={e => {
                                            const file = e.target.files?.[0];
                                            if (!file) return;
                                            const reader = new FileReader();
                                            reader.onload = ev => setNewCover(ev.target?.result as string);
                                            reader.readAsDataURL(file);
                                        }} />
                                        {newCover && (
                                            <div className="mt-2 p-2 bg-gray-50 rounded flex items-center justify-center">
                                                <img src={newCover} alt="cover preview" className="max-w-xs max-h-32 rounded" />
                                            </div>
                                        )}
                                    </div>
                                    <button
                                        type="submit"
                                        className="w-full py-4 science-gradient text-white rounded-2xl font-bold text-xl hover:shadow-2xl transition-all transform active:scale-95"
                                    >
                                        ✓ حفظ الدرس
                                    </button>
                                </form>
                            </div>
                        )}

                        {/* Lessons Tables Section */}
                        <div className="p-6 space-y-12">
                            {/* Videos Section */}
                            <div>
                                <h3 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                                    <span className="text-2xl">🎥</span> فيديوهات الشرح
                                </h3>
                                {activeLevel.lessons.filter(l => (l.videos?.length ?? 0) > 0 || (l.videoUrl && l.videoUrl.trim() !== '')).length === 0 ? (
                                    <div className="text-center py-10 bg-gray-50 rounded-2xl border border-dashed border-gray-200 text-gray-400">
                                        <p>لا توجد فيديوهات حالياً</p>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        {activeLevel.lessons.filter(l => (l.videos?.length ?? 0) > 0 || (l.videoUrl && l.videoUrl.trim() !== '')).map((lesson, idx) => (
                                            <LessonRow key={`video-${lesson.id}`} lesson={lesson} index={idx} onEdit={() => openEditLesson(activeTab, lesson.id)} onCodes={() => openCodesForLesson(lesson.id)} onDelete={() => setDeleteConfirm({ levelId: activeTab, lessonId: lesson.id })} />
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Notes Section */}
                            <div>
                                <h3 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                                    <span className="text-2xl">📚</span> مذكرات الشرح
                                </h3>
                                {activeLevel.lessons.filter(l => (l.pdfFiles?.length ?? 0) > 0 || (l.pdfUrl && l.pdfUrl.trim() !== '')).length === 0 ? (
                                    <div className="text-center py-10 bg-gray-50 rounded-2xl border border-dashed border-gray-200 text-gray-400">
                                        <p>لا توجد مذكرات حالياً</p>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        {activeLevel.lessons.filter(l => (l.pdfFiles?.length ?? 0) > 0 || (l.pdfUrl && l.pdfUrl.trim() !== '')).map((lesson, idx) => (
                                            <LessonRow key={`pdf-${lesson.id}`} lesson={lesson} index={idx} onEdit={() => openEditLesson(activeTab, lesson.id)} onCodes={() => openCodesForLesson(lesson.id)} onDelete={() => setDeleteConfirm({ levelId: activeTab, lessonId: lesson.id })} />
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Exams Section */}
                            <div>
                                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
                                    <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                                        <span className="text-2xl">📝</span> الاختبارات
                                    </h3>
                                    <Link
                                        to={`/admin/exams?level=${activeTab}`}
                                        className="px-5 py-3 rounded-xl bg-violet-600 text-white text-sm font-bold text-center hover:bg-violet-700 transition-all"
                                    >
                                        + إضافة اختبار
                                    </Link>
                                </div>
                                {exams.filter(exam => exam.levelId === activeTab).length === 0 ? (
                                    <div className="text-center py-10 bg-gray-50 rounded-2xl border border-dashed border-gray-200 text-gray-400">
                                        <p>لا توجد اختبارات لهذه المرحلة حالياً</p>
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        {exams.filter(exam => exam.levelId === activeTab).map(exam => (
                                            <Link
                                                key={exam.id}
                                                to={`/admin/exams?level=${exam.levelId}`}
                                                className="flex items-center justify-between gap-4 rounded-2xl border border-gray-100 bg-white p-5 transition-all hover:shadow-md"
                                            >
                                                <div className="min-w-0">
                                                    <p className="font-bold text-gray-900 truncate">{exam.title}</p>
                                                    <p className="text-sm text-gray-500">{exam.questions?.length ?? 0} أسئلة</p>
                                                </div>
                                                <span className={`rounded-full px-3 py-1 text-xs font-bold ${exam.published ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                                                    {exam.published ? 'منشور' : 'مسودة'}
                                                </span>
                                            </Link>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Delete Confirmation Modal */}
            {deleteConfirm && createPortal(
                <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-fade-in">
                    <div className="bg-white rounded-3xl p-10 max-w-md w-full text-center shadow-2xl max-h-[90vh] overflow-y-auto overscroll-contain">
                        <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
                            <svg className="w-10 h-10 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                            </svg>
                        </div>
                        <h3 className="text-2xl font-bold text-gray-900 mb-3">تأكيد الحذف</h3>
                        <p className="text-gray-500 mb-8">هل أنت متأكد من حذف هذا الدرس؟ لا يمكن التراجع عن هذا الإجراء.</p>
                        <div className="flex gap-4">
                            <button
                                onClick={() => setDeleteConfirm(null)}
                                className="flex-1 py-4 bg-gray-100 text-gray-700 rounded-2xl font-bold hover:bg-gray-200 transition-all"
                            >
                                إلغاء
                            </button>
                            <button
                                onClick={handleDelete}
                                className="flex-1 py-4 bg-red-500 text-white rounded-2xl font-bold hover:bg-red-600 transition-all"
                            >
                                حذف الدرس
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* Edit Lesson Modal */}
            {editingLesson && createPortal(
                <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-3xl p-6 md:p-8 max-w-2xl w-full shadow-2xl max-h-[90vh] overflow-y-auto overscroll-contain">
                        <div className="flex items-center justify-between mb-6">
                            <h3 className="text-3xl font-bold text-gray-900">تعديل الدرس</h3>
                            <button
                                onClick={() => {
                                    setEditingLesson(null);
                                    setEditingLesson(null);
                                    setNewTitle('');
                                    setNewVideos([]);
                                    setNewPdfUrl('');
                                    setNewDescription('');
                                    setNewCode('');
                                    setNewIsPublic(true);
                                    setNewCover(null);
                                }}
                                className="text-gray-400 hover:text-gray-600"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleEditLesson} className="space-y-4">
                            <input className="w-full p-3 border border-gray-200 rounded-xl" placeholder="عنوان الدرس *" value={newTitle} onChange={e => setNewTitle(e.target.value)} required />
                            <textarea className="w-full p-3 border border-gray-200 rounded-xl resize-none font-sans" rows={3} placeholder="وصف الدرس" value={newDescription} onChange={e => setNewDescription(e.target.value)} />

                            {/* Multi-video management in Edit Modal */}
                            <div className="space-y-4">
                                <label className="block text-gray-700 font-bold">🎥 الفيديوهات</label>
                                <div className="space-y-3">
                                    {newVideos.map((video, idx) => (
                                        <div key={video.id} className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-2">
                                            <div className="flex items-center justify-between">
                                                <h4 className="font-bold text-gray-700 text-sm">فيديو #{idx + 1}</h4>
                                                <button
                                                    type="button"
                                                    onClick={() => setNewVideos(newVideos.filter((_, i) => i !== idx))}
                                                    className="text-red-500 hover:text-red-700 font-bold text-xs"
                                                >
                                                    ✕ حذف
                                                </button>
                                            </div>
                                            <input
                                                type="text"
                                                value={video.title}
                                                onChange={e => setNewVideos(newVideos.map((v, i) => i === idx ? { ...v, title: e.target.value } : v))}
                                                placeholder="عنوان الفيديو"
                                                className="w-full p-2 bg-white border border-gray-200 rounded-lg text-sm outline-none"
                                            />
                                            <div className="flex items-center gap-3 text-xs">
                                                <label className="flex items-center gap-1">
                                                    <input
                                                        type="radio"
                                                        checked={video.source === 'link'}
                                                        onChange={() => setNewVideos(newVideos.map((v, i) => i === idx ? { ...v, source: 'link' } : v))}
                                                    />
                                                    رابط
                                                </label>
                                                <label className="flex items-center gap-1">
                                                    <input
                                                        type="radio"
                                                        checked={video.source === 'upload'}
                                                        onChange={() => setNewVideos(newVideos.map((v, i) => i === idx ? { ...v, source: 'upload' } : v))}
                                                    />
                                                    رفع
                                                </label>
                                            </div>
                                            {video.source === 'link' ? (
                                                <input
                                                    type="text"
                                                    value={video.videoUrl}
                                                    onChange={e => setNewVideos(newVideos.map((v, i) => i === idx ? { ...v, videoUrl: e.target.value } : v))}
                                                    placeholder="رابط الفيديو (YouTube/MP4)"
                                                    className="w-full p-2 bg-white border border-gray-200 rounded-lg text-xs text-left"
                                                    dir="ltr"
                                                />
                                            ) : (
                                                <div className="flex items-center gap-2">
                                                    <input
                                                        type="file"
                                                        accept="video/*"
                                                        onChange={e => {
                                                            const file = e.target.files?.[0];
                                                            if (!file) return;
                                                            if (file.size > 7 * 1024 * 1024) {
                                                                alert('حجم الملف كبير (الحد الأقصى 7 ميجابايت). قلّل حجمه أو استخدم رابطاً.');
                                                                e.target.value = '';
                                                                return;
                                                            }
                                                            const reader = new FileReader();
                                                            reader.onload = ev => setNewVideos(newVideos.map((v, i) => i === idx ? { ...v, videoUrl: ev.target?.result as string } : v));
                                                            reader.readAsDataURL(file);
                                                        }}
                                                        className="text-xs flex-1"
                                                    />
                                                    {video.videoUrl && <span className="text-[10px] text-green-600 font-bold">✓ تم الرفع</span>}
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setNewVideos([...newVideos, { id: `video-${Date.now()}`, title: '', videoUrl: '', description: '', source: 'link' }])}
                                    className="w-full py-2 bg-sky-50 text-sky-600 border border-sky-200 rounded-xl font-bold hover:bg-sky-100 transition-all text-sm"
                                >
                                    + إضافة فيديو آخر
                                </button>
                            </div>

                            <div>
                                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                                    <label className="block text-gray-700 font-bold">📚 المذكرات (PDF)</label>
                                    <a
                                        href={DRIVE_NOTES_FOLDER_URL}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold transition-colors"
                                    >
                                        📁 فتح مجلد Drive لرفع المذكرات ↗
                                    </a>
                                </div>
                                <div className="space-y-3">
                                    {newPdfs.map((pdf, idx) => (
                                        <div key={pdf.id} className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-2">
                                            <div className="flex items-center justify-between">
                                                <h4 className="font-bold text-teal-600 text-sm">مذكرة #{idx + 1}</h4>
                                                <button
                                                    type="button"
                                                    onClick={() => setNewPdfs(newPdfs.filter((_, i) => i !== idx))}
                                                    className="text-red-500 hover:text-red-700 font-bold text-xs"
                                                >
                                                    ✕ حذف
                                                </button>
                                            </div>
                                            <input
                                                type="text"
                                                value={pdf.title}
                                                onChange={e => setNewPdfs(newPdfs.map((p, i) => i === idx ? { ...p, title: e.target.value } : p))}
                                                placeholder="عنوان المذكرة"
                                                className="w-full p-2 bg-white border border-gray-200 rounded-lg text-sm outline-none"
                                            />
                                            <div className="flex items-center gap-3 text-xs">
                                                <label className="flex items-center gap-1">
                                                    <input type="radio" checked={pdf.source === 'link'} onChange={() => setNewPdfs(newPdfs.map((p, i) => i === idx ? { ...p, source: 'link' } : p))} /> رابط
                                                </label>
                                                <label className="flex items-center gap-1">
                                                    <input type="radio" checked={pdf.source === 'upload'} onChange={() => setNewPdfs(newPdfs.map((p, i) => i === idx ? { ...p, source: 'upload' } : p))} /> رفع
                                                </label>
                                            </div>
                                            {pdf.source === 'link' ? (
                                                <input
                                                    type="text"
                                                    value={pdf.pdfUrl}
                                                    onChange={e => setNewPdfs(newPdfs.map((p, i) => i === idx ? { ...p, pdfUrl: e.target.value } : p))}
                                                    placeholder="رابط المذكرة"
                                                    className="w-full p-2 bg-white border border-gray-200 rounded-lg text-xs text-left"
                                                    dir="ltr"
                                                />
                                            ) : (
                                                <div className="flex items-center gap-2">
                                                    <input
                                                        type="file"
                                                        accept="application/pdf"
                                                        onChange={e => {
                                                            const file = e.target.files?.[0];
                                                            if (!file) return;
                                                            if (file.size > 7 * 1024 * 1024) {
                                                                alert('حجم الملف كبير (الحد الأقصى 7 ميجابايت). قلّل حجمه أو استخدم رابطاً.');
                                                                e.target.value = '';
                                                                return;
                                                            }
                                                            const reader = new FileReader();
                                                            reader.onload = ev => setNewPdfs(newPdfs.map((p, i) => i === idx ? { ...p, pdfUrl: ev.target?.result as string } : p));
                                                            reader.readAsDataURL(file);
                                                        }}
                                                        className="text-xs flex-1"
                                                    />
                                                    {pdf.pdfUrl && <span className="text-[10px] text-green-600 font-bold">✓ تم الرفع</span>}
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setNewPdfs([...newPdfs, { id: `pdf-${Date.now()}`, title: '', pdfUrl: '', source: 'link' }])}
                                    className="w-full py-2 bg-teal-50 text-teal-600 border border-teal-200 rounded-xl font-bold hover:bg-teal-100 transition-all text-sm mt-2"
                                >
                                    + إضافة مذكرة أخرى
                                </button>
                            </div>

                            <LessonExamEditor
                                draft={examDraft}
                                onChange={setExamDraft}
                                onDeleteExam={handleDeleteDraftExam}
                            />

                            <div className="flex items-center gap-3 py-2">
                                <input id="editIsPublic" type="checkbox" checked={newIsPublic} onChange={e => setNewIsPublic(e.target.checked)} className="w-4 h-4" />
                                <label htmlFor="editIsPublic" className="text-gray-700 text-sm">اجعل الدرس عاماً (لا يتطلب كود)</label>
                            </div>

                            {!newIsPublic && (
                                <input className="w-full p-3 border border-gray-200 rounded-xl text-sm" placeholder="كود الوصول (اختياري)" value={newCode} onChange={e => setNewCode(e.target.value)} />
                            )}

                            <div>
                                <label className="block text-gray-700 font-bold mb-2">صورة الغلاف (اختياري)</label>
                                <input type="file" accept="image/*" onChange={e => {
                                    const file = e.target.files?.[0];
                                    if (!file) return;
                                    const reader = new FileReader();
                                    reader.onload = ev => setNewCover(ev.target?.result as string);
                                    reader.readAsDataURL(file);
                                }} />
                                {newCover && (
                                    <div className="mt-2 p-2 bg-gray-50 rounded flex items-center justify-center">
                                        <img src={newCover} alt="cover preview" className="max-w-xs max-h-32 rounded" />
                                    </div>
                                )}
                            </div>

                            <div className="flex gap-3 pt-4">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setEditingLesson(null);
                                        setEditingLesson(null);
                                        setNewTitle('');
                                        setNewVideos([]);
                                        setNewPdfUrl('');
                                        setNewDescription('');
                                        setNewCode('');
                                        setNewIsPublic(true);
                                        setNewCover(null);
                                    }}
                                    className="flex-1 py-3 bg-gray-100 text-gray-700 rounded-2xl font-bold hover:bg-gray-200"
                                >
                                    إلغاء
                                </button>
                                <button
                                    type="submit"
                                    className="flex-1 py-3 science-gradient text-white rounded-2xl font-bold hover:shadow-lg"
                                >
                                    ✓ حفظ التعديلات
                                </button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            {/* Codes Modal */}
            {codesModalOpen && selectedLessonId && createPortal(
                <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-fade-in">
                    <div className="bg-white rounded-3xl p-8 max-w-2xl w-full text-right shadow-2xl max-h-[90vh] overflow-y-auto overscroll-contain">
                        <div className="flex items-start justify-between mb-4">
                            <div>
                                <h3 className="text-2xl font-bold">🎟️ إدارة أكواد الدرس</h3>
                                <p className="text-gray-500">حوّل رابط الفيديو إلى أكواد وصول مرة واحدة لكل طالب</p>
                            </div>
                            <button onClick={() => setCodesModalOpen(false)} className="text-gray-400">✕</button>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-gray-700 font-bold mb-2">عدد الأكواد</label>
                                <input
                                    type="number"
                                    value={generateCount}
                                    onChange={e => setGenerateCount(Math.max(1, Number(e.target.value) || 1))}
                                    className="w-40 p-3 bg-white border border-gray-200 rounded-xl outline-none"
                                />
                                <button onClick={handleGenerate} className="mx-4 px-5 py-3 bg-violet-600 text-white rounded-xl font-bold">توليد</button>
                            </div>

                            {/* Preview generated */}
                            {generatedCodesPreview.length > 0 && (
                                <div className="bg-gray-50 p-4 rounded-xl">
                                    <p className="font-bold mb-2">الأكواد المولدة حديثاً</p>
                                    <div className="flex flex-wrap gap-2">
                                        {generatedCodesPreview.map(c => (
                                            <div key={c} className="px-3 py-2 bg-white border rounded-lg text-sm flex items-center gap-2">
                                                <span className="font-mono">{c}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Existing codes list */}
                            <div className="bg-white border rounded-xl p-4">
                                <div className="flex items-center justify-between">
                                    <p className="font-bold mb-2">جميع الأكواد لهذا الدرس</p>
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={() => {
                                                // copy all codes (value + used flag)
                                                const lesson = activeLevel?.lessons.find(l => l.id === selectedLessonId);
                                                const codes = lesson?.codes ?? [];
                                                if (codes.length === 0) {
                                                    showSuccess('لا توجد أكواد للنسخ');
                                                    return;
                                                }
                                                const text = codes.map(c => `${c.value}${c.used ? ' (مستخدم)' : ''}`).join('\n');
                                                if (navigator.clipboard && navigator.clipboard.writeText) {
                                                    navigator.clipboard.writeText(text).then(() => showSuccess('تم نسخ جميع الأكواد ✓')).catch(() => showSuccess('فشل نسخ الأكواد'));
                                                } else {
                                                    // fallback
                                                    const ta = document.createElement('textarea');
                                                    ta.value = text;
                                                    document.body.appendChild(ta);
                                                    ta.select();
                                                    try { document.execCommand('copy'); showSuccess('تم نسخ جميع الأكواد ✓'); } catch { showSuccess('فشل نسخ الأكواد'); }
                                                    document.body.removeChild(ta);
                                                }
                                            }}
                                            className="px-3 py-1 bg-sky-50 text-sky-600 rounded-md text-sm"
                                        >
                                            نسخ الكل
                                        </button>

                                        <button
                                            onClick={() => {
                                                if (!selectedLessonId) return;
                                                if (!confirm('هل تريد جعل هذا الفيديو عاماً وإزالة جميع الأكواد؟')) return;
                                                updateLesson(activeTab, selectedLessonId, { codes: [], code: '' });
                                                setGeneratedCodesPreview([]);
                                                showSuccess('تم جعل الفيديو عاماً وإزالة جميع الأكواد ✓');
                                            }}
                                            className="px-3 py-1 bg-gray-100 text-gray-700 rounded-md text-sm"
                                        >
                                            اجعل الفيديو عاماً
                                        </button>
                                    </div>
                                </div>
                                <div className="space-y-2 max-h-48 overflow-auto">
                                    {(activeLevel?.lessons.find(l => l.id === selectedLessonId)?.codes ?? []).map(c => (
                                        <div key={c.value} className="flex items-center justify-between gap-4">
                                            <div className="flex items-center gap-3">
                                                <span className="font-mono">{c.value}</span>
                                                <span className={`px-2 py-1 rounded-full text-xs ${c.used ? 'bg-gray-200 text-gray-600' : 'bg-green-50 text-green-700'}`}>{c.used ? 'مستخدم' : 'غير مستخدم'}</span>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <button onClick={() => navigator.clipboard?.writeText(c.value)} className="px-3 py-1 bg-sky-50 text-sky-600 rounded-md">نسخ</button>
                                                <button onClick={() => toggleCodeUsed(selectedLessonId, c.value)} className="px-3 py-1 bg-amber-50 text-amber-600 rounded-md">تبديل حالة</button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* Reset Confirmation Modal */}
            {showResetConfirm && createPortal(
                <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-fade-in">
                    <form onSubmit={handleReset} className="bg-white rounded-3xl p-8 md:p-10 max-w-md w-full text-center shadow-2xl max-h-[90vh] overflow-y-auto overscroll-contain">
                        <div className="w-20 h-20 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-6">
                            <span className="text-4xl">🔄</span>
                        </div>
                        <h3 className="text-2xl font-bold text-gray-900 mb-3">استعادة المحتوى الافتراضي</h3>
                        <p className="text-gray-500 mb-6">سيتم حذف جميع التعديلات واستعادة المحتوى الأصلي. أدخل كلمة مرور لوحة التحكم للتأكيد:</p>
                        <div className="mb-6 text-right">
                            <input
                                type="password"
                                autoFocus
                                value={resetPassword}
                                onChange={(e) => {
                                    setResetPassword(e.target.value);
                                    if (resetPasswordError) setResetPasswordError('');
                                }}
                                placeholder="كلمة مرور لوحة التحكم"
                                className="w-full px-4 py-3.5 rounded-2xl border border-gray-200 focus:border-amber-500 focus:ring-2 focus:ring-amber-200 outline-none text-center font-bold text-gray-800 transition-all"
                            />
                            {resetPasswordError && (
                                <p className="text-red-500 text-sm font-bold mt-2 text-center">{resetPasswordError}</p>
                            )}
                        </div>
                        <div className="flex gap-4">
                            <button
                                type="button"
                                onClick={closeResetConfirmModal}
                                className="flex-1 py-4 bg-gray-100 text-gray-700 rounded-2xl font-bold hover:bg-gray-200 transition-all"
                            >
                                إلغاء
                            </button>
                            <button
                                type="submit"
                                className="flex-1 py-4 bg-amber-500 text-white rounded-2xl font-bold hover:bg-amber-600 transition-all"
                            >
                                استعادة
                            </button>
                        </div>
                    </form>
                </div>,
                document.body
            )}
        </div>
    );
};

// Reusable Lesson Row Component
const LessonRow: React.FC<{
    lesson: Lesson;
    index: number;
    onEdit: () => void;
    onCodes: () => void;
    onDelete: () => void;
}> = ({ lesson, index, onEdit, onCodes, onDelete }) => (
    <div className="bg-white rounded-2xl p-6 border border-gray-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 hover:shadow-md transition-all group">
        <div className="flex items-start gap-4 flex-1">
            <div className="w-10 h-10 bg-sky-100 text-sky-600 rounded-xl flex items-center justify-center font-bold flex-shrink-0">
                {index + 1}
            </div>
            <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3">
                    {lesson.coverImage && (
                        <img src={lesson.coverImage} alt="cover" className="w-20 h-12 object-cover rounded-md flex-shrink-0" />
                    )}
                    <div className="min-w-0">
                        <h4 className="text-lg font-bold text-gray-900">{lesson.title}</h4>
                        <p className="text-gray-500 text-sm mt-1 line-clamp-1">{lesson.description}</p>
                    </div>
                </div>
                <div className="flex gap-4 mt-2 text-xs">
                    {(lesson.videos?.length ?? 0) > 0 && (
                        <span className="bg-red-50 text-red-600 px-3 py-1 rounded-full font-medium">🎥 {lesson.videos?.length} فيديو</span>
                    )}
                    {((lesson.pdfFiles?.length ?? 0) > 0 || lesson.pdfUrl) && (
                        <span className="bg-teal-50 text-teal-600 px-3 py-1 rounded-full font-medium">
                            📄 {lesson.pdfFiles && lesson.pdfFiles.length > 0 ? `${lesson.pdfFiles.length} مذكرة` : 'مذكرة'}
                        </span>
                    )}
                    {lesson.code && (
                        <span className="bg-amber-50 text-amber-600 px-3 py-1 rounded-full font-medium flex items-center gap-1">
                            🔒 كود: {lesson.code}
                        </span>
                    )}
                    {lesson.codes && lesson.codes.length > 0 && (
                        <span className="bg-violet-50 text-violet-600 px-3 py-1 rounded-full font-medium flex items-center gap-1">
                            🎟️ {(lesson.codes.filter(c => !c.used)).length} كود متاح
                        </span>
                    )}
                </div>
            </div>
        </div>
        <div className="flex items-center gap-2">
            <button
                onClick={onEdit}
                className="px-4 py-2 bg-blue-50 text-blue-600 rounded-xl font-bold hover:bg-blue-100 transition-all flex items-center gap-2"
            >
                ✏️ تعديل
            </button>
            <button
                onClick={onCodes}
                className="px-4 py-2 bg-violet-50 text-violet-600 rounded-xl font-bold hover:bg-violet-100 transition-all flex items-center gap-2 opacity-80"
            >
                🎟️ أكواد
            </button>
            <button
                onClick={onDelete}
                className="px-5 py-3 bg-red-50 text-red-600 rounded-xl font-bold hover:bg-red-100 transition-all flex items-center gap-2 opacity-70 group-hover:opacity-100"
            >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
                حذف
            </button>
        </div>
    </div>
);

export default AdminDashboard;
