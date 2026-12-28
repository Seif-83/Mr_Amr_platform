import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useContentStore } from '../useContentStore';
import { useStudentStore } from '../useStudentStore';
import { signOut } from 'firebase/auth';
import { auth } from '../firebase';

const Navbar: React.FC = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [, force] = useState(0);
  const navigate = useNavigate();
  const location = useLocation(); // re-render on every route change so the session state is fresh
  const isStudentLoggedIn = sessionStorage.getItem('student_logged_in') === 'true';
  const isAdminLoggedIn = sessionStorage.getItem('admin_authenticated') === 'true';
  const studentName = sessionStorage.getItem('student_name') || '';
  const studentLevel = sessionStorage.getItem('student_level') || '';
  const { levels } = useContentStore();
  const { updateStudent } = useStudentStore();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    const onSession = () => force(n => n + 1);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('student-session-changed', onSession);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('student-session-changed', onSession);
    };
  }, []);

  useEffect(() => {
    if (isStudentLoggedIn && isAdminLoggedIn) {
      sessionStorage.removeItem('admin_authenticated');
      force(n => n + 1);
    }
  }, [isStudentLoggedIn, isAdminLoggedIn]);

  useEffect(() => {
    setIsMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!isMenuOpen) return;
    const previousOverflow = document.body.style.overflowY;
    document.body.style.overflowY = 'hidden';
    return () => {
      document.body.style.overflowY = previousOverflow;
    };
  }, [isMenuOpen]);

  const handleAdminLogout = async () => {
    await signOut(auth).catch(() => undefined);
    sessionStorage.removeItem('student_logged_in');
    sessionStorage.removeItem('student_name');
    sessionStorage.removeItem('student_phone');
    sessionStorage.removeItem('student_id');
    sessionStorage.removeItem('student_level');
    localStorage.removeItem('student_phone_persist');
    sessionStorage.removeItem('admin_authenticated');
    setIsMenuOpen(false);
    window.dispatchEvent(new Event('student-session-changed'));
    navigate('/');
    force(n => n + 1);
  };

  const handleAdminReset = () => {
    setIsMenuOpen(false);
    navigate('/admin');
    window.setTimeout(() => window.dispatchEvent(new Event('open-admin-reset-confirm')), 0);
  };

  const handleStudentLogout = () => {
    sessionStorage.removeItem('student_logged_in');
    sessionStorage.removeItem('student_name');
    sessionStorage.removeItem('student_phone');
    sessionStorage.removeItem('student_id');
    sessionStorage.removeItem('student_level');
    localStorage.removeItem('student_phone_persist');
    window.dispatchEvent(new Event('student-session-changed'));
    setIsMenuOpen(false);
    navigate('/');
    force(n => n + 1);
  };

  const changeLevel = async (newLevel: string) => {
    sessionStorage.setItem('student_level', newLevel);
    const sid = sessionStorage.getItem('student_id');
    if (sid) {
      try {
        await updateStudent(sid, { level: newLevel });
      } catch (err) {
        console.error('Failed to update student level', err);
      }
    }
    // refresh to apply new level everywhere
    window.location.reload();
  };

  return (
    <nav className="sticky top-0 z-50 px-3 pt-3 md:px-6">
      <div
        className={`glass glass-pill relative mx-auto flex max-w-6xl items-center justify-between px-4 transition-all duration-500 md:px-6 ${scrolled ? 'h-14 shadow-2xl' : 'h-16'}`}
      >
        {/* Brand */}
        <Link to="/" className="group relative z-10 flex items-center">
          <span className="hidden text-lg font-black text-slate-800 sm:block">
            الأستاذ <span className="text-gradient">عمرو محسن</span>
          </span>
        </Link>

        {/* Desktop */}
        <div className="relative z-10 hidden items-center gap-4 md:flex">
          <Link to="/" className="rounded-full px-4 py-2 font-bold text-slate-600 transition-colors hover:bg-white/60 hover:text-sky-600">
            الرئيسية
          </Link>
          {isAdminLoggedIn ? (
            <div className="flex items-center gap-3">
              <Link to="/admin" className="btn-liquid btn-liquid-green !px-5 !py-2 text-sm">
                لوحة التحكم
              </Link>
              <button onClick={handleAdminLogout} className="rounded-full px-3 py-1.5 text-sm font-bold text-red-500 transition-colors hover:bg-red-50">
                تسجيل الخروج
              </button>
            </div>
          ) : isStudentLoggedIn ? (
            <div className="flex items-center gap-3">
              <a
                href="https://ipn.eg/S/amrmohsenhassanaly/instapay/21x3Xu"
                target="_blank"
                rel="noopener noreferrer"
                className="btn-liquid btn-liquid-green !px-4 !py-2 text-sm"
              >
                وسيلة دفع
              </a>
              <span className="chip">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                {studentName}
              </span>
              <select
                value={studentLevel}
                onChange={e => changeLevel(e.target.value)}
                className="input-glass !w-auto cursor-pointer !rounded-xl !px-3 !py-1.5 text-sm font-bold"
              >
                {levels.map(l => (
                  <option key={l.id} value={l.id}>{l.titleAr}</option>
                ))}
              </select>
              <button onClick={handleStudentLogout} className="rounded-full px-3 py-1.5 text-sm font-bold text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500">
                خروج
              </button>
            </div>
          ) : (
            <Link to="/login" className="btn-liquid !px-6 !py-2 text-sm">
              تسجيل الدخول
            </Link>
          )}
        </div>

        {/* Mobile burger */}
        <button
          onClick={() => setIsMenuOpen(true)}
          aria-label="القائمة"
          className="absolute right-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/60 text-slate-600 shadow-[inset_0_1px_1px_#fff] transition-transform active:scale-90 md:hidden"
        >
          <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16m-7 6h7" /></svg>
        </button>
      </div>

      {/* Mobile drawer (portalled so it covers the full viewport) */}
      {isMenuOpen &&
        createPortal(
          <div className="fixed inset-0 z-[100]">
            <div className="absolute inset-0 animate-fade-in bg-slate-900/40 backdrop-blur-sm" onClick={() => setIsMenuOpen(false)} />

            <div className="glass glass-strong animate-slide-in-right absolute bottom-3 right-3 top-3 flex w-3/4 max-w-xs flex-col overflow-hidden rounded-[2rem]">
              <div className="relative z-10 flex items-center justify-between border-b border-white/60 p-4">
                <span className="text-lg font-black text-slate-800">القائمة</span>
                <button onClick={() => setIsMenuOpen(false)} className="flex h-10 w-10 items-center justify-center rounded-full bg-white/60 text-slate-500 transition-colors hover:text-red-500">
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>

              <div className="relative z-10 min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4" style={{ WebkitOverflowScrolling: 'touch' }}>
                <Link to="/" onClick={() => setIsMenuOpen(false)} className="block rounded-2xl bg-white/60 px-4 py-3 text-right text-lg font-bold text-slate-700 shadow-[inset_0_1px_1px_#fff] transition-all hover:bg-white/90 hover:text-sky-600">
                  الرئيسية 🏠
                </Link>

                {isAdminLoggedIn ? (
                  <div className="space-y-2 rounded-3xl bg-white/40 p-3">
                    {[
                      { label: '👥 الطلاب', to: '/admin/students' },
                      { label: '📝 اختبارات', to: '/admin/exams' },
                      { label: '📊 النتائج', to: '/admin/exam-results' },
                    ].map(item => (
                      <Link key={item.to} to={item.to} onClick={() => setIsMenuOpen(false)} className="block w-full rounded-2xl bg-white/70 px-4 py-3 text-right font-bold text-slate-700 transition-all hover:bg-white">
                        {item.label}
                      </Link>
                    ))}
                    <button onClick={handleAdminReset} className="w-full rounded-2xl bg-white/70 px-4 py-3 text-right font-bold text-slate-700 transition-all hover:bg-white">
                      🔄 استعادة
                    </button>
                    <button onClick={handleAdminLogout} className="w-full rounded-2xl bg-gradient-to-r from-red-500 to-rose-400 px-4 py-3 text-right font-bold text-white shadow-lg shadow-red-500/25 transition-all active:scale-95">
                      🚪 خروج
                    </button>
                  </div>
                ) : isStudentLoggedIn ? (
                  <div className="space-y-3 rounded-3xl bg-white/40 p-4">
                    <div className="text-right">
                      <span className="mb-1 block text-xs text-slate-500">مرحباً بك</span>
                      <span className="text-lg font-black text-sky-700">{studentName} 🎓</span>
                    </div>
                    <div className="text-right">
                      <label className="text-xs text-slate-500">المرحلة:</label>
                      <select value={studentLevel} onChange={e => changeLevel(e.target.value)} className="input-glass mt-2 !rounded-xl !p-2 font-bold">
                        {levels.map(l => <option key={l.id} value={l.id}>{l.titleAr}</option>)}
                      </select>
                    </div>
                    <a
                      href="https://ipn.eg/S/amrmohsenhassanaly/instapay/21x3Xu"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setIsMenuOpen(false)}
                      className="btn-liquid btn-liquid-green w-full !py-2.5 text-sm"
                    >
                      وسيلة الدفع
                    </a>
                    <button onClick={handleStudentLogout} className="w-full rounded-full bg-white/80 py-2.5 text-sm font-bold text-red-500 shadow-sm transition-all hover:bg-red-50">
                      تسجيل الخروج
                    </button>
                  </div>
                ) : (
                  <Link to="/login" onClick={() => setIsMenuOpen(false)} className="btn-liquid mt-4 w-full !py-3.5 text-lg">
                    تسجيل الدخول 👨‍🎓
                  </Link>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </nav>
  );
};

export default Navbar;
