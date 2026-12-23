import { cn } from '../../lib/utils';

function FemaleDoctorIcon() {
  return (
    <svg viewBox="0 0 64 64" fill="none" className="w-[74%] h-[74%]" aria-hidden="true">
      {/* Hair silhouette */}
      <path
        d="M20 27c0-7.7 5.4-13 12-13s12 5.3 12 13v8.5c0 2.1-1.3 3.7-3 4.2-1.2-3.5-2.6-5.2-3.8-6.4 1.6-2 2.6-4.7 2.6-7.6 0-5.4-3.5-9.2-7.8-9.2s-7.8 3.8-7.8 9.2c0 2.9 1 5.6 2.6 7.6-1.2 1.2-2.6 2.9-3.8 6.4-1.7-.5-3-2.1-3-4.2V27z"
        fill="currentColor"
        opacity="0.9"
      />
      {/* Head */}
      <circle cx="32" cy="25.5" r="7.5" fill="currentColor" />
      {/* Shoulders & coat */}
      <path
        d="M14 54c0-9.2 7.5-15.5 18-15.5S50 44.8 50 54v1H14v-1z"
        fill="currentColor"
        opacity="0.9"
      />
      {/* White coat V-neck lapel */}
      <path d="M27.5 39l4.5 9.5L36.5 39" fill="#0f172a" fillOpacity="0.65" />
      {/* Stethoscope */}
      <path
        d="M25.5 40.5v5.5c0 3 2.1 5 4.8 5s4.8-2 4.8-5v-3.5M35.1 42.5v4.5a3.5 3.5 0 0 0 3.5 3.5"
        stroke="#0f172a"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <circle cx="39.5" cy="50.5" r="2.2" fill="#2dd4bf" stroke="#0f172a" strokeWidth="1.2" />
    </svg>
  );
}

function MaleDoctorIcon() {
  return (
    <svg viewBox="0 0 64 64" fill="none" className="w-[74%] h-[74%]" aria-hidden="true">
      {/* Head */}
      <circle cx="32" cy="24.5" r="8.2" fill="currentColor" />
      {/* Short neat hair */}
      <path
        d="M23.5 23.5c0-6 3.8-10.2 8.5-10.2 4.8 0 8.5 3.8 8.5 10.2-1.8-2.6-4.5-3.8-8.5-3.8-3.8 0-6.6 1.2-8.5 3.8z"
        fill="currentColor"
        opacity="0.95"
      />
      {/* Shoulders & coat */}
      <path
        d="M12.5 54c0-9.6 8.2-15.8 19.5-15.8S51.5 44.4 51.5 54v1h-39v-1z"
        fill="currentColor"
        opacity="0.9"
      />
      {/* Coat V-neck lapel & tie hint */}
      <path d="M27 38.8l5 10.2 5-10.2" fill="#0f172a" fillOpacity="0.65" />
      {/* Stethoscope */}
      <path
        d="M24.5 40v6c0 3 2.3 5.2 5.2 5.2s5.2-2.2 5.2-5.2v-3.5M34.9 42.5v4.5a3.5 3.5 0 0 0 3.5 3.5"
        stroke="#0f172a"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <circle cx="39.5" cy="50.5" r="2.2" fill="#38bdf8" stroke="#0f172a" strokeWidth="1.2" />
    </svg>
  );
}

export function DoctorAvatar({ doctor, name, gender, className = 'w-14 h-14 rounded-2xl' }) {
  const displayName = name || doctor?.name || 'Doctor';
  const docGender = (gender || doctor?.gender || '').toLowerCase();
  const isFemale = docGender === 'female';

  return (
    <div
      title={`${displayName} · ${isFemale ? 'Female Doctor' : 'Male Doctor'}`}
      aria-label={`${displayName}, ${isFemale ? 'Female Doctor' : 'Male Doctor'}`}
      className={cn(
        'relative shrink-0 flex items-center justify-center border select-none transition-colors',
        isFemale
          ? 'bg-rose-500/15 border-rose-400/25 text-rose-300'
          : 'bg-sky-500/15 border-sky-400/25 text-sky-300',
        className
      )}
    >
      {isFemale ? <FemaleDoctorIcon /> : <MaleDoctorIcon />}
    </div>
  );
}
