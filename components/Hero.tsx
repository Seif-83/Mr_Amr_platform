import React from 'react';
import { Link } from 'react-router-dom';
import { useContentStore } from '../useContentStore';
import { Reveal } from './Liquid';

const Hero: React.FC = () => {
  const { siteSettings } = useContentStore();
  const loggedIn = sessionStorage.getItem('student_logged_in') === 'true';

  return (
    <section className="relative z-10 overflow-hidden">
      <div className="relative mx-auto max-w-7xl px-4 pb-20 pt-14 sm:px-6 lg:px-8 lg:pb-28 lg:pt-20">
        <div className="grid grid-cols-1 items-center gap-14 lg:grid-cols-12">
          {/* Text */}
          <div className="order-1 text-center lg:col-span-7 lg:text-right">
            <Reveal>
              <span className="chip mb-6">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal-400 opacity-75" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-teal-500" />
                </span>
                منصة تعليمية للمرحلة الإعدادية
              </span>
            </Reveal>

            <Reveal delay={100}>
              <h1 className="mb-8 text-5xl font-black leading-[1.15] text-slate-900 lg:text-7xl">
                <span className="mb-3 block">الرياضيات أسهل مع</span>
                <span className="text-gradient block pb-2">الأستاذ عمرو محسن</span>
              </h1>
            </Reveal>

            <Reveal delay={220}>
              <p className="mx-auto max-w-2xl text-xl font-medium leading-relaxed text-slate-600 lg:mx-0 lg:text-2xl">
                نفتح لك أبواب التميز في مادة الرياضيات. شروحات مبسطة، تمارين تفاعلية، ومتابعة دقيقة لكل طالب.
              </p>
            </Reveal>

            <Reveal delay={340}>
              <div className="mt-10 flex flex-wrap items-center justify-center gap-4 lg:justify-start">
                <a href="https://wa.me/201211143632" target="_blank" rel="noopener noreferrer" className="btn-liquid !px-9 !py-4 text-lg md:text-xl">
                  <span>تواصل معنا الآن</span>
                  <svg className="h-6 w-6 rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17 8l4 4m0 0l-4 4m4-4H3" /></svg>
                </a>
                {loggedIn ? (
                  <a
                    href="#levels"
                    onClick={e => {
                      e.preventDefault();
                      document.getElementById('levels')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="btn-glass !px-8 !py-4 text-lg"
                  >
                    ابدأ المذاكرة ↓
                  </a>
                ) : (
                  <Link to="/login" className="btn-glass !px-8 !py-4 text-lg">
                    تسجيل الدخول
                  </Link>
                )}
              </div>
            </Reveal>

            <Reveal delay={460}>
              <div className="mt-10 flex flex-wrap justify-center gap-3 lg:justify-start">
                <span className="chip">🎥 فيديوهات</span>
                <span className="chip">📚 مذكرات PDF</span>
                <span className="chip">📝 اختبارات</span>
              </div>
            </Reveal>
          </div>

          {/* Visual */}
          <div className="relative order-2 lg:col-span-5">
            <Reveal delay={200}>
              <div className="relative">
                {/* morphing colour blob behind the glass frame */}
                <div className="animate-blob absolute -inset-6 -z-10 bg-gradient-to-br from-sky-300/70 via-teal-200/60 to-indigo-300/60 blur-2xl" />

                <div className="glass tilt rounded-[2.75rem] p-3">
                  <div className="group relative overflow-hidden rounded-[2.1rem]">
                    <img
                      className="aspect-video w-full object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-110"
                      src={siteSettings.heroImage}
                      alt="الأستاذ عمرو محسن - Easy Maths"
                      width={1600}
                      height={900}
                      fetchPriority="high"
                      decoding="async"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-sky-900/30 via-transparent to-white/10" />
                    {/* moving sheen */}
                    <div className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/40 to-transparent transition-all duration-1000 group-hover:left-[130%]" />
                  </div>
                </div>

                {/* floating glass cards */}
                <div className="glass animate-science-float absolute -bottom-8 -left-4 hidden rounded-3xl p-4 md:block lg:-left-8">
                  <div className="flex items-center gap-3">
                    <div className="icon-tile h-12 w-12 text-2xl" style={{ ['--tile-a' as any]: '#38bdf8', ['--tile-b' as any]: '#6366f1' }}>📐</div>
                    <div className="text-right">
                      <div className="text-sm font-black text-slate-800">دروس تفاعلية</div>
                      <div className="text-xs text-slate-500">فهم عميق لكل مسألة</div>
                    </div>
                  </div>
                </div>

                <div className="glass animate-science-sway absolute -right-4 -top-8 hidden rounded-3xl p-4 md:block lg:-right-6" style={{ animationDelay: '1.5s' }}>
                  <div className="flex items-center gap-3">
                    <div className="icon-tile h-12 w-12 text-2xl" style={{ ['--tile-a' as any]: '#fbbf24', ['--tile-b' as any]: '#f97316', ['--tile-shadow' as any]: 'rgba(245,158,11,.6)' }}>⭐</div>
                    <div className="text-right">
                      <div className="text-sm font-black text-slate-800">متابعة دقيقة</div>
                      <div className="text-xs text-slate-500">لكل طالب على حدة</div>
                    </div>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Hero;
