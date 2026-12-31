import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Coins,
  CreditCard,
  Gift,
  Headphones,
  Mail,
  Pencil,
  Play,
  ShoppingBag,
  Smartphone,
  Ticket,
  User,
} from 'lucide-react';
import {
  coinsToInr,
  formatCoins,
  formatInr,
  formatRelativeDate,
  inrToCoins,
  roundCoins,
  subtractCoins,
} from '../../services/currency';
import type { MiniXState, RedeemOption } from '../../types/models';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import { EmptyState, SuccessNotice } from '../ui/StateViews';

interface RedeemScreenProps {
  state: MiniXState;
  onBack?: () => void;
  onSavePayoutDetails: (details: { name: string; email: string; upi: string }) => Promise<void>;
  onSubmitRedemption: (
    option: RedeemOption,
    amountInr: number,
    recipient: string,
    payoutMeta?: { name?: string; email?: string; upi?: string; saveForFuture?: boolean },
  ) => Promise<{ ok: boolean; error?: string }>;
}

function getProviderIcon(providerType: RedeemOption['providerType']) {
  switch (providerType) {
    case 'upi':
      return <Smartphone className="h-5 w-5" />;
    case 'redeem_code':
      return <Ticket className="h-5 w-5" />;
    case 'amazon':
      return <ShoppingBag className="h-5 w-5" />;
    case 'flipkart':
      return <Gift className="h-5 w-5" />;
    default:
      return <CreditCard className="h-5 w-5" />;
  }
}

export const RedeemScreen: React.FC<RedeemScreenProps> = ({
  state,
  onBack,
  onSavePayoutDetails,
  onSubmitRedemption,
}) => {
  const { user, wallet, config, redeemOptions, redemptionRequests, taskSettings } = state;

  const savedName = user.savedPayoutName || user.displayName || '';
  const savedEmail = user.savedPayoutEmail || user.email || '';
  const savedUpi = user.savedPayoutUpi || '';

  const enabledOptions = useMemo(
    () =>
      redeemOptions
        .filter((opt) => opt.isEnabled)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [redeemOptions],
  );

  const [selectedOptionId, setSelectedOptionId] = useState<string>('');
  const [upiCustomAmount, setUpiCustomAmount] = useState<string>('10');
  const [selectedDenom, setSelectedDenom] = useState<number>(10);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editDetailsOpen, setEditDetailsOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editUpi, setEditUpi] = useState('');
  const [savingDetails, setSavingDetails] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [supportOpen, setSupportOpen] = useState(false);
  const [recipient, setRecipient] = useState('');
  const [confirmName, setConfirmName] = useState('');
  const [confirmEmail, setConfirmEmail] = useState('');
  const [saveChangesOnRedeem, setSaveChangesOnRedeem] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  const selectedOption = useMemo(() => {
    if (enabledOptions.length === 0) return null;
    return enabledOptions.find((opt) => opt.id === selectedOptionId) ?? enabledOptions[0];
  }, [enabledOptions, selectedOptionId]);

  useEffect(() => {
    if (selectedOption && selectedOption.id !== selectedOptionId) {
      setSelectedOptionId(selectedOption.id);
    }
  }, [selectedOption, selectedOptionId]);

  const isUpi = selectedOption?.providerType === 'upi';
  const minInrForOption = selectedOption
    ? Math.max(config.minRedeemInr, coinsToInr(selectedOption.minCoins, config.coinsPerInr))
    : config.minRedeemInr;

  const effectiveAmountInr = useMemo(() => {
    if (isUpi) {
      const parsed = Number.parseFloat(upiCustomAmount);
      return Number.isFinite(parsed) ? roundCoins(parsed) : 0;
    }
    return selectedDenom;
  }, [isUpi, upiCustomAmount, selectedDenom]);

  const requiredCoins = inrToCoins(Math.max(0, effectiveAmountInr), config.coinsPerInr);
  const canAffordSelected =
    effectiveAmountInr >= minInrForOption && wallet.availableCoins >= requiredCoins;

  const handleSelectOption = (option: RedeemOption) => {
    setSelectedOptionId(option.id);
    const defaultMin = Math.max(
      config.minRedeemInr,
      option.denominationsInr[0] ?? config.minRedeemInr,
    );
    if (option.providerType === 'upi') {
      setUpiCustomAmount(String(defaultMin));
    } else {
      setSelectedDenom(defaultMin);
    }
    setFormError(null);
  };

  const openEditDetailsModal = () => {
    setEditName(savedName);
    setEditEmail(savedEmail);
    setEditUpi(savedUpi);
    setDetailsError(null);
    setEditDetailsOpen(true);
  };

  const handleSaveDetails = async (event: React.FormEvent) => {
    event.preventDefault();
    setDetailsError(null);
    const cleanName = editName.trim();
    const cleanEmail = editEmail.trim();
    const cleanUpi = editUpi.trim();

    if (cleanName.length < 2) {
      setDetailsError('Please enter your full name.');
      return;
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setDetailsError('Enter a valid Gmail / email address.');
      return;
    }
    if (cleanUpi && !/^[a-zA-Z0-9._-]+@[a-zA-Z]{2,}$/.test(cleanUpi)) {
      setDetailsError('Enter a valid UPI ID (for example: name@okaxis).');
      return;
    }

    setSavingDetails(true);
    try {
      await onSavePayoutDetails({
        name: cleanName,
        email: cleanEmail,
        upi: cleanUpi,
      });
      setEditDetailsOpen(false);
    } catch (err) {
      setDetailsError(err instanceof Error ? err.message : 'Could not save details.');
    } finally {
      setSavingDetails(false);
    }
  };

  const openRedeemDialog = () => {
    if (!selectedOption) return;
    setConfirmName(savedName);
    setConfirmEmail(savedEmail);
    setRecipient(
      selectedOption.fieldType === 'upi'
        ? savedUpi
        : selectedOption.fieldType === 'email' || selectedOption.fieldType === 'code_delivery'
          ? savedEmail
          : '',
    );
    setSaveChangesOnRedeem(true);
    setFormError(null);
    setSubmittedSuccess(false);
    setDialogOpen(true);
  };

  const handleConfirm = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedOption) return;
    setFormError(null);

    if (!Number.isFinite(effectiveAmountInr) || effectiveAmountInr < minInrForOption) {
      setFormError(`Minimum withdrawal amount is ₹${minInrForOption}.`);
      return;
    }

    if (wallet.availableCoins < requiredCoins) {
      setFormError(
        `Insufficient balance. You need ${formatCoins(
          subtractCoins(requiredCoins, wallet.availableCoins),
        )} more coins.`,
      );
      return;
    }

    const trimmedName = confirmName.trim();
    const trimmedEmail = confirmEmail.trim();
    const trimmed = recipient.trim();

    if (trimmedName.length < 2) {
      setFormError('Enter your name for payout confirmation.');
      return;
    }
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setFormError('Enter a valid Gmail / email address.');
      return;
    }
    if (selectedOption.fieldType === 'upi' && !/^[a-zA-Z0-9._-]+@[a-zA-Z]{2,}$/.test(trimmed)) {
      setFormError('Enter a valid UPI ID (for example: name@okaxis).');
      return;
    }
    if (
      (selectedOption.fieldType === 'email' || selectedOption.fieldType === 'code_delivery') &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)
    ) {
      setFormError('Enter a valid email address for voucher delivery.');
      return;
    }
    if (selectedOption.fieldType === 'phone' && !/^\d{10}$/.test(trimmed)) {
      setFormError('Enter a valid 10-digit mobile number.');
      return;
    }

    const nextUpi = selectedOption.fieldType === 'upi' ? trimmed : savedUpi;
    const nextEmail =
      selectedOption.fieldType === 'email' || selectedOption.fieldType === 'code_delivery'
        ? trimmed
        : trimmedEmail;

    setSubmitting(true);
    try {
      const result = await onSubmitRedemption(selectedOption, effectiveAmountInr, trimmed, {
        name: trimmedName,
        email: nextEmail,
        upi: nextUpi,
        saveForFuture: saveChangesOnRedeem,
      });
      if (!result.ok) {
        setFormError(result.error ?? 'Unable to submit redemption.');
        return;
      }
      setSubmittedSuccess(true);
    } finally {
      setSubmitting(false);
    }
  };

  const upiPresets = [10, 25, 50, 100];

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="h-11 w-11 rounded-full bg-[#24134A]/90 border border-purple-400/35 flex items-center justify-center text-[#F8F6FC] hover:border-[#F5B727]/60 cursor-pointer shrink-0"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}
          <h1 className="text-xl sm:text-2xl font-bold text-[#F8F6FC] truncate">
            Withdraw / Redeem
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setSupportOpen(true)}
          aria-label="Support"
          className="h-11 w-11 rounded-full bg-[#24134A]/90 border border-purple-400/35 flex items-center justify-center text-[#F8F6FC] hover:border-[#F5B727]/60 cursor-pointer shrink-0"
        >
          <Headphones className="h-5 w-5" />
        </button>
      </div>

      {/* Gold Your Balance Hero Card */}
      <div className="relative overflow-hidden rounded-3xl p-5 sm:p-6 gold-card-surface">
        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="h-12 w-12 sm:h-14 sm:w-14 rounded-full gold-gradient-bg flex items-center justify-center text-[#1B1002] shadow-[0_0_24px_rgba(245,183,39,0.5)] shrink-0">
              <Coins className="h-6 w-6 sm:h-7 sm:w-7" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-medium text-[#FFE6A3]">Your Balance</div>
              <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-[#FFE066] leading-tight truncate">
                {formatCoins(wallet.availableCoins)}{' '}
                <span className="text-sm font-semibold text-white/90">Coins</span>
              </div>
              <div className="text-xs font-mono tabular-nums text-[#C3B8DE] mt-0.5">
                Value: {formatInr(coinsToInr(wallet.availableCoins, config.coinsPerInr))}
              </div>
            </div>
          </div>
          <div className="hidden sm:flex h-14 w-14 rounded-2xl bg-[#F5B727]/15 border border-[#F5B727]/40 items-center justify-center text-[#FFE066] shrink-0">
            <Gift className="h-7 w-7" />
          </div>
        </div>
      </div>

      {/* Minimum Redeem + Dropdown Selector */}
      <div className="grid grid-cols-12 gap-3 items-stretch">
        <div className="col-span-7 sm:col-span-8 rounded-2xl p-4 bg-gradient-to-br from-[#3C2F12]/90 via-[#1E1438]/95 to-[#120A26]/95 border border-[#F5B727]/45 text-center flex flex-col justify-center">
          <div className="text-xs font-semibold text-[#F8F6FC]">Minimum Redeem</div>
          <div className="mt-1 font-display text-3xl sm:text-4xl font-extrabold text-[#84CC16] leading-none">
            ₹{config.minRedeemInr}
          </div>
          <div className="mt-1.5 font-mono tabular-nums text-xs font-semibold text-[#FFE066]">
            = {config.minRedeemCoins} Coins
          </div>
        </div>

        <div className="col-span-5 sm:col-span-4 rounded-2xl p-3 purple-card-surface flex flex-col justify-center">
          <label
            htmlFor="redeem-option-select"
            className="text-[11px] font-semibold text-[#C3B8DE] mb-1.5 text-center"
          >
            Redeem Options
          </label>
          <div className="relative">
            <select
              id="redeem-option-select"
              value={selectedOption?.id ?? ''}
              onChange={(e) => {
                const match = enabledOptions.find((opt) => opt.id === e.target.value);
                if (match) handleSelectOption(match);
              }}
              className="w-full min-h-[42px] pl-2.5 pr-7 rounded-xl bg-[#100822] border border-purple-400/35 text-xs font-semibold text-white appearance-none cursor-pointer focus:border-[#F5B727]"
            >
              {enabledOptions.map((opt) => (
                <option key={opt.id} value={opt.id} className="bg-[#120B24] text-white">
                  {opt.shortLabel}
                </option>
              ))}
            </select>
            <ChevronDown className="h-4 w-4 text-[#C4A8FF] absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* 2x2 Grid of Payout Channels */}
      {enabledOptions.length === 0 ? (
        <EmptyState
          title="No payout options enabled"
          description="Payout options will appear here once available."
        />
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {enabledOptions.map((option) => {
            const active = selectedOption?.id === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => handleSelectOption(option)}
                className={`rounded-2xl p-3.5 sm:p-4 text-left flex items-center gap-3 transition-all cursor-pointer min-h-[68px] ${
                  active
                    ? 'bg-gradient-to-r from-[#341A6E] to-[#1D0F42] border-2 border-[#F5B727] shadow-[0_0_20px_-6px_rgba(245,183,39,0.55)]'
                    : 'bg-[#170C30]/90 border border-purple-400/25 hover:border-purple-300/50'
                }`}
              >
                <div
                  className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                    option.providerType === 'upi'
                      ? 'bg-emerald-500/20 text-[#34D399]'
                      : option.providerType === 'redeem_code'
                        ? 'bg-amber-500/20 text-[#FBBF24]'
                        : option.providerType === 'amazon'
                          ? 'bg-orange-500/20 text-[#FB923C]'
                          : 'bg-yellow-500/20 text-[#FDE047]'
                  }`}
                >
                  {getProviderIcon(option.providerType)}
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-white leading-tight truncate">
                    {option.name}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-[#C3B8DE] mt-0.5 truncate">
                    Min ₹{Math.max(config.minRedeemInr, coinsToInr(option.minCoins, config.coinsPerInr))}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Custom Amount Box for UPI OR Denomination Picker for Gift Cards */}
      {selectedOption && (
        <div className="rounded-2xl p-4 purple-card-surface space-y-3">
          {isUpi ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="upi-custom-amount"
                  className="text-xs sm:text-sm font-semibold text-[#F8F6FC]"
                >
                  Enter UPI Amount (₹)
                </label>
                <span className="font-mono tabular-nums text-xs text-[#FFE066]">
                  = {formatCoins(requiredCoins)} coins
                </span>
              </div>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 font-display text-lg font-bold text-[#FFE066]">
                  ₹
                </span>
                <input
                  id="upi-custom-amount"
                  type="number"
                  min={minInrForOption}
                  step="1"
                  inputMode="decimal"
                  value={upiCustomAmount}
                  onChange={(e) => {
                    setUpiCustomAmount(e.target.value);
                    setFormError(null);
                  }}
                  placeholder={`Minimum ₹${minInrForOption}`}
                  className="w-full min-h-[48px] pl-9 pr-4 rounded-xl bg-[#0D061C] border border-purple-400/35 font-mono tabular-nums text-lg font-bold text-white placeholder:text-[#7E739B] focus:border-[#F5B727]"
                />
              </div>
              <div className="grid grid-cols-4 gap-2">
                {upiPresets.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setUpiCustomAmount(String(preset))}
                    className={`min-h-[36px] rounded-xl font-mono tabular-nums text-xs font-semibold border transition-colors cursor-pointer ${
                      Number(upiCustomAmount) === preset
                        ? 'bg-[#3B1980] border-[#F5B727] text-[#FFE066]'
                        : 'bg-[#0D061C] border-white/10 text-[#C3B8DE] hover:border-purple-300/40'
                    }`}
                  >
                    ₹{preset}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-[#C3B8DE]">
                Minimum ₹{minInrForOption} ({formatCoins(inrToCoins(minInrForOption, config.coinsPerInr))} coins). Enter any amount you want above ₹{minInrForOption}.
              </p>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-semibold text-[#F8F6FC]">
                  Select {selectedOption.shortLabel} Value
                </span>
                <span className="font-mono tabular-nums text-xs text-[#FFE066]">
                  = {formatCoins(requiredCoins)} coins
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {selectedOption.denominationsInr.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setSelectedDenom(val)}
                    className={`min-h-[44px] rounded-xl font-mono tabular-nums text-sm font-bold border transition-colors cursor-pointer ${
                      selectedDenom === val
                        ? 'bg-[#3B1980] border-[#F5B727] text-[#FFE066]'
                        : 'bg-[#0D061C] border-white/10 text-white hover:border-purple-300/40'
                    }`}
                  >
                    ₹{val}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* Saved Payout Details Card with Pencil Edit Icon */}
      <div className="rounded-2xl p-4 purple-card-surface space-y-3 border border-[#F5B727]/30">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-sm font-bold text-[#FFE066]">Saved Payout Details</div>
            <p className="text-[11px] text-[#C3B8DE]">
              Ek baar save karein — redeem time par auto-fill ho jayega.
            </p>
          </div>
          <button
            type="button"
            onClick={openEditDetailsModal}
            aria-label="Edit saved payout details"
            className="h-9 px-3 rounded-xl bg-[#3B1980] border border-[#F5B727]/55 text-xs font-bold text-[#FFE066] inline-flex items-center gap-1.5 hover:brightness-110 cursor-pointer shrink-0"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>Edit</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          <div className="rounded-xl bg-[#0D061C] border border-white/10 px-3 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8E82AA] flex items-center gap-1">
              <User className="h-3 w-3" />
              <span>Name</span>
            </div>
            <div className="mt-0.5 font-semibold text-white truncate">
              {savedName || 'Not set'}
            </div>
          </div>
          <div className="rounded-xl bg-[#0D061C] border border-white/10 px-3 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8E82AA] flex items-center gap-1">
              <Mail className="h-3 w-3" />
              <span>Gmail</span>
            </div>
            <div className="mt-0.5 font-semibold text-white truncate">
              {savedEmail || 'Not set'}
            </div>
          </div>
          <div className="rounded-xl bg-[#0D061C] border border-white/10 px-3 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8E82AA] flex items-center gap-1">
              <Smartphone className="h-3 w-3" />
              <span>UPI ID</span>
            </div>
            <div
              className={`mt-0.5 font-mono truncate ${
                savedUpi ? 'font-bold text-[#FFE066]' : 'text-[#8E82AA]'
              }`}
            >
              {savedUpi || 'Tap Edit to add'}
            </div>
          </div>
        </div>
      </div>

      {/* Primary Redeem Now CTA */}
      <button
        type="button"
        disabled={!selectedOption}
        onClick={openRedeemDialog}
        className="w-full min-h-[52px] rounded-2xl violet-cta-bg text-white font-bold text-base inline-flex items-center justify-center gap-2 hover:brightness-110 transition-all cursor-pointer disabled:opacity-50"
      >
        <span>
          Redeem Now{effectiveAmountInr >= minInrForOption ? ` · ₹${effectiveAmountInr}` : ''}
        </span>
        <Play className="h-4 w-4 fill-current" />
      </button>

      {/* Recent Redemption History */}
      <section aria-labelledby="redemption-history-heading" className="space-y-3 pt-2">
        <h2 id="redemption-history-heading" className="text-base font-bold text-[#F8F6FC]">
          Your Redemption Requests
        </h2>
        {redemptionRequests.length === 0 ? (
          <EmptyState
            icon={<Gift className="h-5 w-5" />}
            title="No redemptions submitted yet"
            description="Once you reach 20.00 coins and submit a payout request, its live approval status will appear here."
          />
        ) : (
          <div className="rounded-2xl luxury-surface divide-y divide-white/[0.06] overflow-hidden">
            {redemptionRequests.map((req) => (
              <div
                key={req.id}
                className="flex items-center justify-between gap-4 px-4 sm:px-5 py-4"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#F8F6FC] truncate">
                    {req.optionName} · ₹{req.amountInr.toFixed(2)}
                  </div>
                  <div className="mt-0.5 text-xs text-[#8E82AA] truncate">
                    {req.recipient} · {formatRelativeDate(req.createdAt)}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div
                    className={`text-xs font-semibold capitalize ${
                      req.status === 'approved'
                        ? 'text-[#34D399]'
                        : req.status === 'rejected'
                          ? 'text-[#FCA5A5]'
                          : 'text-[#FBBF24]'
                    }`}
                  >
                    {req.status}
                  </div>
                  <div className="font-mono tabular-nums text-xs text-[#8E82AA] mt-0.5">
                    {formatCoins(req.coinsDebited)} coins
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Confirmation Dialog */}
      <Dialog
        open={dialogOpen && Boolean(selectedOption)}
        onClose={() => setDialogOpen(false)}
        title={selectedOption ? `Confirm ${selectedOption.name}` : 'Redeem'}
        subtitle={
          selectedOption
            ? `Available: ${formatCoins(wallet.availableCoins)} coins · ${selectedOption.processingEta}`
            : undefined
        }
      >
        {selectedOption && submittedSuccess ? (
          <SuccessNotice
            title="Redemption request queued"
            description={`Your ₹${effectiveAmountInr.toFixed(2)} ${selectedOption.shortLabel} request has been submitted and is now visible in your Redemption History.`}
            actionLabel="Done"
            onAction={() => setDialogOpen(false)}
          />
        ) : (
          selectedOption && (
            <form onSubmit={handleConfirm} className="space-y-4" noValidate>
              {isUpi && (
                <div>
                  <label
                    htmlFor="modal-upi-amount"
                    className="block text-xs font-medium text-[#C3B8DE] mb-1.5"
                  >
                    Withdrawal Amount (₹) — Min ₹{minInrForOption}
                  </label>
                  <input
                    id="modal-upi-amount"
                    type="number"
                    min={minInrForOption}
                    step="1"
                    inputMode="decimal"
                    value={upiCustomAmount}
                    onChange={(e) => {
                      setUpiCustomAmount(e.target.value);
                      setFormError(null);
                    }}
                    className="w-full min-h-[48px] px-4 rounded-xl bg-[#0D061C] hairline-border font-mono tabular-nums text-base font-bold text-white focus:border-[#F5B727]"
                  />
                </div>
              )}

              {/* Full Payout Summary Strip */}
              <div className="rounded-xl bg-[#160B30] border border-[#F5B727]/35 p-3.5 text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#C3B8DE]">Payment Method</span>
                  <span className="font-bold text-[#FFE066]">{selectedOption.name}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#C3B8DE]">Name</span>
                  <span className="font-semibold text-white truncate max-w-[60%]">
                    {confirmName || '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#C3B8DE]">Gmail</span>
                  <span className="font-semibold text-white truncate max-w-[60%]">
                    {selectedOption.fieldType === 'email' || selectedOption.fieldType === 'code_delivery'
                      ? recipient || '—'
                      : confirmEmail || '—'}
                  </span>
                </div>
                {selectedOption.fieldType === 'upi' && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#C3B8DE]">UPI ID</span>
                    <span className="font-mono font-bold text-[#34D399] truncate max-w-[60%]">
                      {recipient || '—'}
                    </span>
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="redeem-confirm-name"
                  className="block text-xs font-medium text-[#C3B8DE] mb-1.5"
                >
                  Full Name (Editable)
                </label>
                <textarea
                  id="redeem-confirm-name"
                  rows={1}
                  value={confirmName}
                  onChange={(e) => setConfirmName(e.target.value.replace(/[\r\n]+/g, ' '))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      e.currentTarget.blur();
                    }
                  }}
                  autoComplete="on"
                  autoCorrect="on"
                  spellCheck={true}
                  enterKeyHint="next"
                  placeholder="Enter your name"
                  className="w-full min-h-[46px] px-4 py-3 rounded-xl bg-[#0D061C] hairline-border text-sm leading-[20px] text-white placeholder:text-[#7E739B] focus:border-[#F5B727] resize-none overflow-hidden whitespace-nowrap"
                />
              </div>

              {selectedOption.fieldType !== 'email' && selectedOption.fieldType !== 'code_delivery' && (
                <div>
                  <label
                    htmlFor="redeem-confirm-email"
                    className="block text-xs font-medium text-[#C3B8DE] mb-1.5"
                  >
                    Gmail / Email (Optional · Editable)
                  </label>
                  <textarea
                    id="redeem-confirm-email"
                    rows={1}
                    value={confirmEmail}
                    onChange={(e) => setConfirmEmail(e.target.value.replace(/[\r\n]+/g, ''))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        e.currentTarget.blur();
                      }
                    }}
                    autoComplete="on"
                    autoCorrect="on"
                    spellCheck={true}
                    enterKeyHint="next"
                    placeholder="you@gmail.com"
                    className="w-full min-h-[46px] px-4 py-3 rounded-xl bg-[#0D061C] hairline-border text-sm leading-[20px] text-white placeholder:text-[#7E739B] focus:border-[#F5B727] resize-none overflow-x-auto whitespace-nowrap"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="redeem-recipient"
                  className="block text-xs font-medium text-[#C3B8DE] mb-1.5"
                >
                  {selectedOption.inputLabel} (Editable)
                </label>
                <textarea
                  id="redeem-recipient"
                  rows={1}
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value.replace(/[\r\n]+/g, ''))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      e.currentTarget.blur();
                    }
                  }}
                  autoComplete="on"
                  autoCorrect="on"
                  spellCheck={true}
                  enterKeyHint="done"
                  placeholder={selectedOption.inputPlaceholder}
                  className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#0D061C] hairline-border text-sm leading-[22px] text-white placeholder:text-[#7E739B] focus:border-[#F5B727] resize-none overflow-x-auto whitespace-nowrap"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-[#C3B8DE] cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveChangesOnRedeem}
                  onChange={(e) => setSaveChangesOnRedeem(e.target.checked)}
                  className="h-4 w-4 accent-[#F5B727]"
                />
                <span>Save these payout details for next redeem</span>
              </label>

              <div className="rounded-xl bg-[#0D061C] hairline-border p-4 flex items-center justify-between text-sm">
                <span className="text-[#C3B8DE]">Amount / Coins to debit</span>
                <span className="font-mono tabular-nums font-bold text-[#FFE066]">
                  ₹{effectiveAmountInr} · {formatCoins(requiredCoins)} coins
                </span>
              </div>

              {!canAffordSelected && effectiveAmountInr >= minInrForOption && (
                <div className="flex items-start gap-2.5 px-3.5 py-3 rounded-xl bg-[#271C12] border border-[#FBBF24]/30 text-xs text-[#FCD34D]">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>
                    You need {formatCoins(subtractCoins(requiredCoins, wallet.availableCoins))} more coins to redeem ₹{effectiveAmountInr}.
                  </span>
                </div>
              )}

              {formError && (
                <div
                  className="flex items-start gap-2.5 px-3.5 py-3 rounded-xl bg-[#2B1218] border border-[#F87171]/30 text-xs text-[#FCA5A5]"
                  role="alert"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                isLoading={submitting}
                disabled={!canAffordSelected}
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
              >
                Confirm ₹{effectiveAmountInr} Redemption
              </Button>
            </form>
          )
        )}
      </Dialog>

      {/* Edit Saved Payout Details Dialog */}
      <Dialog
        open={editDetailsOpen}
        onClose={() => setEditDetailsOpen(false)}
        title="Edit Payout Details"
        subtitle="Ye details save ho jayengi aur har redeem me auto-fill hongi."
      >
        <form onSubmit={handleSaveDetails} className="space-y-4" noValidate>
          <div>
            <label htmlFor="saved-payout-name" className="block text-xs font-medium text-[#C3B8DE] mb-1.5">
              Full Name
            </label>
            <textarea
              id="saved-payout-name"
              rows={1}
              value={editName}
              onChange={(e) => setEditName(e.target.value.replace(/[\r\n]+/g, ' '))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  e.currentTarget.blur();
                }
              }}
              autoComplete="on"
              autoCorrect="on"
              spellCheck={true}
              enterKeyHint="next"
              maxLength={80}
              placeholder="Enter your name"
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#0D061C] hairline-border text-sm leading-[22px] text-white placeholder:text-[#7E739B] focus:border-[#F5B727] resize-none overflow-hidden whitespace-nowrap"
            />
          </div>

          <div>
            <label htmlFor="saved-payout-email" className="block text-xs font-medium text-[#C3B8DE] mb-1.5">
              Gmail / Email
            </label>
            <textarea
              id="saved-payout-email"
              rows={1}
              value={editEmail}
              onChange={(e) => setEditEmail(e.target.value.replace(/[\r\n]+/g, ''))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  e.currentTarget.blur();
                }
              }}
              autoComplete="on"
              autoCorrect="on"
              spellCheck={true}
              enterKeyHint="next"
              maxLength={180}
              placeholder="you@gmail.com"
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#0D061C] hairline-border text-sm leading-[22px] text-white placeholder:text-[#7E739B] focus:border-[#F5B727] resize-none overflow-x-auto whitespace-nowrap"
            />
          </div>

          <div>
            <label htmlFor="saved-payout-upi" className="block text-xs font-medium text-[#C3B8DE] mb-1.5">
              UPI ID (PhonePe / GPay / Paytm)
            </label>
            <textarea
              id="saved-payout-upi"
              rows={1}
              value={editUpi}
              onChange={(e) => setEditUpi(e.target.value.replace(/[\r\n]+/g, ''))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  e.currentTarget.blur();
                }
              }}
              autoComplete="on"
              autoCorrect="on"
              spellCheck={true}
              enterKeyHint="done"
              maxLength={100}
              placeholder="name@okaxis"
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#0D061C] hairline-border text-sm leading-[22px] text-white placeholder:text-[#7E739B] focus:border-[#F5B727] resize-none overflow-x-auto whitespace-nowrap"
            />
          </div>

          {detailsError && (
            <div className="flex items-start gap-2.5 px-3.5 py-3 rounded-xl bg-[#2B1218] border border-[#F87171]/30 text-xs text-[#FCA5A5]">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{detailsError}</span>
            </div>
          )}

          <div className="flex gap-2.5">
            <Button type="button" variant="secondary" fullWidth onClick={() => setEditDetailsOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" fullWidth isLoading={savingDetails}>
              Save Details
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Support Dialog */}
      <Dialog
        open={supportOpen}
        onClose={() => setSupportOpen(false)}
        title="Withdrawal Support"
        subtitle="Payout details & help"
      >
        <div className="space-y-3 text-xs text-[#C3B8DE] leading-relaxed">
          <p>
            Minimum redeem is ₹{config.minRedeemInr} ({config.minRedeemCoins} coins). For UPI withdrawals, you can enter any amount starting from ₹{config.minRedeemInr}.
          </p>
          {taskSettings.telegramChannelLink && (
            <a
              href={taskSettings.telegramChannelLink}
              target="_blank"
              rel="noreferrer"
              className="block w-full text-center min-h-[44px] leading-[44px] rounded-xl violet-cta-bg text-white font-semibold"
            >
              Open Official Telegram
            </a>
          )}
          <Button variant="secondary" fullWidth onClick={() => setSupportOpen(false)}>
            Close
          </Button>
        </div>
      </Dialog>
    </div>
  );
};
