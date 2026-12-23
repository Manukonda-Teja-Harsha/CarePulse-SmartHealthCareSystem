import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { ShieldCheck, ExternalLink } from 'lucide-react';

export function QrVerificationCard({ code, subtitle = 'Scan to verify authenticity & live status' }) {
  const verifyPath = `/verify/${code}`;
  const fullUrl = typeof window !== 'undefined' ? `${window.location.origin}${verifyPath}` : verifyPath;

  return (
    <div className="flex items-center gap-4 p-4 rounded-2xl bg-white/[0.04] border border-white/[0.08]">
      <div className="p-2 rounded-xl bg-white shrink-0 shadow-sm">
        <QRCodeSVG value={fullUrl} size={76} level="M" bgColor="#FFFFFF" fgColor="#0A0A0A" />
      </div>
      <div className="min-w-0 space-y-1">
        <p className="text-[11px] font-mono uppercase tracking-wider text-teal-400 inline-flex items-center gap-1">
          <ShieldCheck className="w-3.5 h-3.5" /> QR Verified
        </p>
        <p className="font-mono text-sm font-semibold text-white">{code}</p>
        <p className="text-xs text-white/50 leading-snug">{subtitle}</p>
        <Link
          to={verifyPath}
          className="inline-flex items-center gap-1 text-xs font-medium text-teal-300 hover:underline pt-0.5"
        >
          Open verification page <ExternalLink className="w-3 h-3" />
        </Link>
      </div>
    </div>
  );
}
