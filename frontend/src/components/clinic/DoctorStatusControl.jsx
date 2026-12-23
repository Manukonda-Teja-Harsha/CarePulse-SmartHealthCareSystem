import { useState } from 'react';
import { CheckCircle2, Clock, AlertTriangle, Radio } from 'lucide-react';
import { queueService } from '../../services/queue';
import { toast } from '../ui/toast-store';
import { cn } from '../../lib/utils';

export const CLINIC_STATUS_OPTIONS = [
  {
    key: 'ON_TIME',
    label: 'On Time',
    delayMinutes: 0,
    icon: CheckCircle2,
    activeClass: 'bg-emerald-500 text-neutral-950 border-emerald-400 font-semibold shadow-sm shadow-emerald-500/25',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  {
    key: 'DELAYED_15',
    label: 'Delayed +15m',
    delayMinutes: 15,
    icon: Clock,
    activeClass: 'bg-amber-400 text-neutral-950 border-amber-300 font-semibold shadow-sm shadow-amber-500/25',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  {
    key: 'DELAYED_30',
    label: 'Delayed +30m',
    delayMinutes: 30,
    icon: Clock,
    activeClass: 'bg-orange-400 text-neutral-950 border-orange-300 font-semibold shadow-sm shadow-orange-500/25',
    badgeClass: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  },
  {
    key: 'EMERGENCY',
    label: 'Emergency Break',
    delayMinutes: 30,
    icon: AlertTriangle,
    activeClass: 'bg-rose-500 text-white border-rose-400 font-semibold shadow-sm shadow-rose-500/25',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  },
];

/**
 * Simple, accessible 1-tap Clinic Status Switch for Doctors & Receptionists.
 */
export function DoctorStatusControl({ doctorId, currentStatus = 'ON_TIME', onUpdated, compact = false }) {
  const [saving, setSaving] = useState(false);

  const handleSelect = async (opt) => {
    if (saving) return;
    setSaving(true);
    try {
      const updated = await queueService.updateDoctorStatus({
        doctorId,
        clinicStatus: opt.key,
        delayMinutes: opt.delayMinutes,
      });
      toast.success(`Clinic Status: ${opt.label}`, 'Waiting patients notified in real time.');
      onUpdated?.(updated);
    } catch (err) {
      toast.error(err?.message || 'Unable to update clinic status');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="group"
      aria-label="Clinic Status"
      className={cn(
        'flex flex-wrap items-center gap-2',
        !compact && 'p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.08]'
      )}
    >
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white/65 mr-1">
        <Radio className="w-3.5 h-3.5 text-teal-400" />
        Clinic Status:
      </span>
      {CLINIC_STATUS_OPTIONS.map((opt) => {
        const Icon = opt.icon;
        const active = String(currentStatus || 'ON_TIME').toUpperCase() === opt.key;
        return (
          <button
            key={opt.key}
            type="button"
            disabled={saving}
            aria-pressed={active}
            onClick={() => handleSelect(opt)}
            className={cn(
              'inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-full border text-xs transition-all cursor-pointer disabled:opacity-50',
              active
                ? opt.activeClass
                : 'bg-white/[0.04] border-white/12 text-white/75 hover:bg-white/[0.09] hover:text-white'
            )}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Clean, accessible Live Clinic Status Banner for Patients.
 */
export function DoctorStatusBanner({ doctorName, clinicStatus = 'ON_TIME', delayMinutes = 0 }) {
  const status = String(clinicStatus || 'ON_TIME').toUpperCase();
  const opt = CLINIC_STATUS_OPTIONS.find((o) => o.key === status) || CLINIC_STATUS_OPTIONS[0];
  const Icon = opt.icon;
  const isDelayed = status !== 'ON_TIME' && delayMinutes > 0;

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl border text-xs sm:text-sm',
        opt.badgeClass
      )}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <Icon className="w-4 h-4 shrink-0" />
        <span className="font-medium truncate">
          {doctorName ? `${doctorName} · ` : ''}
          {opt.label}
        </span>
      </div>
      <span className="text-xs opacity-90 font-medium">
        {isDelayed ? `Live ETA adjusted (+${delayMinutes} min wait)` : 'Running on schedule'}
      </span>
    </div>
  );
}
