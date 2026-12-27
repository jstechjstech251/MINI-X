import React from 'react';
import { Gift, Home, ListChecks, User, Wallet } from 'lucide-react';
import type { UserScreenId } from '../../types/models';

export const PRIMARY_TABS: Array<{
  id: UserScreenId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'tasks', label: 'Tasks', icon: ListChecks },
  { id: 'wallet', label: 'Wallet', icon: Wallet },
  { id: 'redeem', label: 'Redeem', icon: Gift },
  { id: 'profile', label: 'Profile', icon: User },
];

interface BottomNavProps {
  activeScreen: UserScreenId;
  onNavigate: (screen: UserScreenId) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeScreen, onNavigate }) => {
  const effectiveActive: UserScreenId =
    activeScreen === 'referrals' || activeScreen === 'notifications'
      ? 'profile'
      : activeScreen;

  return (
    <nav
      aria-label="Primary navigation"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#100922]/98 border-t border-purple-400/20 pb-safe rounded-t-2xl"
    >
      <div className="grid grid-cols-5 h-16 max-w-xl mx-auto px-1">
        {PRIMARY_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = effectiveActive === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className="relative flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors cursor-pointer"
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-1/2 -translate-x-1/2 h-[3px] w-8 rounded-b-full bg-gradient-to-r from-[#7C2AE8] via-[#B44CFF] to-[#F5B727]"
                />
              )}
              <Icon
                className={`h-[21px] w-[21px] transition-colors ${
                  isActive ? 'text-[#C084FC]' : 'text-[#9A90B3]'
                }`}
              />
              <span
                className={`text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  isActive ? 'text-[#E9D5FF]' : 'text-[#9A90B3]'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
