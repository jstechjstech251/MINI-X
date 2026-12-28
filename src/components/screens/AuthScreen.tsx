import React, { useState } from 'react';
import { GoogleAuthProvider, signInWithCredential, signInWithPopup } from 'firebase/auth';
import { AlertCircle, ShieldCheck } from 'lucide-react';
import { APP_ASSETS } from '../../constants/assets';
import { auth, googleProvider } from '../../firebase/config';
import { BrandMark } from '../ui/BrandMark';
import { Button } from '../ui/Button';

interface AuthScreenProps {
  onSignedIn: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onSignedIn }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const handleGoogleSignIn = async () => {
    setError(null);
    setIsLoading(true);
    try {
      type NativeAuthResult = { credential?: { idToken?: string | null } };
      type NativeAuthOptions = {
        skipNativeAuth?: boolean;
        useCredentialManager?: boolean;
      };
      type NativeAuthPlugin = {
        signInWithGoogle: (options?: NativeAuthOptions) => Promise<NativeAuthResult>;
      };

      const cap = (window as unknown as {
        Capacitor?: {
          isNativePlatform?: () => boolean;
          isPluginAvailable?: (name: string) => boolean;
          Plugins?: Record<string, NativeAuthPlugin | undefined>;
          registerPlugin?: <T>(name: string) => T;
          nativePromise?: <T>(
            pluginName: string,
            methodName: string,
            options?: unknown,
          ) => Promise<T>;
        };
      }).Capacitor;

      if (cap?.isNativePlatform?.()) {
        // useCredentialManager: false avoids "No credentials available" on many Android ROMs
        const options: NativeAuthOptions = {
          skipNativeAuth: true,
          useCredentialManager: false,
        };
        let result: NativeAuthResult;

        if (typeof cap.Plugins?.FirebaseAuthentication?.signInWithGoogle === 'function') {
          result = await cap.Plugins.FirebaseAuthentication.signInWithGoogle(options);
        } else if (typeof cap.nativePromise === 'function') {
          result = await cap.nativePromise<NativeAuthResult>(
            'FirebaseAuthentication',
            'signInWithGoogle',
            options,
          );
        } else if (typeof cap.registerPlugin === 'function') {
          const plugin = cap.registerPlugin<NativeAuthPlugin>('FirebaseAuthentication');
          result = await plugin.signInWithGoogle(options);
        } else {
          throw new Error(
            'APK native Google Sign-In bridge ready nahi hai. Latest GitHub Actions build se APK update karein.',
          );
        }

        const idToken = result?.credential?.idToken;
        if (!idToken) {
          throw new Error(
            'Google Sign-In token nahi mila. Firebase Console me SHA-1 aur Web Client ID (google-services.json) check karein.',
          );
        }
        const credential = GoogleAuthProvider.credential(idToken);
        await signInWithCredential(auth, credential);
        onSignedIn();
        return;
      }

      await signInWithPopup(auth, googleProvider);
      onSignedIn();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to complete Google Sign-In.';
      const lower = message.toLowerCase();
      if (message.includes('popup-closed-by-user') || lower.includes('cancel')) {
        setError('Sign-in was cancelled before completing. Please try again.');
      } else if (message.includes('popup-blocked')) {
        setError('Popup was blocked by your browser. Please allow popups for this site.');
      } else if (message.includes('unauthorized-domain')) {
        setError('This domain is not yet authorized in Firebase Authentication.');
      } else if (message.includes('10:') || lower.includes('developer_error')) {
        setError(
          `SHA-1 mismatch (Code 10): Latest GitHub Actions build wala SHA-1 Firebase Console (com.minix.rewards) me add karein. [${message}]`,
        );
      } else if (
        lower.includes('credential_not_available') ||
        lower.includes('no credentials')
      ) {
        setError(
          `Google account picker open nahi hua. Device me Google account sign-in check karein aur latest APK install karein. [${message}]`,
        );
      } else if (message.includes('12500:')) {
        setError(
          `Firebase Support Email missing (Code 12500): Firebase Console → Project Settings me Support Email select karein. [${message}]`,
        );
      } else {
        setError(message);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#08070B] grid grid-cols-1 lg:grid-cols-12">
      <div className="hidden lg:flex lg:col-span-5 relative flex-col justify-between p-12 border-r border-white/[0.06] overflow-hidden">
        {!imgFailed && (
          <img
            src={APP_ASSETS.heroCardBg}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-50"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#0C0814]/60 via-[#0C0814]/75 to-[#08070B]"
        />
        <div className="relative z-10">
          <BrandMark size="md" showTagline />
        </div>
        <div className="relative z-10 space-y-5">
          <h2 className="text-3xl font-semibold text-[#F6F4FA] leading-tight max-w-sm">
            Real-time tasks, live approvals, and verified payouts.
          </h2>
          <p className="text-sm text-[#B4ABCA] leading-relaxed max-w-sm">
            Sign in securely with Google to sync your fractional coin wallet, live WB & TG task instructions, Daily Bonus streak, and redemption history across devices.
          </p>
          <div className="pt-4 border-t border-white/10 grid grid-cols-2 gap-6 max-w-xs">
            <div>
              <div className="font-mono tabular-nums text-lg font-semibold text-[#F0D27D]">20.00</div>
              <div className="text-xs text-[#867D9B] mt-0.5">Minimum coins</div>
            </div>
            <div>
              <div className="font-mono tabular-nums text-lg font-semibold text-[#F6F4FA]">₹10.00</div>
              <div className="text-xs text-[#867D9B] mt-0.5">Minimum redeem</div>
            </div>
          </div>
        </div>
        <div className="relative z-10 flex items-center gap-2 text-xs text-[#867D9B]">
          <ShieldCheck className="h-4 w-4 text-[#B79CED]" />
          <span>Secured by Firebase Authentication</span>
        </div>
      </div>

      <div className="lg:col-span-7 flex flex-col justify-center items-center px-5 sm:px-8 py-12">
        <div className="w-full max-w-md space-y-8">
          <div className="lg:hidden">
            <BrandMark size="md" showTagline />
          </div>

          <div>
            <h1 className="text-3xl font-semibold text-[#F6F4FA]">Sign in to MINI X</h1>
            <p className="mt-2 text-sm text-[#B4ABCA] leading-relaxed">
              Continue with your Google account to access Daily Bonus, WB Task, TG Task, App Tasks, and Promo Codes.
            </p>
          </div>

          <div className="rounded-3xl luxury-surface p-6 space-y-5">
            <Button
              type="button"
              variant="primary"
              size="lg"
              fullWidth
              isLoading={isLoading}
              onClick={handleGoogleSignIn}
              leftIcon={
                <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
                  <path
                    fill="#110C1A"
                    d="M21.8 12.23c0-.71-.06-1.4-.18-2.05H12v3.88h5.5a4.7 4.7 0 0 1-2.04 3.08v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.47Z"
                  />
                  <path
                    fill="#110C1A"
                    d="M12 22c2.76 0 5.07-.91 6.76-2.47l-3.3-2.56c-.92.62-2.08.98-3.46.98-2.66 0-4.91-1.8-5.72-4.21H2.87v2.64A10 10 0 0 0 12 22Z"
                  />
                  <path
                    fill="#110C1A"
                    d="M6.28 13.74A6 6 0 0 1 5.97 12c0-.6.11-1.2.31-1.74V7.62H2.87A10 10 0 0 0 2 12c0 1.61.39 3.14 1.07 4.38l3.21-2.64Z"
                  />
                  <path
                    fill="#110C1A"
                    d="M12 6.05c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.07 2.99 14.76 2 12 2a10 10 0 0 0-9.13 5.62l3.41 2.64c.8-2.42 3.06-4.21 5.72-4.21Z"
                  />
                </svg>
              }
            >
              Continue with Google
            </Button>

            {error && (
              <div
                className="flex items-start gap-2.5 px-3.5 py-3 rounded-xl bg-[#2B1218] border border-[#F87171]/30 text-xs text-[#FCA5A5]"
                role="alert"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="pt-4 border-t border-white/[0.06] grid grid-cols-3 gap-3 text-center">
              <div>
                <div className="font-mono tabular-nums text-sm font-semibold text-[#F0D27D]">0.00</div>
                <div className="text-[11px] text-[#867D9B] mt-0.5">Honest start</div>
              </div>
              <div>
                <div className="font-mono tabular-nums text-sm font-semibold text-[#F6F4FA]">0.20</div>
                <div className="text-[11px] text-[#867D9B] mt-0.5">WB / TG</div>
              </div>
              <div>
                <div className="font-mono tabular-nums text-sm font-semibold text-[#B79CED]">Live</div>
                <div className="text-[11px] text-[#867D9B] mt-0.5">Firestore sync</div>
              </div>
            </div>
          </div>

          <p className="text-xs text-center text-[#867D9B] leading-relaxed">
            By continuing, you agree to MINI X fair-use rules. Duplicate submissions and unauthorized coin claims are blocked automatically.
          </p>
        </div>
      </div>
    </div>
  );
};
