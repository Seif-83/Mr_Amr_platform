import React from 'react';
import { Link } from 'react-router-dom';
import { PrepData } from '../types';

interface Props {
  data: PrepData;
}

const PrepLevelCard: React.FC<Props> = ({ data }) => {
  const img = data.image.startsWith('data:') || data.image.startsWith('http') || data.image.startsWith('/') ? data.image : `/${data.image}`;

  return (
    <div className="glass glass-lift tilt group flex h-full flex-col overflow-hidden rounded-[2rem]">
      <div className="relative aspect-video overflow-hidden">
        <img
          src={img}
          alt={data.title}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-[900ms] ease-out group-hover:scale-110"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/35 via-transparent to-transparent" />
        <div className="glass absolute right-4 top-4 rounded-full px-4 py-1.5 text-xs font-black text-sky-700">{data.title}</div>
      </div>

      <div className="relative z-10 flex flex-grow flex-col p-6">
        <h3 className="mb-2 text-2xl font-black text-slate-800">{data.titleAr}</h3>
        <p className="mb-6 flex-grow text-sm leading-relaxed text-slate-500">{data.description}</p>

        <div className="grid grid-cols-2 gap-3">
          <Link
            to={`/level/${data.id}/courses`}
            className="group/btn flex flex-col items-center justify-center gap-1 rounded-2xl border border-white/80 bg-gradient-to-br from-sky-100/90 to-sky-50/50 p-4 text-sky-700 shadow-[inset_0_1px_1px_#fff] transition-all duration-300 hover:-translate-y-1 hover:from-sky-500 hover:to-sky-400 hover:text-white hover:shadow-lg hover:shadow-sky-500/40"
          >
            <svg className="h-7 w-7 transition-transform duration-300 group-hover/btn:scale-125" fill="currentColor" viewBox="0 0 20 20"><path d="M2 6a2 2 0 012-2h12a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V6zm2 0v8h12V6H4zm3 2l5 2-5 2V8z" /></svg>
            <span className="text-xs font-black">الفيديوهات</span>
          </Link>
          <Link
            to={`/level/${data.id}/notes`}
            className="group/btn flex flex-col items-center justify-center gap-1 rounded-2xl border border-white/80 bg-gradient-to-br from-teal-100/90 to-teal-50/50 p-4 text-teal-700 shadow-[inset_0_1px_1px_#fff] transition-all duration-300 hover:-translate-y-1 hover:from-teal-500 hover:to-teal-400 hover:text-white hover:shadow-lg hover:shadow-teal-500/40"
          >
            <svg className="h-7 w-7 transition-transform duration-300 group-hover/btn:scale-125" fill="currentColor" viewBox="0 0 20 20"><path d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9z" /><path fillRule="evenodd" d="M4 5a2 2 0 012-2 3 3 0 003 3h2a3 3 0 003-3 2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2V5zm3 4a1 1 0 000 2h.01a1 1 0 100-2H7zm3 0a1 1 0 000 2h3a1 1 0 100-2h-3zm-3 4a1 1 0 100 2h.01a1 1 0 100-2H7zm3 0a1 1 0 100 2h3a1 1 0 100-2h-3z" clipRule="evenodd" /></svg>
            <span className="text-xs font-black">مذكرة الشرح</span>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default PrepLevelCard;
