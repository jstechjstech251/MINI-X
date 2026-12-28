import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Crown, Gift, Rocket, Star, Zap } from 'lucide-react';
import { APP_ASSETS } from '../../constants/assets';
import { BrandMark } from '../ui/BrandMark';

interface SplashScreenProps {
  onContinue: () => void;
  onJumpToApp: () => void;
}

const HIGHLIGHTS = [
  { icon: Zap, label: 'Earn Coins', accent: 'text-[#F5B727]' },
  { icon: Gift, label: 'Complete Tasks', accent: 'text-[#C4A8FF]' },
  { icon: Star, label: 'Redeem Rewards', accent: 'text-[#FFE066]' },
  { icon: Rocket, label: 'Grow Together', accent: 'text-[#A78BFA]' },
];

export const SplashScreen: React.FC<SplashScreenProps> = ({
  onContinue,
  onJumpToApp,
}) => {
  const [progress, setProgress] = useState(12);
  const [iconFailed, setIconFailed] = useState(false);
  const [heroFailed, setHeroFailed] = useState(false);
  const advancedRef = useRef(false);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          window.clearInterval(timer);
          return 100;
        }
        return Math.min(100, prev + 8);
      });
    }, 110);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (progress < 100 || advancedRef.current) return;
    const timeout = window.setTimeout(() => {
      if (!advancedRef.current) {
        advancedRef.current = true;
        onContinue();
      }
    }, 450);
    return () => window.clearTimeout(timeout);
  }, [progress, onContinue]);

  const handleGetStarted = () => {
    if (advancedRef.current) return;
    advancedRef.current = true;
    onContinue();
  };

  return (
    <div className="min-h-screen w-full relative overflow-hidden bg-[#070312] flex flex-col justify-between px-5 sm:px-8 py-6 sm:py-9">
      {/* Subtle cosmic radial atmosphere — no heavy CSS blur filters for Android WebView stability */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 45% at 50% 18%, rgba(124, 42, 232, 0.34) 0%, transparent 65%), radial-gradient(ellipse 75% 42% at 50% 62%, rgba(157, 44, 245, 0.24) 0%, transparent 70%), radial-gradient(ellipse 60% 25% at 50% 95%, rgba(245, 183, 39, 0.14) 0%, transparent 72%)',
        }}
      />

      {/* Decorative curved gold orbital border accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-24 h-64 rounded-b-[100%] border-b border-[#F5B727]/20"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -bottom-24 h-48 rounded-t-[100%] border-t border-[#F5B727]/25"
      />

      {/* Top minimal row */}
      <div className="relative z-10 w-full max-w-4xl mx-auto flex items-center justify-between gap-4">
        <span className="font-mono tabular-nums text-[11px] tracking-[0.14em] text-[#B4ABCA]">
          20 Coins = ₹10
        </span>
        <button
          type="button"
          onClick={() => {
            advancedRef.current = true;
            onJumpToApp();
          }}
          className="min-h-[40px] px-3 text-xs font-medium text-[#C3B8DE] hover:text-[#FFE066] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          Skip
        </button>
      </div>

      {/* Main focal showcase */}
      <div className="relative z-10 w-full max-w-md lg:max-w-lg mx-auto flex flex-col items-center text-center my-auto py-3">
        {/* Official MINI X Gold-Rimmed Emblem */}
        <div className="h-24 w-24 sm:h-28 sm:w-28 rounded-[26px] p-[2px] bg-gradient-to-br from-[#FFE680] via-[#F5B727] to-[#7C2AE8] shadow-[0_14px_38px_-10px_rgba(245,183,39,0.55)]">
          <div className="h-full w-full rounded-[24px] overflow-hidden bg-[#0E0720] flex items-center justify-center">
            {!iconFailed ? (
              <img
                src={APP_ASSETS.appIcon}
                alt="MINI X Crown Emblem"
                referrerPolicy="no-referrer"
                onError={() => setIconFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <BrandMark size="lg" showWordmark={false} />
            )}
          </div>
        </div>

        {/* Metallic Wordmark & Tagline */}
        <h1 className="mt-5 font-display text-5xl sm:text-6xl font-bold tracking-[0.06em] leading-none italic select-none">
          <span className="bg-gradient-to-b from-white via-[#EDE8F8] to-[#9E93B8] bg-clip-text text-transparent">
            MINI{' '}
          </span>
          <span className="gold-gradient-text">X</span>
        </h1>
        <p className="mt-2.5 text-[11px] sm:text-xs font-semibold tracking-[0.26em] text-[#E6E0F5]">
          MINI REWARDS. <span className="text-[#FFE066]">BIG EXPERIENCE.</span>
        </p>

        {/* Centerpiece purple velvet gift & floating gold coins */}
        <div className="relative mt-4 sm:mt-5 w-64 h-64 sm:w-72 sm:h-72 flex items-center justify-center">
          {!heroFailed ? (
            <img
              src={APP_ASSETS.splashGift}
              alt="MINI X purple velvet gift box surrounded by gold star coins"
              referrerPolicy="no-referrer"
              onError={() => setHeroFailed(true)}
              className="w-full h-full object-contain rounded-full"
              style={{
                maskImage: 'radial-gradient(circle at center, black 58%, transparent 96%)',
                WebkitMaskImage: 'radial-gradient(circle at center, black 58%, transparent 96%)',
              }}
            />
          ) : (
            <div className="w-44 h-44 rounded-3xl purple-card-surface hairline-gold flex items-center justify-center">
              <Gift className="h-20 w-20 text-[#F5B727]" />
            </div>
          )}
        </div>

        {/* Loading Bar */}
        <div className="mt-2 w-full max-w-[300px] sm:max-w-[320px]">
          <p className="text-sm font-semibold text-[#F8F6FC]">
            {progress < 100 ? 'Loading Your Rewards...' : 'Rewards Ready'}
          </p>
          <div className="mt-2.5 h-8 w-full rounded-full p-[3px] bg-[#160B2E] border border-[#F5B727]/65 flex items-center relative overflow-hidden">
            <div
              className="h-full rounded-full transition-[width] duration-150 ease-out"
              style={{
                width: `${Math.max(progress, 12)}%`,
                background: 'linear-gradient(90deg, #6D28D9 0%, #A855F7 62%, #E879F9 100%)',
              }}
            />
            <span className="absolute right-3.5 font-mono tabular-nums text-xs font-semibold text-[#F8F6FC]">
              {progress}%
            </span>
          </div>
        </div>

        {/* Instant Continue Action */}
        <button
          type="button"
          onClick={handleGetStarted}
          className="mt-5 min-h-[44px] px-7 rounded-full inline-flex items-center justify-center gap-2 text-sm font-semibold text-[#110820] gold-gradient-bg shadow-[0_10px_28px_-10px_rgba(245,183,39,0.7)] active:scale-[0.98] transition-transform cursor-pointer whitespace-nowrap"
        >
          <span>Continue</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {/* Bottom 4-pillar feature strip + Crown Signature */}
      <div className="relative z-10 w-full max-w-lg mx-auto space-y-5 pt-2">
        <div className="grid grid-cols-4 gap-1 items-center text-center">
          {HIGHLIGHTS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className={`flex flex-col items-center gap-1.5 px-1 ${
                  idx > 0 ? 'border-l border-[#F5B727]/30' : ''
                }`}
              >
                <Icon className={`h-5 w-5 ${item.accent}`} />
                <span className="text-[10px] sm:text-[11px] font-medium text-[#E5DFEE] leading-tight">
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-center gap-3">
            <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#F5B727]/55" />
            <Crown className="h-4 w-4 text-[#F5B727] shrink-0" />
            <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#F5B727]/55" />
          </div>
          <p className="text-center text-[10px] sm:text-[11px] font-semibold tracking-[0.28em] text-[#C3B8DE]">
            POWERED BY <span className="text-[#FFE066]">MINI X</span>
          </p>
        </div>
      </div>
    </div>
  );
};
