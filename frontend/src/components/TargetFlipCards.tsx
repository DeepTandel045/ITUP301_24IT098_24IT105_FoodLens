import React, { useState } from 'react';
import { HeartPulse, Utensils, ShieldAlert, RotateCw } from 'lucide-react';
import type { FlipTargetItem } from '../utils/goalMeta';

interface TargetFlipCardsProps {
  items: FlipTargetItem[];
}

export const TargetFlipCards: React.FC<TargetFlipCardsProps> = ({ items }) => {
  const [flippedCards, setFlippedCards] = useState<Record<string, boolean>>({});

  const toggleFlipCard = (key: string) => {
    setFlippedCards(prev => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
      {items.map(item => {
        const isFlipped = !!flippedCards[item.key];
        const styleByKind =
          item.kind === 'goal'
            ? {
                frontBg: 'bg-white border-[#E2E8F0] hover:border-emerald-400',
                backBg: 'bg-emerald-50 border-emerald-500',
                pill: 'bg-emerald-100/80 text-emerald-800',
                accent: 'text-emerald-600',
                icon: <HeartPulse className="w-5 h-5 text-emerald-600" />,
              }
            : item.kind === 'diet'
            ? {
                frontBg: 'bg-white border-[#E2E8F0] hover:border-amber-400',
                backBg: 'bg-amber-50 border-amber-500',
                pill: 'bg-amber-100 text-amber-800',
                accent: 'text-amber-600',
                icon: <Utensils className="w-5 h-5 text-amber-600" />,
              }
            : {
                frontBg: 'bg-white border-[#E2E8F0] hover:border-rose-400',
                backBg: 'bg-[#FFF1F2] border-[#EF4444]',
                pill: 'bg-rose-100 text-rose-800',
                accent: 'text-[#EF4444]',
                icon: <ShieldAlert className="w-5 h-5 text-[#EF4444]" />,
              };

        return (
          <div
            key={item.key}
            role="button"
            tabIndex={0}
            onClick={() => toggleFlipCard(item.key)}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggleFlipCard(item.key);
              }
            }}
            className="flip-card-perspective h-36 sm:h-40 cursor-pointer select-none focus:outline-none"
            aria-pressed={isFlipped}
          >
            <div className={`flip-card-inner ${isFlipped ? 'flip-card-flipped' : ''}`}>
              {/* FRONT FACE: Clean 1-word label + icon */}
              <div
                className={`flip-card-face rounded-[20px] border-2 p-3.5 flex flex-col items-center justify-between text-center shadow-xs transition-colors ${styleByKind.frontBg}`}
              >
                <div className="w-full flex items-center justify-between">
                  <span className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${styleByKind.pill}`}>
                    {item.badgeText}
                  </span>
                  <RotateCw className="w-3.5 h-3.5 text-[#94A3B8]" />
                </div>

                <div className="flex flex-col items-center gap-1.5">
                  <div className="w-10 h-10 rounded-xl bg-slate-50 border border-[#E2E8F0] flex items-center justify-center">
                    {styleByKind.icon}
                  </div>
                  <h3 className="text-sm sm:text-base font-black text-[#18181B] tracking-tight leading-tight">
                    {item.shortLabel}
                  </h3>
                </div>

                <span className="text-[10px] font-bold text-[#94A3B8]">Tap to flip</span>
              </div>

              {/* BACK FACE: Full Title & Description */}
              <div
                className={`flip-card-face flip-card-back rounded-[20px] border-2 p-3.5 flex flex-col justify-between text-left shadow-sm ${styleByKind.backBg}`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className={`text-[10px] font-black uppercase tracking-wider truncate ${styleByKind.accent}`}>
                      {item.fullTitle}
                    </span>
                    <RotateCw className={`w-3.5 h-3.5 shrink-0 ${styleByKind.accent}`} />
                  </div>
                  <p className="text-[11px] text-[#18181B] font-semibold leading-snug line-clamp-4">
                    {item.desc}
                  </p>
                </div>

                <span className="text-[10px] font-bold text-[#64748B]">Tap to flip back ↺</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
