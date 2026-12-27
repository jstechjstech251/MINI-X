import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Coins, Gift, ShieldCheck } from 'lucide-react';
import { APP_ASSETS } from '../../constants/assets';
import { BrandMark } from '../ui/BrandMark';
import { Button } from '../ui/Button';

interface OnboardingScreenProps {
  onComplete: () => void;
  onSkip: () => void;
}

const SLIDES = [
  {
    step: '01',
    title: 'Precision fractional coin rewards',
    description:
      'Every micro-task counts accurately. Earn fractional balances such as 0.12, 0.33, 0.50, and 0.80 coins without rounding loss.',
    highlight: '0.12  ·  0.33  ·  0.50  ·  0.80',
    highlightLabel: 'Supported coin increments',
    icon: Coins,
    image: APP_ASSETS.onboardingRewards,
  },
  {
    step: '02',
    title: 'Accessible ₹10 minimum payout',
    description:
      'Reach just 20.00 coins to unlock redemption across UPI Instant, Redeem Codes, Amazon Gift Cards, and Flipkart Gift Cards.',
    highlight: '20.00 Coins = ₹10.00',
    highlightLabel: 'Transparent fixed conversion rate',
    icon: Gift,
    image: APP_ASSETS.giftcardBanner,
  },
  {
    step: '03',
    title: 'Honest ledger, zero guesswork',
    description:
      'Track every credit, pending verification, and payout request in one clean ledger built for real Firebase Authentication and Firestore.',
    highlight: 'UPI  ·  Code  ·  Amazon  ·  Flipkart',
    highlightLabel: 'Configurable payout channels',
    icon: ShieldCheck,
    image: APP_ASSETS.heroCardBg,
  },
];

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({
  onComplete,
  onSkip,
}) => {
  const [index, setIndex] = useState(0);
  const [imgError, setImgError] = useState<Record<number, boolean>>({});
  const slide = SLIDES[index];
  const Icon = slide.icon;
  const isLast = index === SLIDES.length - 1;

  return (
    <div className="min-h-screen w-full bg-[#08070B] flex flex-col justify-between px-5 sm:px-8 py-6 sm:py-10">
      <div className="w-full max-w-5xl mx-auto flex items-center justify-between gap-4">
        <BrandMark size="sm" />
        <button
          type="button"
          onClick={onSkip}
          className="min-h-[44px] px-3 text-sm font-medium text-[#B4ABCA] hover:text-[#F6F4FA] transition-colors cursor-pointer whitespace-nowrap"
        >
          Skip
        </button>
      </div>

      <div className="w-full max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center my-auto py-6">
        <div className="lg:col-span-6">
          <div className="relative aspect-[4/3] w-full rounded-3xl overflow-hidden hairline-gold bg-[#141020]">
            {!imgError[index] ? (
              <img
                src={slide.image}
                alt={slide.title}
                referrerPolicy="no-referrer"
                onError={() => setImgError((prev) => ({ ...prev, [index]: true }))}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#23163A] to-[#0D0A14]">
                <Icon className="h-14 w-14 text-[#D4AF37]" />
              </div>
            )}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#08070B]/85 via-transparent to-transparent"
            />
            <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-4">
              <div>
                <div className="text-xs text-[#B4ABCA]">{slide.highlightLabel}</div>
                <div className="mt-1 font-mono tabular-nums text-sm sm:text-base font-semibold text-[#F0D27D]">
                  {slide.highlight}
                </div>
              </div>
              <div className="h-10 w-10 rounded-xl bg-[#0B0811]/80 hairline-gold flex items-center justify-center text-[#F0D27D] shrink-0">
                <Icon className="h-5 w-5" />
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 flex flex-col justify-center animate-fade-up" key={slide.step}>
          <div className="text-xs font-mono tabular-nums text-[#B79CED] tracking-[0.14em]">
            {slide.step} / 0{SLIDES.length}
          </div>
          <h1 className="mt-3 text-3xl sm:text-4xl font-semibold text-[#F6F4FA] leading-[1.15]">
            {slide.title}
          </h1>
          <p className="mt-4 text-base text-[#B4ABCA] leading-relaxed max-w-lg">
            {slide.description}
          </p>

          <div className="mt-8 flex items-center gap-2" role="tablist" aria-label="Onboarding steps">
            {SLIDES.map((s, idx) => (
              <button
                key={s.step}
                type="button"
                role="tab"
                aria-selected={idx === index}
                aria-label={`Slide ${idx + 1}: ${s.title}`}
                onClick={() => setIndex(idx)}
                className={`h-2 rounded-full transition-all duration-200 cursor-pointer ${
                  idx === index ? 'w-8 bg-[#D4AF37]' : 'w-2 bg-white/20 hover:bg-white/35'
                }`}
              />
            ))}
          </div>

          <div className="mt-8 flex items-center gap-3">
            {index > 0 && (
              <Button
                variant="secondary"
                size="lg"
                onClick={() => setIndex((prev) => Math.max(0, prev - 1))}
                leftIcon={<ArrowLeft className="h-4 w-4" />}
              >
                Back
              </Button>
            )}
            <Button
              variant="primary"
              size="lg"
              className="flex-1 sm:flex-none sm:min-w-[200px]"
              onClick={() => {
                if (isLast) {
                  onComplete();
                } else {
                  setIndex((prev) => prev + 1);
                }
              }}
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              {isLast ? 'Create Account' : 'Next'}
            </Button>
          </div>
        </div>
      </div>

      <div className="w-full max-w-5xl mx-auto text-xs text-[#867D9B] flex items-center justify-between">
        <span>MINI REWARDS. BIG EXPERIENCE.</span>
        <span>Android-ready responsive experience</span>
      </div>
    </div>
  );
};
