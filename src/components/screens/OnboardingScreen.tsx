import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronsRight,
  Coins,
  Crown,
  Gift,
  ShieldCheck,
} from 'lucide-react';
import { APP_ASSETS } from '../../constants/assets';
import { BrandMark } from '../ui/BrandMark';

interface OnboardingScreenProps {
  onComplete: () => void;
  onSkip: () => void;
}

const SLIDES = [
  {
    step: '01',
    kicker: 'Daily Rewards',
    title: 'Earn Every Fractional Coin',
    description:
      'Every small action adds up. Claim your Daily Bonus streak and collect precise 0.12, 0.33, and 0.50+ coins directly in your live wallet.',
    statPrimary: '0.12  ·  0.33  ·  0.50',
    statCaption: 'No rounding loss on rewards',
    image: APP_ASSETS.onboardCoins,
    icon: Coins,
    features: ['Daily Streak Bonus', 'Live Coin Ledger'],
  },
  {
    step: '02',
    kicker: 'Smart Tasks',
    title: 'Complete Tasks With Ease',
    description:
      'Run WB, TG, and Top App Tasks with step-by-step Help guides, live code updates, and verified promo drops right inside one hub.',
    statPrimary: 'WB  ·  TG  ·  App Tasks',
    statCaption: 'Built-in guides before you start',
    image: APP_ASSETS.onboardTasks,
    icon: Gift,
    features: ['Step-by-Step Help', 'Instant Promo Codes'],
  },
  {
    step: '03',
    kicker: 'Trusted Payouts',
    title: 'Redeem From Just ₹10',
    description:
      'Reach 20.00 coins and withdraw smoothly via UPI Instant, Redeem Codes, Amazon, or Flipkart with full tracking at every step.',
    statPrimary: '20.00 Coins = ₹10.00',
    statCaption: 'Transparent fixed payout rate',
    image: APP_ASSETS.onboardPayouts,
    icon: ShieldCheck,
    features: ['UPI & Gift Cards', 'Tracked Approvals'],
  },
];

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({
  onComplete,
  onSkip,
}) => {
  const [index, setIndex] = useState(0);
  const [imgError, setImgError] = useState<Record<number, boolean>>({});
  const touchStartX = useRef<number | null>(null);

  const slide = SLIDES[index];
  const Icon = slide.icon;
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
    if (delta < -48 && !isLast) {
      setIndex((prev) => Math.min(SLIDES.length - 1, prev + 1));
    } else if (delta > 48 && index > 0) {
      setIndex((prev) => Math.max(0, prev - 1));
    }
  };

  return (
    <div
      className="min-h-screen w-full relative overflow-hidden bg-[#070312] flex flex-col justify-between px-5 sm:px-8 py-5 sm:py-9 select-none"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Clean cosmic purple-gold glow backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 48% at 50% 10%, rgba(124, 42, 232, 0.28) 0%, transparent 66%), radial-gradient(ellipse 65% 32% at 50% 92%, rgba(245, 183, 39, 0.12) 0%, transparent 72%)',
        }}
      />

      {/* Top Navigation Row */}
      <header className="relative z-10 w-full max-w-5xl mx-auto flex items-center justify-between gap-4">
        <BrandMark size="sm" />
        <button
          type="button"
          onClick={onSkip}
          className="min-h-[44px] px-4 rounded-full text-xs sm:text-sm font-medium text-[#C3B8DE] hover:text-[#FFE066] hover:bg-white/[0.04] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          Skip
        </button>
      </header>

      {/* Main Slide Stage */}
      <main className="relative z-10 w-full max-w-5xl mx-auto my-auto py-4 sm:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-12 items-center">
          {/* Visual Illustration Frame */}
          <div className="lg:col-span-6">
            <div
              key={`art-${slide.step}`}
              className="relative aspect-[4/3] w-full rounded-[28px] p-[1.5px] bg-gradient-to-br from-[#F5B727]/65 via-[#9D2CF5]/45 to-[#3A1D72]/70 shadow-[0_22px_52px_-20px_rgba(124,42,232,0.58)] animate-fade-up"
            >
              <div className="relative h-full w-full rounded-[26.5px] overflow-hidden bg-[#0D061D]">
                {!imgError[index] ? (
                  <img
                    src={slide.image}
                    alt={slide.title}
                    referrerPolicy="no-referrer"
                    onError={() => setImgError((prev) => ({ ...prev, [index]: true }))}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="h-full w-full flex items-center justify-center bg-gradient-to-br from-[#28164F] to-[#0B0518]">
                    <Icon className="h-16 w-16 text-[#F5B727]" />
                  </div>
                )}

                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070312]/90 via-[#070312]/15 to-transparent"
                />

                <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-mono tabular-nums text-sm sm:text-base font-semibold text-[#FFE066] truncate">
                      {slide.statPrimary}
                    </div>
                    <div className="text-xs text-[#D5CDE8] mt-0.5 truncate">
                      {slide.statCaption}
                    </div>
                  </div>
                  <div className="h-10 w-10 rounded-xl bg-[#120926]/90 hairline-gold flex items-center justify-center text-[#F5B727] shrink-0">
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Copy + Controls */}
          <div
            key={`copy-${slide.step}`}
            className="lg:col-span-6 flex flex-col justify-center animate-fade-up text-center lg:text-left"
          >
            <div className="flex items-center justify-center lg:justify-start gap-2.5 text-xs font-medium text-[#C4A8FF]">
              <Crown className="h-3.5 w-3.5 text-[#F5B727]" />
              <span>{slide.kicker}</span>
              <span aria-hidden="true" className="text-[#8E82AA]">
                ·
              </span>
              <span className="font-mono tabular-nums text-[#F5B727]">
                {slide.step} / 0{SLIDES.length}
              </span>
            </div>

            <h1 className="mt-3 font-display text-3xl sm:text-4xl lg:text-[42px] font-bold text-[#F8F6FC] leading-[1.12]">
              {slide.title}
            </h1>

            <p className="mt-3.5 text-sm sm:text-base text-[#C3B8DE] leading-relaxed max-w-lg mx-auto lg:mx-0">
              {slide.description}
            </p>

            {/* Unboxed typographic highlights */}
            <div className="mt-5 flex flex-wrap items-center justify-center lg:justify-start gap-x-4 gap-y-1 text-xs font-medium text-[#FFE066]">
              <span>{slide.features[0]}</span>
              <span aria-hidden="true" className="text-[#8E82AA]">
                ·
              </span>
              <span>{slide.features[1]}</span>
            </div>

            {/* Step progress indicator */}
            <div
              className="mt-7 flex items-center justify-center lg:justify-start gap-2"
              role="tablist"
              aria-label="Welcome slides"
            >
              {SLIDES.map((s, idx) => (
                <button
                  key={s.step}
                  type="button"
                  role="tab"
                  aria-selected={idx === index}
                  aria-label={`Slide ${idx + 1}: ${s.title}`}
                  onClick={() => setIndex(idx)}
                  className="py-2 cursor-pointer flex items-center"
                >
                  <span
                    className={`block h-2 rounded-full transition-all duration-200 ${
                      idx === index
                        ? 'w-10 gold-gradient-bg'
                        : 'w-2.5 bg-white/20 hover:bg-white/40'
                    }`}
                  />
                </button>
              ))}
            </div>

            {/* Thumb-friendly CTA controls */}
            <div className="mt-6 flex items-center gap-3">
              {index > 0 && (
                <button
                  type="button"
                  onClick={goBack}
                  aria-label="Previous slide"
                  className="min-h-[50px] px-4 rounded-2xl bg-[#1A1033] border border-[#A78BFA]/30 text-[#F8F6FC] hover:bg-[#241546] inline-flex items-center justify-center gap-1.5 text-sm font-medium active:scale-[0.98] transition-transform cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span className="hidden sm:inline">Back</span>
                </button>
              )}

              <button
                type="button"
                onClick={goNext}
                className="min-h-[50px] flex-1 sm:flex-none sm:min-w-[230px] px-6 rounded-2xl gold-gradient-bg text-[#110820] font-semibold text-sm sm:text-base inline-flex items-center justify-center gap-2 shadow-[0_12px_30px_-10px_rgba(245,183,39,0.72)] active:scale-[0.98] transition-transform cursor-pointer whitespace-nowrap"
              >
                <span>{isLast ? 'Get Started' : 'Next'}</span>
                <ChevronsRight className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Quiet footer */}
      <footer className="relative z-10 w-full max-w-5xl mx-auto pt-2">
        <div className="flex items-center justify-between gap-4 text-[11px] text-[#8E82AA]">
          <span className="tracking-[0.16em]">MINI REWARDS. BIG EXPERIENCE.</span>
          <span className="hidden sm:inline">Swipe or tap Next to continue</span>
        </div>
      </footer>
    </div>
  );
};
