import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ClipboardCheck,
  Crown,
  Gift,
  Layers,
} from 'lucide-react';
import { APP_ASSETS } from '../../constants/assets';
import { BrandMark } from '../ui/BrandMark';

interface OnboardingScreenProps {
  onComplete: () => void;
  onSkip: () => void;
}

type SlideConfig =
  | {
      id: string;
      kind: 'brand';
      headline: string;
      subline: string;
      tagline: string;
    }
  | {
      id: string;
      kind: 'art';
      titleTop: string;
      titleGold: string;
      subtitle: string;
      image: string;
      imageAlt: string;
      fallbackIcon: React.ComponentType<{ className?: string }>;
      meta?: string;
    };

const SLIDES: SlideConfig[] = [
  {
    id: 'welcome',
    kind: 'brand',
    headline: 'Mini Rewards. Big Experience.',
    subline: 'Your Earning Journey Starts Here!',
    tagline: '20.00 Coins = ₹10.00',
  },
  {
    id: 'earn',
    kind: 'art',
    titleTop: 'Earn Coins',
    titleGold: 'Complete Tasks',
    subtitle: 'Do Simple Tasks & Earn Coins Easily',
    image: APP_ASSETS.obClipboard,
    imageAlt: 'Checklist clipboard and glowing gold star coin',
    fallbackIcon: ClipboardCheck,
  },
  {
    id: 'multiple',
    kind: 'art',
    titleTop: 'Multiple Tasks',
    titleGold: 'More Opportunities',
    subtitle: 'Explore TG Task, WB Task & More!',
    image: APP_ASSETS.obMultiTasks,
    imageAlt: 'Floating Telegram, Web, Game, and Play task tiles',
    fallbackIcon: Layers,
  },
  {
    id: 'redeem',
    kind: 'art',
    titleTop: 'Redeem Rewards',
    titleGold: 'Instantly',
    subtitle: 'Get Your Rewards via UPI, Gift Cards & More',
    image: APP_ASSETS.obRedeemGift,
    imageAlt: 'Purple velvet gift box surrounded by gold star coins',
    fallbackIcon: Gift,
    meta: 'UPI  ·  Gift Cards  ·  Redeem Codes',
  },
];

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({
  onComplete,
  onSkip,
}) => {
  const [index, setIndex] = useState(0);
  const [imgError, setImgError] = useState<Record<string, boolean>>({});
  const touchStartX = useRef<number | null>(null);

  const slide = SLIDES[index];
  const isLast = index === SLIDES.length - 1;

  const goNext = () => {
    if (isLast) {
      onComplete();
    } else {
      setIndex((prev) => Math.min(SLIDES.length - 1, prev + 1));
    }
  };

  const goBack = () => {
    setIndex((prev) => Math.max(0, prev - 1));
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (delta < -46 && !isLast) {
      setIndex((prev) => Math.min(SLIDES.length - 1, prev + 1));
    } else if (delta > 46 && index > 0) {
      setIndex((prev) => Math.max(0, prev - 1));
    }
  };

  return (
    <div
      className="min-h-screen w-full relative overflow-hidden bg-[#070312] text-[#F8F6FC] flex flex-col justify-between px-5 sm:px-8 py-5 sm:py-8 select-none"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Cosmic purple-gold radial glow backdrop (no heavy CSS blur filters for Android WebView safety) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 88% 48% at 50% 24%, rgba(124, 42, 232, 0.34) 0%, transparent 66%), radial-gradient(ellipse 72% 38% at 50% 62%, rgba(157, 44, 245, 0.2) 0%, transparent 72%), radial-gradient(ellipse 68% 28% at 50% 96%, rgba(245, 183, 39, 0.14) 0%, transparent 70%)',
        }}
      />

      {/* Subtle gold orbital arcs framing top & bottom */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-28 h-56 rounded-b-[100%] border-b border-[#F5B727]/20"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -bottom-28 h-52 rounded-t-[100%] border-t border-[#F5B727]/22"
      />

      {/* Top Navigation Row */}
      <header className="relative z-10 w-full max-w-md mx-auto flex items-center justify-between gap-4">
        <span className="font-mono tabular-nums text-[11px] font-medium tracking-[0.16em] text-[#A99BC8]">
          {index + 1} / {SLIDES.length}
        </span>

        <button
          type="button"
          onClick={onSkip}
          className="min-h-[42px] px-3.5 rounded-full text-xs sm:text-sm font-medium text-[#C3B8DE] hover:text-[#FFE066] active:scale-[0.97] transition-all cursor-pointer whitespace-nowrap shrink-0"
        >
          Skip
        </button>
      </header>

      {/* Main Slide Canvas */}
      <main className="relative z-10 w-full max-w-md mx-auto my-auto flex flex-col items-center text-center py-4 sm:py-6">
        {slide.kind === 'brand' ? (
          <div key={slide.id} className="w-full flex flex-col items-center animate-fade-up">
            {/* Official MINI X gold-rimmed crown icon */}
            <div className="relative mt-2 mb-6">
              <div className="h-32 w-32 sm:h-36 sm:w-36 rounded-[32px] p-[2.5px] bg-gradient-to-br from-[#FFE680] via-[#F5B727] to-[#7C2AE8] shadow-[0_18px_46px_-10px_rgba(245,183,39,0.52)]">
                <div className="h-full w-full rounded-[29.5px] overflow-hidden bg-[#0E0720] flex items-center justify-center">
                  {!imgError.appIcon ? (
                    <img
                      src={APP_ASSETS.appIcon}
                      alt="MINI X Crown Emblem"
                      referrerPolicy="no-referrer"
                      onError={() => setImgError((prev) => ({ ...prev, appIcon: true }))}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <BrandMark size="lg" showWordmark={false} />
                  )}
                </div>
              </div>
            </div>

            {/* Bold Metallic Italic MINI X Wordmark */}
            <h1 className="font-display text-[54px] sm:text-[62px] font-bold italic tracking-[0.04em] leading-none">
              <span className="bg-gradient-to-b from-white via-[#EDE8F8] to-[#A69AC0] bg-clip-text text-transparent">
                MINI{' '}
              </span>
              <span className="gold-gradient-text">X</span>
            </h1>

            <p className="mt-3 text-sm sm:text-base font-medium tracking-[0.04em] text-[#E6E0F5]">
              {slide.headline}
            </p>

            {/* Primary Journey Headline + Curved Gold Underline */}
            <div className="mt-10 sm:mt-12 flex flex-col items-center">
              <p className="font-display text-2xl sm:text-[28px] font-bold text-[#F8F6FC] leading-snug max-w-[300px]">
                {slide.subline}
              </p>
              <svg
                aria-hidden="true"
                viewBox="0 0 220 18"
                className="w-48 sm:w-52 h-4 mt-1.5"
                fill="none"
              >
                <path
                  d="M8 13C66 2 154 2 212 13"
                  stroke="url(#minixObGoldArc)"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                <defs>
                  <linearGradient id="minixObGoldArc" x1="8" y1="13" x2="212" y2="13" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#F5B727" stopOpacity="0.25" />
                    <stop offset="0.5" stopColor="#FFE680" />
                    <stop offset="1" stopColor="#D49412" stopOpacity="0.3" />
                  </linearGradient>
                </defs>
              </svg>
            </div>

            <div className="mt-6 flex items-center justify-center gap-2.5 text-xs text-[#C4A8FF]">
              <Crown className="h-3.5 w-3.5 text-[#F5B727]" />
              <span className="font-mono tabular-nums text-[#FFE066]">{slide.tagline}</span>
            </div>
          </div>
        ) : (
          <div key={slide.id} className="w-full flex flex-col items-center animate-fade-up">
            {/* Two-line crisp white + gold headline */}
            <h1 className="font-display text-[32px] sm:text-[38px] font-bold leading-[1.14] tracking-[-0.01em]">
              <span className="block text-[#F8F6FC]">{slide.titleTop}</span>
              <span className="block gold-gradient-text mt-0.5">{slide.titleGold}</span>
            </h1>

            <p className="mt-3 text-sm sm:text-[15px] text-[#CFC5E6] leading-relaxed max-w-[300px]">
              {slide.subtitle}
            </p>

            {/* Seamlessly masked 3D illustration floating on cosmic backdrop */}
            <div className="relative mt-6 sm:mt-7 w-[270px] h-[270px] sm:w-[300px] sm:h-[300px] flex items-center justify-center">
              {!imgError[slide.id] ? (
                <img
                  src={slide.image}
                  alt={slide.imageAlt}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError((prev) => ({ ...prev, [slide.id]: true }))}
                  className="w-full h-full object-contain rounded-[36px]"
                  style={{
                    maskImage: 'radial-gradient(circle at center, black 62%, transparent 98%)',
                    WebkitMaskImage: 'radial-gradient(circle at center, black 62%, transparent 98%)',
                  }}
                />
              ) : (
                <div className="h-44 w-44 rounded-3xl purple-card-surface hairline-gold flex items-center justify-center">
                  <slide.fallbackIcon className="h-20 w-20 text-[#F5B727]" />
                </div>
              )}
            </div>

            {slide.meta && (
              <p className="mt-3 text-xs font-medium tracking-[0.08em] text-[#FFE066]">
                {slide.meta}
              </p>
            )}
          </div>
        )}
      </main>

      {/* Bottom Thumb-Zone Controls */}
      <footer className="relative z-10 w-full max-w-md mx-auto pt-3 pb-2 space-y-5">
        <div className="flex items-center justify-center gap-3">
          {index > 0 && (
            <button
              type="button"
              onClick={goBack}
              aria-label="Previous slide"
              className="h-[52px] w-[52px] rounded-full bg-[#190F33] border border-purple-300/30 text-[#F8F6FC] hover:bg-[#241648] inline-flex items-center justify-center active:scale-[0.96] transition-transform cursor-pointer shrink-0"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}

          <button
            type="button"
            onClick={goNext}
            className={`h-[52px] rounded-full gold-gradient-bg text-[#110820] font-semibold text-base inline-flex items-center justify-center gap-2 shadow-[0_14px_32px_-10px_rgba(245,183,39,0.75)] active:scale-[0.98] transition-transform cursor-pointer whitespace-nowrap ${
              index > 0 ? 'flex-1 max-w-[230px] px-7' : 'w-full max-w-[240px] px-8'
            }`}
          >
            <span>{isLast ? 'Get Started' : 'Next'}</span>
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>

        {/* 4-dot progress indicator */}
        <div
          className="flex items-center justify-center gap-2"
          role="tablist"
          aria-label="Onboarding progress"
        >
          {SLIDES.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={idx === index}
              aria-label={`Slide ${idx + 1}`}
              onClick={() => setIndex(idx)}
              className="py-1.5 cursor-pointer flex items-center"
            >
              <span
                className={`block h-2 rounded-full transition-all duration-200 ${
                  idx === index
                    ? 'w-8 gold-gradient-bg'
                    : 'w-2 bg-white/25 hover:bg-white/45'
                }`}
              />
            </button>
          ))}
        </div>
      </footer>
    </div>
  );
};
