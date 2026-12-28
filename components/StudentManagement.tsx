
import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useStudentStore, Student } from '../useStudentStore';

const StudentManagement: React.FC = () => {
    const navigate = useNavigate();
    const {
        students,
        totalCount,
        isLoading,
        isLoadingMore,
        hasMore,
        loadMoreStudents,
        searchAllStudents,
        fetchByLevel,
        removeStudent
    } = useStudentStore({ autoListen: true, pageSize: 20 });
    const [searchQuery, setSearchQuery] = useState('');
    const [levelFilter, setLevelFilter] = useState<'all' | '1st-prep' | '2nd-prep' | '3rd-prep' | '1st-sec' | '2nd-sec'>('all');
    const [queryResults, setQueryResults] = useState<Student[] | null>(null);
    const [isQuerying, setIsQuerying] = useState(false);
    const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
    const [successMsg, setSuccessMsg] = useState('');

    // Auth guard
    useEffect(() => {
        if (sessionStorage.getItem('admin_authenticated') !== 'true') {
            navigate('/admin-login');
        }
    }, [navigate]);

    const showSuccess = (msg: string) => {
        setSuccessMsg(msg);
        setTimeout(() => setSuccessMsg(''), 3000);
    };

    useEffect(() => {
        const q = searchQuery.trim();
        if (!q && levelFilter === 'all') {
            setQueryResults(null);
            setIsQuerying(false);
            return;
        }

        let cancelled = false;
        setIsQuerying(true);
        const timer = setTimeout(async () => {
            try {
                const res = q
                    ? await searchAllStudents(q, levelFilter)
                    : await fetchByLevel(levelFilter);
                if (!cancelled) setQueryResults(res);
            } catch (err) {
                console.error(err);
                if (!cancelled) setQueryResults([]);
            } finally {
                if (!cancelled) setIsQuerying(false);
            }
        }, q ? 250 : 0);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [searchQuery, levelFilter, searchAllStudents, fetchByLevel]);

    const handleDelete = async (studentId: string) => {
        await removeStudent(studentId);
        setQueryResults(prev => (prev ? prev.filter(s => s.id !== studentId) : null));
        setDeleteConfirm(null);
        showSuccess('تم حذف الطالب بنجاح ✓');
    };

    const isFilteredMode = Boolean(searchQuery.trim() || levelFilter !== 'all');
    const filteredStudents = isFilteredMode ? (queryResults ?? []) : students;
    const showSkeleton = isLoading || (isFilteredMode && isQuerying);

    const levelTabs: { id: 'all' | '1st-prep' | '2nd-prep' | '3rd-prep' | '1st-sec' | '2nd-sec'; label: string }[] = [
        { id: 'all', label: 'الكل' },
        { id: '1st-prep', label: 'الصف الأول الإعدادي' },
        { id: '2nd-prep', label: 'الصف الثاني الإعدادي' },
        { id: '3rd-prep', label: 'الصف الثالث الإعدادي' },
        { id: '1st-sec', label: 'الصف الأول الثانوي' },
        { id: '2nd-sec', label: 'الصف الثاني الثانوي' },
    ];

    const formatDate = (dateStr: string) => {
        try {
            const d = new Date(dateStr);
            return d.toLocaleDateString('ar-EG', {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
            });
        } catch {
            return dateStr;
        }
    };

    return (
        <div className="min-h-screen pb-20 relative z-10">
            {/* Header */}
            <div className="page-banner pt-16 pb-28 text-white text-center px-4">
                <h1 className="text-4xl md:text-5xl font-extrabold mb-3">إدارة الطلاب</h1>
                <p className="text-sky-100 text-xl">عرض وإدارة الطلاب المسجلين في المنصة</p>
                <div className="mt-6 flex justify-center gap-4">
                    <Link
                        to="/admin"
                        className="bg-white/10 hover:bg-white/20 px-5 py-2 rounded-full transition-all text-sm"
                    >
                        ← الرجوع للوحة التحكم
                    </Link>
                </div>
            </div>

            <div className="max-w-6xl mx-auto px-4 -mt-10">

                {/* Success message */}
                {successMsg && (
                    <div className="mb-6 bg-green-50 border border-green-200 text-green-700 px-6 py-4 rounded-2xl text-center font-bold text-lg animate-fade-in">
                        {successMsg}
                    </div>
                )}

                {/* Stats + Search + Level Tabs */}
                <div className="bg-glass rounded-2xl shadow-lg p-6 mb-8 border border-white/50 space-y-5">
                    <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                        <div className="flex items-center gap-6">
                            <div className="bg-sky-50 p-4 rounded-2xl">
                                <div className="text-3xl font-extrabold text-sky-600">
                                    {isFilteredMode ? filteredStudents.length : (totalCount ?? students.length)}
                                </div>
                                <div className="text-sm text-gray-500 font-medium">
                                    {isFilteredMode ? 'طالب في التصفية' : 'إجمالي الطلاب المسجلين'}
                                </div>
                            </div>
                        </div>
                        <div className="flex-1 max-w-md w-full">
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                                placeholder="🔍 بحث بالاسم أو رقم الهاتف..."
                                className="w-full p-4 bg-white border border-gray-200 rounded-xl focus:ring-4 focus:ring-sky-500/20 focus:border-sky-500 outline-none transition-all text-right"
                            />
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2 border-t border-gray-100">
                        {levelTabs.map(tab => (
                            <button
                                key={tab.id}
                                onClick={() => setLevelFilter(tab.id)}
                                className={`px-4 py-2 rounded-xl font-bold text-sm transition-all flex items-center gap-2 ${
                                    levelFilter === tab.id
                                        ? 'bg-sky-600 text-white shadow-md shadow-sky-500/20'
                                        : 'bg-white/80 text-gray-600 hover:bg-sky-50 border border-gray-200'
                                }`}
                            >
                                <span>{tab.label}</span>
                                {tab.id === 'all' && (
                                    <span className={`px-2 py-0.5 rounded-full text-xs ${
                                        levelFilter === tab.id ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-600'
                                    }`}>
                                        {totalCount ?? students.length}
                                    </span>
                                )}
                                {tab.id !== 'all' && levelFilter === tab.id && !isQuerying && (
                                    <span className="px-2 py-0.5 rounded-full text-xs bg-white/20 text-white">
                                        {filteredStudents.length}
                                    </span>
                                )}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Loading Skeleton */}
                {showSkeleton ? (
                    <div className="bg-glass rounded-[2rem] shadow-xl border border-white/50 p-6 space-y-4" aria-busy="true">
                        {[1, 2, 3, 4, 5].map(i => (
                            <div key={i} className="flex items-center justify-between gap-4 rounded-2xl bg-white/70 p-4">
                                <div className="flex items-center gap-3 flex-1">
                                    <div className="skeleton h-10 w-10 rounded-full shrink-0" />
                                    <div className="space-y-2 flex-1 max-w-xs">
                                        <div className="skeleton h-4 w-3/4 rounded-lg" />
                                        <div className="skeleton h-3 w-1/2 rounded-lg" />
                                    </div>
                                </div>
                                <div className="skeleton hidden md:block h-6 w-20 rounded-full" />
                                <div className="skeleton hidden md:block h-6 w-28 rounded-lg" />
                                <div className="skeleton h-9 w-9 rounded-xl shrink-0" />
                            </div>
                        ))}
                    </div>
                ) : filteredStudents.length === 0 ? (
                    <div className="bg-glass rounded-[2rem] shadow-xl border border-white/50 p-16 text-center">
                        <svg className="w-20 h-20 mx-auto mb-6 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                        </svg>
                        <p className="text-xl font-bold text-gray-400">
                            {searchQuery ? 'لا توجد نتائج للبحث' : 'لا يوجد طلاب مسجلين بعد'}
                        </p>
                        <p className="mt-2 text-gray-400">
                            {searchQuery ? 'جرب البحث بكلمة مختلفة' : 'سيظهر الطلاب هنا بعد تسجيل الدخول'}
                        </p>
                    </div>
                ) : (
                    <div className="bg-glass rounded-[2rem] shadow-xl border border-white/50 overflow-hidden">
                        {/* Table Header */}
                        <div className="hidden md:grid grid-cols-12 gap-4 p-6 border-b border-gray-100 bg-gray-50/50 font-bold text-gray-600 text-sm">
                            <div className="col-span-1 text-center">#</div>
                            <div className="col-span-3">الاسم</div>
                            <div className="col-span-2">المرحلة</div>
                            <div className="col-span-2">رقم الهاتف</div>
                            <div className="col-span-2">تاريخ التسجيل</div>
                            <div className="col-span-1">آخر ظهور</div>
                            <div className="col-span-1 text-center">إجراء</div>
                        </div>

                        {/* Student Rows */}
                        {filteredStudents.map((student, index) => (
                            <div
                                key={student.id}
                                className="hidden md:grid md:grid-cols-12 gap-4 p-6 border-b border-gray-50 hover:bg-sky-50/30 transition-all items-center"
                            >
                                <div className="hidden md:flex col-span-1 justify-center">
                                    <div className="w-8 h-8 bg-sky-100 text-sky-600 rounded-lg flex items-center justify-center font-bold text-sm">
                                        {index + 1}
                                    </div>
                                </div>
                                <div className="col-span-3">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 bg-gradient-to-br from-sky-400 to-teal-400 rounded-full flex items-center justify-center text-white font-bold flex-shrink-0">
                                            {student.name.charAt(0)}
                                        </div>
                                        <span className="font-bold text-gray-900">{student.name}</span>
                                    </div>
                                </div>
                                <div className="col-span-2">
                                    <span className="md:hidden font-bold text-gray-400 ml-2">المرحلة:</span>
                                    <span className="inline-block px-3 py-1 bg-gray-100 rounded-full text-xs font-bold text-gray-600">
                                        {student.level === '1st-prep' ? '1 إعدادي' :
                                            student.level === '2nd-prep' ? '2 إعدادي' :
                                                student.level === '3rd-prep' ? '3 إعدادي' :
                                                    student.level === '1st-sec' ? '1 ثانوي' :
                                                        student.level === '2nd-sec' ? '2 ثانوي' : 'غير محدد'}
                                    </span>
                                </div>
                                <div className="col-span-2 text-gray-600" dir="ltr">
                                    <span className="md:hidden font-bold text-gray-400 ml-2">الهاتف:</span>
                                    📱 {student.phone}
                                </div>
                                <div className="col-span-2 text-gray-500 text-sm">
                                    <span className="md:hidden font-bold text-gray-400 ml-2">التسجيل:</span>
                                    {formatDate(student.loginDate)}
                                </div>
                                <div className="col-span-1 text-gray-500 text-sm">
                                    <span className="md:hidden font-bold text-gray-400 ml-2">آخر ظهور:</span>
                                    {formatDate(student.lastSeen)}
                                </div>
                                <div className="col-span-1 flex justify-center">
                                    <button
                                        onClick={() => setDeleteConfirm(student.id)}
                                        className="p-2 bg-red-50 text-red-500 rounded-lg hover:bg-red-100 transition-all"
                                        title="حذف الطالب"
                                    >
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                        </svg>
                                    </button>
                                </div>
                            </div>
                        ))}
                        <div className="md:hidden">
                            {filteredStudents.map(student => (
                                <div key={`mobile-${student.id}`} className="border-b border-gray-100 p-4">
                                    <div className="rounded-3xl bg-white p-5 shadow-sm">
                                        <div className="flex items-center justify-between gap-3">
                                            <div className="flex min-w-0 items-center gap-3">
                                                <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-400 to-teal-400 font-bold text-white">
                                                    {student.name.charAt(0)}
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="truncate font-black text-gray-900">{student.name}</p>
                                                    <p className="text-xs text-gray-400">طالب مسجل</p>
                                                </div>
                                            </div>
                                            <button onClick={() => setDeleteConfirm(student.id)} className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-500" title="حذف الطالب">
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                            </button>
                                        </div>
                                        <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
                                            <div className="rounded-xl bg-gray-50 p-3">
                                                <p className="text-xs text-gray-400">المرحلة</p>
                                                <p className="mt-1 font-bold text-gray-700">{student.level === '1st-prep' ? 'الأول الإعدادي' : student.level === '2nd-prep' ? 'الثاني الإعدادي' : student.level === '3rd-prep' ? 'الثالث الإعدادي' : student.level === '1st-sec' ? 'الأول الثانوي' : student.level === '2nd-sec' ? 'الثاني الثانوي' : 'غير محدد'}</p>
                                            </div>
                                            <div className="rounded-xl bg-gray-50 p-3" dir="ltr">
                                                <p className="text-right text-xs text-gray-400">الهاتف</p>
                                                <p className="mt-1 text-right font-bold text-gray-700">{student.phone}</p>
                                            </div>
                                            <div className="col-span-2 rounded-xl bg-gray-50 p-3">
                                                <p className="text-xs text-gray-400">التسجيل</p>
                                                <p className="mt-1 text-xs font-bold text-gray-700">{formatDate(student.loginDate)}</p>
                                            </div>
                                            <div className="col-span-2 rounded-xl bg-gray-50 p-3">
                                                <p className="text-xs text-gray-400">آخر ظهور</p>
                                                <p className="mt-1 text-xs font-bold text-gray-700">{formatDate(student.lastSeen)}</p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {!isFilteredMode && hasMore && (
                            <div className="p-6 text-center border-t border-gray-100 bg-white/40">
                                <button
                                    type="button"
                                    onClick={loadMoreStudents}
                                    disabled={isLoadingMore}
                                    className="px-8 py-3 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-bold transition-all disabled:opacity-60 shadow-sm"
                                >
                                    {isLoadingMore ? 'جاري تحميل المزيد...' : 'عرض المزيد من الطلاب ↓'}
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Delete Confirmation Modal */}
            {deleteConfirm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm px-4 animate-fade-in">
                    <div className="bg-white rounded-3xl p-10 max-w-md w-full text-center shadow-2xl">
                        <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
                            <svg className="w-10 h-10 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                            </svg>
                        </div>
                        <h3 className="text-2xl font-bold text-gray-900 mb-3">تأكيد حذف الطالب</h3>
                        <p className="text-gray-500 mb-8">هل أنت متأكد من حذف هذا الطالب من القائمة؟</p>
                        <div className="flex gap-4">
                            <button
                                onClick={() => setDeleteConfirm(null)}
                                className="flex-1 py-4 bg-gray-100 text-gray-700 rounded-2xl font-bold hover:bg-gray-200 transition-all"
                            >
                                إلغاء
                            </button>
                            <button
                                onClick={() => handleDelete(deleteConfirm)}
                                className="flex-1 py-4 bg-red-500 text-white rounded-2xl font-bold hover:bg-red-600 transition-all"
                            >
                                حذف
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default StudentManagement;
