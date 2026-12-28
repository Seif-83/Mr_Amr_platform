
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { signInWithEmailAndPassword, onAuthStateChanged } from 'firebase/auth';
import { auth } from '../firebase';
import {
    isBiometricSupported,
    hasRegisteredBiometric,
    authenticateWithBiometric
} from '../biometricAuth';

const SAVED_ADMIN_EMAIL_KEY = 'admin_last_email';

const LoginSelection: React.FC = () => {
    const navigate = useNavigate();
    const [showPasswordInput, setShowPasswordInput] = useState(false);
    const [email, setEmail] = useState(() => localStorage.getItem(SAVED_ADMIN_EMAIL_KEY) || '');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [biometricReady, setBiometricReady] = useState(false);
    const [biometricLoading, setBiometricLoading] = useState(false);

    useEffect(() => {
        if (!hasRegisteredBiometric()) return;
        const unsubscribe = onAuthStateChanged(auth, (user) => {
            if (user) {
                isBiometricSupported().then(ok => setBiometricReady(ok));
            } else {
                setBiometricReady(false);
            }
        });
        return () => unsubscribe();
    }, []);

    const finishTeacherLogin = () => {
        sessionStorage.removeItem('student_logged_in');
        sessionStorage.removeItem('student_name');
        sessionStorage.removeItem('student_phone');
        sessionStorage.removeItem('student_id');
        sessionStorage.removeItem('student_level');
        sessionStorage.setItem('admin_authenticated', 'true');
        navigate('/admin');
    };

    const handleBiometricLogin = async () => {
        setError('');
        setBiometricLoading(true);
        try {
            if (!auth.currentUser) {
                setError('يرجى تسجيل الدخول بالبريد وكلمة المرور أولاً');
                return;
            }
            const ok = await authenticateWithBiometric();
            if (ok) {
                finishTeacherLogin();
            } else {
                setError('تعذر التحقق من البصمة');
            }
        } catch {
            setError('تم إلغاء التحقق أو فشلت البصمة، أدخل كلمة المرور');
        } finally {
            setBiometricLoading(false);
        }
    };

    const handleTeacherClick = () => {
        setShowPasswordInput(true);
    };

    const handlePasswordSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!email.trim() || !password) {
            setError('يرجى إدخال البريد الإلكتروني وكلمة المرور');
            return;
        }
        setLoading(true);
        setError('');
        try {
            await signInWithEmailAndPassword(auth, email.trim(), password);
            localStorage.setItem(SAVED_ADMIN_EMAIL_KEY, email.trim());
            finishTeacherLogin();
        } catch {
            setError('البريد الإلكتروني أو كلمة المرور غير صحيحة');
        } finally {
            setLoading(false);
        }
    };

    const handleStudentLogin = () => {
        sessionStorage.removeItem('admin_authenticated');
        navigate('/student-login');
    };

    if (showPasswordInput) {
        return (
            <div className="min-h-[85vh] flex items-center justify-center relative z-10 px-4 py-12">
                <div className="glass glass-strong animate-pop-in max-w-md w-full rounded-[2.5rem] p-10 text-center">
                    <div className="icon-tile w-24 h-24 mx-auto mb-8 animate-science-float">
                        <svg className="w-12 h-12 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                        </svg>
                    </div>

                    <h2 className="text-3xl font-black text-slate-800 mb-2">تأكيد الهوية</h2>
                    <p className="text-slate-500 mb-8">يرجى إدخال بيانات حساب المعلم للمتابعة</p>

                    <form onSubmit={handlePasswordSubmit} className="space-y-4">
                        <input
                            type="email"
                            dir="ltr"
                            value={email}
                            onChange={(e) => { setEmail(e.target.value); setError(''); }}
                            placeholder="البريد الإلكتروني للمعلم"
                            className="input-glass text-center text-base font-bold !p-4"
                            autoFocus={!email}
                        />
                        <input
                            type="password"
                            value={password}
                            onChange={(e) => { setPassword(e.target.value); setError(''); }}
                            placeholder="كلمة المرور"
                            className="input-glass text-center text-xl font-bold !p-4"
                            autoFocus={Boolean(email)}
                        />
                        {error && <p className="text-red-500 font-bold animate-shake">{error}</p>}

                        <div className="flex flex-col gap-4">
                            <button
                                type="submit"
                                disabled={loading}
                                className="btn-liquid w-full !py-4 text-xl disabled:opacity-60"
                            >
                                {loading ? 'جاري الدخول...' : 'دخول'}
                            </button>
                            {biometricReady && (
                                <button
                                    type="button"
                                    onClick={handleBiometricLogin}
                                    disabled={biometricLoading}
                                    className="w-full py-3.5 rounded-2xl bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 font-bold text-base transition-all flex items-center justify-center gap-2"
                                >
                                    {biometricLoading ? '⏳ جاري التحقق...' : '🔐 دخول سريع بالبصمة'}
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => setShowPasswordInput(false)}
                                className="w-full py-2 text-slate-400 hover:text-slate-600 font-medium transition-colors"
                            >
                                رجوع
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-[85vh] flex items-center justify-center relative z-10 px-4 py-12">
            <div className="max-w-4xl w-full">
                <div className="text-center mb-12 animate-page-in">
                    <h2 className="text-4xl md:text-5xl font-black text-slate-800 mb-4">تسجيل الدخول</h2>
                    <p className="text-xl text-slate-500">من فضلك اختر نوع الحساب للمتابعة</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-12">
                    {/* Teacher Card */}
                    <button
                        onClick={handleTeacherClick}
                        className="glass glass-lift tilt group relative rounded-[2.5rem] p-10 overflow-hidden text-right w-full"
                    >
                        <div className="absolute top-0 right-0 w-40 h-40 bg-sky-400/20 rounded-bl-[6rem] -mr-10 -mt-10 group-hover:scale-125 transition-transform duration-700"></div>

                        <div className="relative z-10">
                            <div className="icon-tile w-20 h-20 mb-8 group-hover:scale-110 group-hover:rotate-6 transition-transform duration-500" style={{ ['--tile-a' as any]: '#0284c7', ['--tile-b' as any]: '#38bdf8' }}>
                                <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5.121 17.804A13.937 13.937 0 0112 16c2.5 0 4.847.655 6.879 1.804M15 10a3 3 0 11-6 0 3 3 0 016 0zm6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                            </div>

                            <h3 className="text-3xl font-black text-slate-800 mb-4">معلم / مسؤول</h3>
                            <p className="text-slate-500 text-lg leading-relaxed">
                                الدخول إلى لوحة التحكم لإدارة المنهج والطلاب والاختبارات.
                            </p>

                            <div className="mt-8 flex items-center gap-2 text-sky-600 font-bold group-hover:gap-4 transition-all duration-300">
                                <span>دخول لوحة التحكم</span>
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
                                </svg>
                            </div>
                        </div>
                    </button>

                    {/* Student Card */}
                    <button
                        onClick={handleStudentLogin}
                        className="glass glass-lift tilt group relative rounded-[2.5rem] p-10 overflow-hidden text-right w-full"
                    >
                        <div className="absolute top-0 right-0 w-40 h-40 bg-teal-400/20 rounded-bl-[6rem] -mr-10 -mt-10 group-hover:scale-125 transition-transform duration-700"></div>

                        <div className="relative z-10">
                            <div className="icon-tile w-20 h-20 mb-8 group-hover:scale-110 group-hover:-rotate-6 transition-transform duration-500" style={{ ['--tile-a' as any]: '#0d9488', ['--tile-b' as any]: '#2dd4bf', ['--tile-shadow' as any]: 'rgba(20,184,166,.65)' }}>
                                <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                                </svg>
                            </div>

                            <h3 className="text-3xl font-black text-slate-800 mb-4">طالب</h3>
                            <p className="text-slate-500 text-lg leading-relaxed">
                                الدخول لمراجعة الدروس، المذكرات، والمشاركة في الاختبارات.
                            </p>

                            <div className="mt-8 flex items-center gap-2 text-teal-600 font-bold group-hover:gap-4 transition-all duration-300">
                                <span>دخول الطالب</span>
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
                                </svg>
                            </div>
                        </div>
                    </button>
                </div>
            </div>
        </div>
    );
};

export default LoginSelection;
