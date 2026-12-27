import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Clock, History, Wallet } from 'lucide-react';
import {
  coinsToInr,
  formatCoins,
  formatInr,
  formatRelativeDate,
  formatTimeShort,
} from '../../services/currency';
import type {
  AsyncPreviewState,
  LedgerEntryType,
  MiniXState,
  UserScreenId,
} from '../../types/models';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { EmptyState, ErrorState, LoadingListSkeleton } from '../ui/StateViews';

interface WalletScreenProps {
  state: MiniXState;
  onNavigate: (screen: UserScreenId) => void;
}

const FILTER_TABS: Array<{ id: 'all' | LedgerEntryType; label: string }> = [
  { id: 'all', label: 'All Activity' },
  { id: 'earned', label: 'Earned' },
  { id: 'pending', label: 'Pending' },
  { id: 'redeemed', label: 'Redeemed' },
];

export const WalletScreen: React.FC<WalletScreenProps> = ({ state, onNavigate }) => {
  const { wallet, config, ledger } = state;
  const [filter, setFilter] = useState<'all' | LedgerEntryType>('all');
  const [previewState, setPreviewState] = useState<AsyncPreviewState>('ready');

  const filteredLedger = useMemo(() => {
    if (filter === 'all') return ledger;
    if (filter === 'earned') {
      return ledger.filter((e) => e.type === 'earned' || e.type === 'bonus');
    }
    return ledger.filter((e) => e.type === filter);
  }, [ledger, filter]);

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#F6F4FA]">Wallet</h1>
          <p className="mt-1 text-sm text-[#B4ABCA]">
            Exact fractional coin ledger · {config.coinsPerInr} coins = ₹1.00
          </p>
        </div>

        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#110E19] hairline-border self-start sm:self-auto"
          aria-label="Preview wallet state"
        >
          {(['ready', 'loading', 'error'] as AsyncPreviewState[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setPreviewState(mode)}
              className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-medium capitalize transition-colors cursor-pointer whitespace-nowrap ${
                previewState === mode
                  ? 'bg-[#23163A] text-[#F0D27D]'
                  : 'text-[#867D9B] hover:text-[#F6F4FA]'
              }`}
            >
              {mode === 'ready' ? 'Live' : mode}
            </button>
          ))}
        </div>
      </div>

      {/* Balance Summary */}
      <Card variant="hero" className="p-5 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div>
            <div className="text-xs font-medium text-[#B4ABCA]">Total Available Coins</div>
            <div className="mt-2 flex items-baseline gap-2.5">
              <span className="font-mono tabular-nums text-4xl font-semibold gold-gradient-text">
                {formatCoins(wallet.availableCoins)}
              </span>
              <span className="text-sm text-[#B4ABCA]">
                ≈ {formatInr(coinsToInr(wallet.availableCoins, config.coinsPerInr))}
              </span>
            </div>
            <p className="mt-2 text-xs text-[#867D9B]">
              Supports fractional increments like 0.12, 0.33, 0.50, and 0.80 without rounding loss.
            </p>
          </div>
          <Button
            variant="primary"
            size="md"
            onClick={() => onNavigate('redeem')}
            leftIcon={<Wallet className="h-4 w-4" />}
          >
            Redeem Coins
          </Button>
        </div>

        <div className="mt-6 pt-5 border-t border-white/[0.08] grid grid-cols-3 gap-4">
          <div>
            <div className="text-[11px] text-[#867D9B]">Pending</div>
            <div className="mt-1 font-mono tabular-nums text-base sm:text-lg font-semibold text-[#F6F4FA]">
              {formatCoins(wallet.pendingCoins)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#867D9B]">Lifetime Earned</div>
            <div className="mt-1 font-mono tabular-nums text-base sm:text-lg font-semibold text-[#34D399]">
              {formatCoins(wallet.lifetimeEarnedCoins)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#867D9B]">Redeemed</div>
            <div className="mt-1 font-mono tabular-nums text-base sm:text-lg font-semibold text-[#B79CED]">
              {formatCoins(wallet.lifetimeRedeemedCoins)}
            </div>
          </div>
        </div>
      </Card>

      {/* Ledger Section */}
      <section aria-labelledby="ledger-heading" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 id="ledger-heading" className="text-lg font-semibold text-[#F6F4FA]">
            Transaction Ledger
          </h2>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar" role="tablist">
            {FILTER_TABS.map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(tab.id)}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#23163A] text-[#F0D27D] hairline-gold'
                      : 'bg-[#110E19] text-[#B4ABCA] hairline-border hover:text-[#F6F4FA]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {previewState === 'loading' && <LoadingListSkeleton rows={4} />}

        {previewState === 'error' && (
          <ErrorState
            title="Unable to load wallet ledger"
            description="We could not refresh your coin history. Please retry in a moment."
            onRetry={() => setPreviewState('ready')}
          />
        )}

        {previewState === 'ready' && filteredLedger.length === 0 && (
          <EmptyState
            icon={<History className="h-5 w-5" />}
            title="No transactions yet"
            description="Your wallet starts honestly at 0.00 coins with zero fake history. Complete a task or claim your daily check-in to record your first entry."
            actionLabel="Browse Tasks"
            onAction={() => onNavigate('tasks')}
          />
        )}

        {previewState === 'ready' && filteredLedger.length > 0 && (
          <div className="rounded-2xl luxury-surface divide-y divide-white/[0.06] overflow-hidden">
            {filteredLedger.map((entry) => {
              const isCredit = entry.coins >= 0;
              const isPending = entry.type === 'pending';
              return (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-4 px-4 sm:px-5 py-4 min-h-[68px]"
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div
                      className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                        isPending
                          ? 'bg-[#362811] text-[#FBBF24]'
                          : isCredit
                            ? 'bg-[#133229] text-[#34D399]'
                            : 'bg-[#2B182E] text-[#B79CED]'
                      }`}
                    >
                      {isPending ? (
                        <Clock className="h-4 w-4" />
                      ) : isCredit ? (
                        <ArrowDownLeft className="h-4 w-4" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-[#F6F4FA] truncate">
                        {entry.title}
                      </div>
                      <div className="mt-0.5 text-xs text-[#867D9B] truncate">
                        {entry.subtitle} · {formatRelativeDate(entry.createdAt)}, {formatTimeShort(entry.createdAt)}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div
                      className={`font-mono tabular-nums text-sm font-semibold ${
                        isPending
                          ? 'text-[#FBBF24]'
                          : isCredit
                            ? 'text-[#34D399]'
                            : 'text-[#F6F4FA]'
                      }`}
                    >
                      {isCredit ? '+' : ''}
                      {formatCoins(entry.coins)}
                    </div>
                    <div className="text-[11px] text-[#867D9B] capitalize">{entry.type}</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
