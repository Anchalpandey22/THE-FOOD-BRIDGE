import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ShieldCheck, CheckCircle2 } from 'lucide-react';

interface QrBadgeProps {
  title: string;
  otpCode?: string;
  qrToken?: string;
  isVerified: boolean;
  verifiedAt?: string | null;
}

export const QrBadge: React.FC<QrBadgeProps> = ({ title, otpCode, qrToken, isVerified, verifiedAt }) => {
  return (
    <div className="rounded-xl border border-cream-300 bg-cream-50 p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-ink-700">
          {isVerified ? (
            <CheckCircle2 className="h-4 w-4 text-emeraldBrand-600" />
          ) : (
            <ShieldCheck className="h-4 w-4 text-harvest-600" />
          )}
          {title}
        </div>
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
            isVerified ? 'bg-emeraldBrand-100 text-emeraldBrand-800' : 'bg-harvest-100 text-harvest-700'
          }`}
        >
          {isVerified ? 'Verified' : 'Awaiting'}
        </span>
      </div>

      {!isVerified && (otpCode || qrToken) ? (
        <div className="flex items-center gap-4">
          {qrToken && (
            <div className="rounded-lg border border-cream-200 bg-white p-2 shadow-sm">
              <QRCodeSVG value={qrToken} size={76} fgColor="#14261E" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            {otpCode && (
              <div>
                <div className="text-[11px] font-medium text-ink-500">One-Time Verification Code</div>
                <div className="mt-0.5 font-display text-2xl font-extrabold tracking-[0.2em] text-ink-900 tabular-nums">
                  {otpCode}
                </div>
              </div>
            )}
            {qrToken && (
              <div className="mt-2 truncate text-[11px] text-ink-500">
                Token: <code className="rounded bg-cream-200 px-1.5 py-0.5 text-ink-700">{qrToken}</code>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="text-xs text-ink-500">
          {isVerified
            ? `Confirmed${verifiedAt ? ` on ${new Date(verifiedAt).toLocaleString()}` : ''}.`
            : 'Code is private to the assigned verifying party.'}
        </div>
      )}
    </div>
  );
};
