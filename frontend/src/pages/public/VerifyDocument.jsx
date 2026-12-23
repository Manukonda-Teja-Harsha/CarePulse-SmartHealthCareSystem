import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { CheckCircle2, Clock, ShieldCheck, ArrowLeft, Printer, Loader2 } from 'lucide-react';
import { http } from '../../services/http';
import { Button } from '../../components/ui/button';
import { MacWindowDots } from '../../components/ui/mac-row';

export default function VerifyDocument() {
  const { code = '' } = useParams();
  const normalized = code.toUpperCase();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    http
      .get(`/verify/${encodeURIComponent(normalized)}`, { auth: false })
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Document not found');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [normalized]);

  const isCompleted = data && ['DISPENSED', 'PAID'].includes(String(data.status || '').toUpperCase());

  return (
    <div className="min-h-screen bg-[#050507] text-white px-5 py-12 flex items-center justify-center">
      <div className="w-full max-w-xl mac-surface rounded-[2rem] p-7 sm:p-10 space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <MacWindowDots label={`verify / ${normalized || 'code'}`} />
          <Link to="/" className="text-xs text-teal-400 hover:underline inline-flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" /> Home
          </Link>
        </div>

        {loading ? (
          <div className="py-12 text-center space-y-3">
            <Loader2 className="w-8 h-8 animate-spin text-teal-400 mx-auto" />
            <p className="text-sm text-white/55">Verifying against CarePulse registry…</p>
          </div>
        ) : error || !data?.valid ? (
          <div className="py-12 text-center space-y-3">
            <ShieldCheck className="w-12 h-12 text-red-400 mx-auto" />
            <h1 className="text-2xl font-display font-medium">Document Not Found</h1>
            <p className="text-sm text-white/55">
              We could not verify code <span className="font-mono text-white">{normalized}</span>.
            </p>
          </div>
        ) : (
          <>
            <div className="flex items-start gap-4">
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${isCompleted ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/15 text-amber-300'}`}>
                {isCompleted ? <CheckCircle2 className="w-6 h-6" /> : <Clock className="w-6 h-6" />}
              </div>
              <div>
                <p className="text-xs font-mono uppercase tracking-wider text-teal-400">CarePulse Authentic {data.type}</p>
                <h1 className="text-2xl sm:text-3xl font-display font-medium">{data.code}</h1>
                <p className={`text-sm font-medium mt-1 ${isCompleted ? 'text-emerald-400' : 'text-amber-300'}`}>
                  {data.type === 'PRESCRIPTION'
                    ? isCompleted ? 'Verified · Dispensed by Pharmacy' : 'Valid Prescription · Pending Pharmacy Pickup'
                    : isCompleted ? 'Verified · Paid in Full' : 'Valid Invoice · Payment Pending'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/[0.08]">
                <p className="text-xs text-white/45 mb-1">Patient (Masked)</p>
                <p className="font-medium font-mono">{data.patientMasked}</p>
              </div>

              <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/[0.08]">
                <p className="text-xs text-white/45 mb-1">Issued By</p>
                <p className="font-medium">{data.issuedBy}</p>
              </div>

              <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/[0.08] sm:col-span-2">
                <p className="text-xs text-white/45 mb-1">Summary</p>
                <p className="font-semibold">{data.summary}</p>
              </div>

              <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/[0.08]">
                <p className="text-xs text-white/45 mb-1">Status</p>
                <p className="font-mono text-teal-300">{data.status}</p>
              </div>

              <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/[0.08]">
                <p className="text-xs text-white/45 mb-1">Issued Timestamp</p>
                <p className="text-xs text-white/75">{data.issuedAt ? new Date(data.issuedAt).toLocaleString() : '—'}</p>
              </div>
            </div>

            <Button variant="outline" className="w-full h-11 rounded-full gap-2 border-white/15" onClick={() => window.print()}>
              <Printer className="w-4 h-4" /> Print Verified Record
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
