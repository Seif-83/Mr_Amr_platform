import React from 'react';
import { Link } from 'react-router-dom';
import { useExamStore } from '../useExamStore';

const StudentExams: React.FC = () => {
  const { exams, isLoading } = useExamStore();

  const studentLevel = sessionStorage.getItem('student_level');
  if (!studentLevel) {
    return (
      <div className="relative z-10 p-10 text-center"><div className="glass mx-auto max-w-md rounded-3xl p-10 font-bold text-slate-600">يرجى تسجيل الدخول كطالب لعرض الاختبارات.</div></div>
    );
  }

  const available = exams.filter(e => e.published && e.levelId === studentLevel);

  return (
    <div className="min-h-screen pb-20 relative z-10">
      <div className="page-banner pt-16 pb-28 text-white text-center px-4">
        <h1 className="text-4xl md:text-5xl font-extrabold mb-3">الاختبارات المتاحة</h1>
        <p className="text-sky-100 text-xl">اختر اختباراً لقياس مستواك</p>
      </div>

      <div className="max-w-6xl mx-auto px-4 -mt-16">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {isLoading && <div className="skeleton h-40 rounded-3xl md:col-span-2" />}
          {!isLoading && available.length === 0 && (
            <div className="glass rounded-3xl p-10 text-center font-bold text-slate-500 md:col-span-2">لا توجد اختبارات منشورة لمرحلتك.</div>
          )}
          {available.map(ex => (
            <div key={ex.id} className="glass glass-lift p-6 rounded-3xl flex flex-col justify-between">
              <div>
                <h3 className="font-bold text-xl">{ex.title}</h3>
                <p className="text-sm text-gray-500 mt-2">{ex.description}</p>
                <p className="text-xs text-gray-400 mt-2">
                  أسئلة: {ex.questions?.length ?? 0}
                  {ex.externalLink ? ' • 🔗 رابط اختبار' : ''}
                  {ex.attachmentUrl ? (ex.attachmentType === 'image' ? ' • 🖼️ صورة' : ' • 📄 ملف PDF') : ''}
                  {' • '}زمن: {ex.timeLimitMinutes ?? 'غير محدد'}
                </p>
              </div>
              <div className="mt-4">
                <Link to={`/exam/${ex.id}`} className="btn-liquid w-full">ابدأ الاختبار ←</Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default StudentExams;
