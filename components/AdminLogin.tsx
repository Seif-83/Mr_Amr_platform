
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ADMIN_PASSWORD } from '../constants';
import {
    isBiometricSupported,
    hasRegisteredBiometric,
    authenticateWithBiometric
} from '../biometricAuth';

const AdminLogin: React.FC = () => {
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [isShaking, setIsShaking] = useState(false);
    const [biometricReady, setBiometricReady] = useState(false);
    const [biometricLoading, setBiometricLoading] = useState(false);
    const navigate = useNavigate();

    useEffect(() => {
        if (!hasRegisteredBiometric()) return;
        isBiometricSupported().then(ok => setBiometricReady(ok));
    }, []);

    const handleBiometricLogin = async () => {
        setError('');
        setBiometricLoading(true);
        try {
            const ok = await authenticateWithBiometric();
            if (ok) {
                sessionStorage.setItem('admin_authenticated', 'true');
                navigate('/admin');
            } else {
                setError('تعذر التحقق من البصمة');
            }
        } catch {
            setError('تم إلغاء التحقق أو فشلت البصمة، أدخل كلمة المرور');
        } finally {
            setBiometricLoading(false);
        }
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (password.trim() === ADMIN_PASSWORD) {
            sessionStorage.setItem('admin_authenticated', 'true');
            navigate('/admin');
        } else {
            setError('كلمة المرور غير صحيحة');
            setIsShaking(true);
            setTimeout(() => setIsShaking(false), 500);
        }
    };

    return (
        <div className="min-h-[85vh] flex items-center justify-center relative z-10 px-4 py-10">
            <div
                className={`glass glass-strong animate-pop-in rounded-[2.5rem] p-10 md:p-14 text-center max-w-md w-full ${isShaking ? 'animate-shake' : ''}`}
            >
                {/* Admin Icon */}
                <div className="icon-tile w-24 h-24 mx-auto mb-8 animate-science-float">
                    <svg className="w-12 h-12 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5.121 17.804A13.937 13.937 0 0112 16c2.5 0 4.847.655 6.879 1.804M15 10a3 3 0 11-6 0 3 3 0 016 0zm6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                </div>

                <h2 className="text-3xl font-black text-slate-800 mb-2">لوحة التحكم</h2>
                <p className="text-slate-500 mb-10 text-lg">أدخل كلمة المرور للدخول إلى لوحة تحكم المعلم</p>

                <form onSubmit={handleSubmit} className="space-y-6">
                    <input
                        type="password"
                        value={password}
                        onChange={(e) => { setPassword(e.target.value); setError(''); }}
                        placeholder="كلمة المرور"
                        className="input-glass text-center text-xl font-bold !p-5"
                        autoFocus
                    />
                    {error && <p className="text-red-500 font-bold animate-fade-in">{error}</p>}
                    <button
                        type="submit"
                        className="btn-liquid w-full !py-4 text-xl"
                    >
                        دخول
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
                </form>
            </div>
        </div>
    );
};

export default AdminLogin;
