import React from 'react';
import {
  MapPin,
  Navigation,
  Sparkles,
  Users,
  Weight,
  Store,
  Leaf,
} from 'lucide-react';
import { Donation } from '../types';
import { ExpiryCountdown } from './ExpiryCountdown';
import { resolveImageUrl } from '../lib/api';
import { foodTypeLabel, formatCategory, formatStatus, statusColorClass } from '../lib/format';

interface DonationCardProps {
  donation: Donation;
  actions?: React.ReactNode;
  showMatchBadge?: boolean;
}

export const DonationCard: React.FC<DonationCardProps> = ({
  donation,
  actions,
  showMatchBadge = true,
}) => {
  const isExpired = donation.urgency === 'expired' || donation.status === 'expired';

  return (
    <article
      className={`fb-card group flex flex-col overflow-hidden transition duration-200 hover:-translate-y-1 hover:shadow-cardHover ${
        isExpired ? 'opacity-80' : ''
      }`}
    >
      <div className="relative h-44 w-full overflow-hidden bg-cream-200">
        <img
          src={resolveImageUrl(donation.image_url)}
          alt={donation.title}
          className={`h-full w-full object-cover transition duration-500 group-hover:scale-[1.03] ${
            isExpired ? 'grayscale-[45%]' : ''
          }`}
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-900/55 via-transparent to-transparent" />

        <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
          <ExpiryCountdown expiresAt={donation.expires_at} compact />
          {showMatchBadge && typeof donation.match_score === 'number' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emeraldBrand-600 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-sm tabular-nums">
              <Sparkles className="h-3 w-3" />
              {donation.match_score.toFixed(0)}% Match
            </span>
          )}
        </div>

        <div className="absolute right-3 top-3">
          <span
            className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-sm ${statusColorClass(
              donation.status,
            )}`}
          >
            {formatStatus(donation.status)}
          </span>
        </div>

        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white">
          <span className="inline-flex items-center gap-1 rounded-lg bg-ink-900/55 px-2 py-0.5 text-[11px] font-medium backdrop-blur-sm">
            <Leaf className="h-3 w-3 text-emeraldBrand-300" />
            {foodTypeLabel(donation.food_type)} · {formatCategory(donation.category)}
          </span>
          {donation.distance_km !== null && (
            <span className="rounded-lg bg-white/95 px-2 py-0.5 text-[11px] font-bold text-ink-900 shadow-sm tabular-nums">
              {donation.distance_km.toFixed(1)} km
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="mb-1 flex items-center gap-1.5 text-xs font-medium text-emeraldBrand-700">
          <Store className="h-3.5 w-3.5" />
          <span className="truncate">{donation.donor_name}</span>
        </div>
        <h3 className="font-display text-base font-bold text-ink-900 line-clamp-1">
          {donation.title}
        </h3>
        {donation.description && (
          <p className="mt-1 text-xs leading-relaxed text-ink-500 line-clamp-2">
            {donation.description}
          </p>
        )}

        <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-cream-50 p-2.5 text-xs">
          <div className="flex items-center gap-1.5 text-ink-700">
            <Weight className="h-3.5 w-3.5 text-emeraldBrand-600" />
            <span className="font-semibold tabular-nums">{donation.quantity_kg} kg</span>
          </div>
          <div className="flex items-center gap-1.5 text-ink-700">
            <Users className="h-3.5 w-3.5 text-harvest-500" />
            <span className="font-semibold tabular-nums">{donation.servings_count} meals</span>
          </div>
        </div>

        <div className="mt-3 flex items-start justify-between gap-2 text-xs text-ink-500">
          <div className="flex items-start gap-1.5 min-w-0">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-400" />
            <span className="truncate">{donation.pickup_address}</span>
          </div>
          {donation.directions_url && (
            <a
              href={donation.directions_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex shrink-0 items-center gap-1 font-semibold text-emeraldBrand-700 hover:underline"
            >
              <Navigation className="h-3 w-3" />
              Route
            </a>
          )}
        </div>

        {donation.match_reasons && donation.match_reasons.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {donation.match_reasons.slice(0, 2).map((reason, idx) => (
              <span
                key={idx}
                className="rounded-md bg-emeraldBrand-50 px-2 py-0.5 text-[10px] font-medium text-emeraldBrand-800"
              >
                {reason}
              </span>
            ))}
          </div>
        )}

        {actions && <div className="mt-4 pt-3 border-t border-cream-200">{actions}</div>}
      </div>
    </article>
  );
};
