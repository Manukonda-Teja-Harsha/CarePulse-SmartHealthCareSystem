import { useState, useEffect } from 'react';
import { Sparkles, FileCheck2, Loader2, Copy, Check } from 'lucide-react';
import { aiService } from '../../services/ai';
import { doctorService } from '../../services/doctor';
import { Button } from '../../components/ui/button';
import { MacSelect } from '../../components/ui/select';
import { PageTransition } from '../../components/ui/page-transition';
import { toast } from '../../components/ui/toast-store';

export default function AiScribe() {
  const [patients, setPatients] = useState([]);
  const [patientId, setPatientId] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [rawNotes, setRawNotes] = useState('');
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [soap, setSoap] = useState(null);

  useEffect(() => {
    doctorService.getPatients().then(setPatients).catch(() => {});
  }, []);

  const selectedPatient = patients.find(p => String(p.patientId || p.id) === String(patientId));

  const handleGenerate = async () => {
    if (!rawNotes.trim() && !diagnosis.trim()) return;
    setGenerating(true);
    try {
      const result = await aiService.generateSoapNote({
        patientName: selectedPatient?.name || 'Patient',
        rawNotes,
        diagnosis,
      });
      setSoap(result);
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveToRecord = async () => {
    if (!soap || !patientId) {
      toast.error('Please select a patient before saving to records.');
      return;
    }
    setSaving(true);
    try {
      await doctorService.createRecord({
        patientId,
        title: soap.title,
        diagnosis: soap.assessment,
        description: soap.formattedText,
        notes: soap.formattedText,
      });
      toast.success('SOAP note saved to patient medical records.');
    } catch (err) {
      toast.error(err?.message || 'Unable to save note');
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async () => {
    if (!soap) return;
    await navigator.clipboard?.writeText(soap.formattedText);
    setCopied(true);
    toast.success('Copied SOAP note to clipboard');
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <PageTransition>
      <div className="p-6 md:p-10 lg:p-12 max-w-6xl">
        <header className="mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/15 text-accent text-xs font-semibold uppercase tracking-wider mb-3">
            <Sparkles className="w-3.5 h-3.5" /> CarePulse Clinical AI
          </div>
          <h1 className="text-4xl md:text-5xl font-display font-medium tracking-tight mb-2">AI SOAP Scribe</h1>
          <p className="text-muted-foreground">Turn quick visit bullet points into structured SOAP clinical notes and save directly to the patient chart.</p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Input Panel */}
          <div className="bg-card border border-border rounded-[2rem] p-7 space-y-5">
            <h2 className="text-xl font-display font-medium">Visit Input</h2>

            <div className="space-y-2">
              <label className="text-sm font-medium">Patient</label>
              <MacSelect
                size="md"
                value={patientId}
                onChange={(val) => setPatientId(val)}
                placeholder="Select a patient…"
                ariaLabel="Patient"
                options={patients.map(p => ({ value: p.patientId || p.id, label: p.name }))}
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Provisional Diagnosis</label>
              <input
                type="text"
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                placeholder="e.g. Hypertension Stage 1, Tension Headache"
                className="w-full h-12 bg-background border border-border rounded-xl px-4 text-sm focus:outline-none focus:border-accent"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Brief Visit Notes / Symptoms</label>
              <textarea
                value={rawNotes}
                onChange={(e) => setRawNotes(e.target.value)}
                placeholder="e.g. BP 138/88 at home, mild morning headaches x5 days, good adherence to Lisinopril, no chest pain."
                className="w-full h-40 bg-background border border-border rounded-xl p-4 text-sm focus:outline-none focus:border-accent resize-none"
              />
            </div>

            <Button
              onClick={handleGenerate}
              disabled={generating || (!rawNotes.trim() && !diagnosis.trim())}
              className="w-full h-12 rounded-xl gap-2"
            >
              {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {generating ? 'Drafting SOAP Note…' : 'Generate SOAP Note'}
            </Button>
          </div>

          {/* Output Panel */}
          <div className="bg-card border border-border rounded-[2rem] p-7 flex flex-col justify-between space-y-5">
            <div>
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-xl font-display font-medium">Structured Output</h2>
                {soap && (
                  <button
                    onClick={handleCopy}
                    className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-border hover:border-accent transition-colors"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                )}
              </div>

              {!soap ? (
                <div className="py-20 text-center text-muted-foreground space-y-2">
                  <Sparkles className="w-8 h-8 mx-auto opacity-30" />
                  <p className="text-sm">Your structured SOAP note will appear here.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {[
                    { label: 'Subjective', body: soap.subjective },
                    { label: 'Objective', body: soap.objective },
                    { label: 'Assessment', body: soap.assessment },
                  ].map(sec => (
                    <div key={sec.label} className="p-4 rounded-2xl bg-background border border-border">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-accent mb-1">{sec.label}</p>
                      <p className="text-sm leading-relaxed">{sec.body}</p>
                    </div>
                  ))}
                  <div className="p-4 rounded-2xl bg-background border border-border">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-accent mb-1.5">Plan</p>
                    <ul className="space-y-1 text-sm list-disc list-inside text-foreground/90">
                      {soap.plan.map((item, i) => <li key={i}>{item}</li>)}
                    </ul>
                  </div>
                </div>
              )}
            </div>

            {soap && (
              <Button
                onClick={handleSaveToRecord}
                disabled={saving || !patientId}
                className="w-full h-12 rounded-xl gap-2"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileCheck2 className="w-4 h-4" />}
                {patientId ? 'Save to Patient Record' : 'Select a Patient to Save'}
              </Button>
            )}
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
