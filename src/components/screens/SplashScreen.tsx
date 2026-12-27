import React, { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { APP_ASSETS } from '../../constants/assets';
import { BrandMark } from '../ui/BrandMark';
import { Button } from '../ui/Button';

interface SplashScreenProps {
  onContinue: () => void;
  onJumpToApp: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  onContinue,
  onJumpToApp,
}) => {
  const [progress, setProgress] = useState(18);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          window.clearInterval(timer);
          return 100;
        }
        return prev + 16;
      });
    }, 180);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="min-h-screen w-full relative overflow-hidden bg-[#08070B] flex flex-col items-center justify-between px-6 py-10 sm:py-14">
      {!imgFailed && (
        <img
          src={APP_ASSETS.heroCardBg}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none"
        />
      )}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-[#08070B]/70 via-[#0C0814]/80 to-[#08070B] pointer-events-none"
      />

      <div className="relative z-10 w-full max-w-md flex items-center justify-between text-xs text-[#867D9B]">
        <span className="font-mono tabular-nums tracking-[0.14em]">20 Coins = ₹10</span>
        <button
          type="button"
          onClick={onJumpToApp}
          className="min-h-[40px] px-2 text-[#B4ABCA] hover:text-[#F6F4FA] transition-colors cursor-pointer whitespace-nowrap"
        >
          Skip to Home
        </button>
      </div>

      <div className="relative z-10 flex flex-col items-center text-center max-w-sm w-full my-auto py-8 animate-fade-up">
        <div className="relative h-32 w-32 sm:h-40 sm:w-40 rounded-3xl overflow-hidden hairline-gold bg-[#151020] mb-8 shadow-2xl shadow-black/70">
          {!imgFailed ? (
            <img
              src={APP_ASSETS.emblemCoin}
              alt="MINI X metallic gold medallion emblem"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#281A42] to-[#0D0A14]">
              <BrandMark size="lg" showWordmark={false} />
            </div>
          )}
        </div>

        <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-[0.18em] text-[#F6F4FA]">
          MINI <span className="gold-gradient-text">X</span>
        </h1>
        <p className="mt-3 text-xs sm:text-sm font-medium tracking-[0.24em] text-[#B4ABCA]">
          MINI REWARDS. BIG EXPERIENCE.
        </p>

        <div className="mt-10 w-56">
          <div className="h-[2px] w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-200"
              style={{
                width: `${progress}%`,
                background: 'linear-gradient(90deg, #B79CED 0%, #D4AF37 65%, #F0D27D 100%)',
              }}
            />
          </div>
          <p className="mt-3 text-xs text-[#867D9B]">
            {progress < 100 ? 'Preparing your workspace…' : 'Ready to continue'}
          </p>
        </div>
      </div>

      <div className="relative z-10 w-full max-w-sm space-y-3">
        <Button
          variant="primary"
          size="lg"
          fullWidth
          onClick={onContinue}
          rightIcon={<ArrowRight className="h-4 w-4" />}
        >
          Begin Experience
        </Button>
      </div>
    </div>
  );
};
