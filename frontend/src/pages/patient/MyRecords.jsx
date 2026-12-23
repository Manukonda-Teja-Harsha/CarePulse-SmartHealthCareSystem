import { useState, useEffect } from 'react';
import { FileText, Pill, FlaskConical, Receipt, Search, Sparkles, Loader2, Download, Printer, CheckCircle2 } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { patientService } from '../../services/patient';
import { billingService } from '../../services/billing';
import { useRealtimeEvents } from '../../lib/realtime';
import { QrVerificationCard } from '../../components/ui/qr-verification';
import { Button } from '../../components/ui/button';
import { PageTransition } from '../../components/ui/page-transition';
import { EditorialListRow, MacWindowDots } from '../../components/ui/mac-row';
import { StatusPill } from '../../components/ui/status-pill';
import { SlideDrawer } from '../../components/ui/slide-drawer';
import { AiExplainerModal } from '../../components/ai/AiExplainerModal';
import { toast } from '../../components/ui/toast-store';
import { cn, formatINR } from '../../lib/utils';

const TABS = [
  { key: 'records', label: 'Records', icon: FileText },
  { key: 'prescriptions', label: 'Prescriptions', icon: Pill },
  { key: 'labs', label: 'Lab Reports', icon: FlaskConical },
  { key: 'billing', label: 'Billing', icon: Receipt },
];

export default function MyRecords({ defaultTab = 'records' }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const activeTab = TABS.some(t => t.key === tabParam) ? tabParam : defaultTab;
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const [records, setRecords] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [labs, setLabs] = useState([]);
  const [invoices, setInvoices] = useState([]);

  const [explainItem, setExplainItem] = useState(null);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [selectedRx, setSelectedRx] = useState(null);
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    let mounted = true;
    async function loadAll() {
      setIsLoading(true);
      try {
        const [r, p, l, b] = await Promise.all([
          patientService.getRecords(),
          patientService.getPrescriptions(),
          patientService.getLabs(),
          billingService.getPatientInvoices(),
        ]);
        if (mounted) {
          setRecords(r);
          setPrescriptions(p);
          setLabs(l);
          setInvoices(b);
        }
      } catch (err) {
        toast.error(err?.message || 'Unable to load health records');
      } finally {
        if (mounted) setIsLoading(false);
      }
    }
    loadAll();
    return () => { mounted = false; };
  }, []);

  useRealtimeEvents(['PHARMACY_DISPENSED', 'INVOICE_PAID'], () => {
    patientService.getPrescriptions().then(setPrescriptions);
    billingService.getPatientInvoices().then(setInvoices);
  });

  const switchTab = (key) => {
    setSearchParams({ tab: key }, { replace: true });
    setQuery('');
  };

  const handleMarkTaken = (id) => {
    setPrescriptions(prev => prev.map(p => p.id === id ? { ...p, takenToday: true } : p));
    toast.success('Medication logged as taken today.');
  };

  const handlePayInvoice = async (inv) => {
    setPaying(true);
    try {
      const updated = await billingService.payInvoice(inv.id);
      setInvoices(prev => prev.map(i => i.id === updated.id ? updated : i));
      setSelectedInvoice(updated);
      toast.success(`Invoice ${updated.invoiceNumber} paid`, 'Receipt is ready to print.');
    } catch (err) {
      toast.error(err?.message || 'Payment failed');
    } finally {
      setPaying(false);
    }
  };

  const q = query.trim().toLowerCase();
  const filteredRecords = records.filter(r => !q || r.title.toLowerCase().includes(q) || r.doctor.toLowerCase().includes(q) || r.type.toLowerCase().includes(q));
  const filteredMeds = prescriptions.filter(p => !q || p.medicine.toLowerCase().includes(q) || p.doctor?.name?.toLowerCase().includes(q));
  const filteredLabs = labs.filter(l => !q || l.name.toLowerCase().includes(q) || l.lab.toLowerCase().includes(q));
  const filteredInvoices = invoices.filter(i => !q || i.title.toLowerCase().includes(q) || i.invoiceNumber.toLowerCase().includes(q));

  const totalCharges = invoices.reduce((s, i) => s + Number(i.totalAmount), 0);
  const totalInsurance = invoices.reduce((s, i) => s + Number(i.insuranceCovered), 0);
  const balanceDue = invoices.filter(i => i.status === 'Pending').reduce((s, i) => s + Number(i.patientDue), 0);

  return (
    <PageTransition>
      <div className="px-6 md:px-10 lg:px-14 py-10 max-w-6xl space-y-8">
        <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-400 mb-2">Health Vault</p>
            <h1 className="text-4xl md:text-6xl font-display font-medium tracking-tight mb-2">My Records</h1>
            <p className="text-white/55 text-sm md:text-base">Diagnoses, pharmacy-tracked prescriptions, labs, and insurance billing.</p>
          </div>
          <div className="relative w-full lg:w-72">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/60 z-10 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${activeTab}...`}
              className="w-full h-11 mac-surface rounded-full pl-11 pr-4 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-accent"
            />
          </div>
        </header>

        {/* macOS Segmented Tab Bar */}
        <div className="flex gap-1.5 p-1.5 mac-surface rounded-2xl w-fit max-w-full overflow-x-auto sidebar-no-scroll">
          {TABS.map(tab => {
            const Icon = tab.icon;
            const count = tab.key === 'records' ? records.length : tab.key === 'prescriptions' ? prescriptions.length : tab.key === 'labs' ? labs.length : invoices.length;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => switchTab(tab.key)}
                className={cn(
                  'relative flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors',
                  active ? 'text-neutral-950' : 'text-white/60 hover:text-white'
                )}
              >
                {active && (
                  <motion.span
                    layoutId="records-tab-pill"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    className="absolute inset-0 bg-white rounded-xl"
                  />
                )}
                <Icon className="w-4 h-4 relative z-10" />
                <span className="relative z-10">{tab.label}</span>
                <span className={cn(
                  'relative z-10 text-xs px-1.5 py-0.5 rounded-full tabular-nums',
                  active ? 'bg-neutral-950/15 text-neutral-950' : 'bg-white/10 text-white/65'
                )}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Billing Summary Row */}
        {activeTab === 'billing' && !isLoading && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="mac-surface rounded-[2rem] p-6">
              <p className="text-xs text-white/55 mb-1">Total Charges</p>
              <p className="text-3xl font-display font-medium tabular-nums text-white">{formatINR(totalCharges, { decimals: 2 })}</p>
              <p className="text-xs text-white/45 mt-1">{invoices.length} invoices</p>
            </div>
            <div className="mac-surface rounded-[2rem] p-6">
              <p className="text-xs text-white/55 mb-1">Insurance Covered</p>
              <p className="text-3xl font-display font-medium tabular-nums text-emerald-400">{formatINR(totalInsurance, { decimals: 2 })}</p>
              <p className="text-xs text-white/45 mt-1">{invoices[0]?.insuranceProvider || 'Star Health'}</p>
            </div>
            <div className="mac-surface rounded-[2rem] p-6">
              <p className="text-xs text-white/55 mb-1">Balance Due</p>
              <p className={cn('text-3xl font-display font-medium tabular-nums', balanceDue > 0 ? 'text-amber-300' : 'text-emerald-400')}>
                {formatINR(balanceDue, { decimals: 2 })}
              </p>
              <p className="text-xs text-white/45 mt-1">{balanceDue > 0 ? 'Pending payment' : 'All settled'}</p>
            </div>
          </div>
        )}

        {/* Main Frosted Glass Window */}
        <div className="group mac-surface rounded-[2.25rem] p-6 md:p-9 space-y-4">
          <div className="flex items-center justify-between pb-4 border-b border-white/10">
            <MacWindowDots label={`vault / ${activeTab}`} />
            <span className="text-xs font-mono text-white/40 tabular-nums">
              {activeTab === 'records' ? filteredRecords.length : activeTab === 'prescriptions' ? filteredMeds.length : activeTab === 'labs' ? filteredLabs.length : filteredInvoices.length} items
            </span>
          </div>

          {isLoading ? (
            <div className="py-20 flex flex-col items-center justify-center text-white/55 gap-3">
              <Loader2 className="w-7 h-7 animate-spin text-accent" />
              <p className="text-sm">Loading your health vault…</p>
            </div>
          ) : (
            <>
              {activeTab === 'records' && (
                <div>
                  {filteredRecords.map((rec, idx) => (
                    <EditorialListRow
                      key={rec.id}
                      index={idx}
                      title={rec.title}
                      subtitle={rec.description || `${rec.type} · ${rec.doctor}`}
                      meta={rec.date}
                      badge={rec.type}
                      badgeClass="bg-teal-500/15 text-teal-300"
                      onClick={() => setExplainItem({ kind: 'lab', title: rec.title, details: rec.description })}
                      delay={idx * 0.04}
                    />
                  ))}
                  {filteredRecords.length === 0 && (
                    <div className="py-16 text-center text-white/50 text-sm">No medical records found.</div>
                  )}
                </div>
              )}

              {activeTab === 'prescriptions' && (
                <div>
                  {filteredMeds.map((med, idx) => (
                    <EditorialListRow
                      key={med.id}
                      index={idx}
                      title={med.medicine}
                      subtitle={`${med.dosage} · ${med.frequency} · ${med.doctor?.name || ''}`}
                      onClick={() => setSelectedRx(med)}
                      delay={idx * 0.04}
                      action={
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusPill
                            label={med.pharmacyStatus === 'Dispensed' ? 'Dispensed' : 'Pending Pharmacy'}
                            tone={med.pharmacyStatus === 'Dispensed' ? 'emerald' : 'amber'}
                          />
                          <Button
                            size="sm"
                            variant="outline"
                            className="rounded-full gap-1.5 border-accent/35 text-teal-300 hover:bg-accent/15 h-8 px-3"
                            onClick={() => setExplainItem({ kind: 'medication', title: med.medicine, details: `${med.dosage}, ${med.frequency}. ${med.instructions}` })}
                          >
                            <Sparkles className="w-3 h-3" /> Explain
                          </Button>
                          {med.status === 'Active' && (
                            <Button
                              size="sm"
                              disabled={med.takenToday}
                              onClick={() => handleMarkTaken(med.id)}
                              className={cn('rounded-full h-8 px-3.5 text-xs', med.takenToday && 'bg-emerald-600 text-white')}
                            >
                              {med.takenToday ? 'Taken' : 'Mark Taken'}
                            </Button>
                          )}
                        </div>
                      }
                    />
                  ))}
                  {filteredMeds.length === 0 && (
                    <div className="py-16 text-center text-white/50 text-sm">No prescriptions found.</div>
                  )}
                </div>
              )}

              {activeTab === 'labs' && (
                <div>
                  {filteredLabs.map((lab, idx) => (
                    <EditorialListRow
                      key={lab.id}
                      index={idx}
                      title={lab.name}
                      subtitle={`${lab.lab} · ${lab.date}`}
                      delay={idx * 0.04}
                      action={
                        <div className="flex items-center gap-2">
                          <StatusPill
                            label={lab.status}
                            tone={lab.status === 'Normal' ? 'emerald' : lab.status === 'Attention' ? 'amber' : 'muted'}
                          />
                          <Button
                            size="sm"
                            variant="outline"
                            className="rounded-full gap-1.5 border-accent/35 text-teal-300 hover:bg-accent/15 h-8 px-3"
                            onClick={() => setExplainItem({ kind: 'lab', title: lab.name, details: lab.result })}
                          >
                            <Sparkles className="w-3 h-3" /> Explain
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="rounded-full h-8 px-3 border-white/15 text-white/75 hover:text-white"
                            onClick={() => toast.success('Report ready', 'PDF download prepared for your records.')}
                          >
                            <Download className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      }
                    />
                  ))}
                  {filteredLabs.length === 0 && (
                    <div className="py-16 text-center text-white/50 text-sm">No lab reports found.</div>
                  )}
                </div>
              )}

              {activeTab === 'billing' && (
                <div>
                  {filteredInvoices.map((inv, idx) => (
                    <EditorialListRow
                      key={inv.id}
                      index={inv.invoiceNumber.replace('INV-', '#')}
                      title={inv.title}
                      subtitle={`${inv.provider} · ${inv.displayDate}`}
                      meta={<span className="tabular-nums font-semibold text-white">{formatINR(inv.patientDue, { decimals: 2 })} due</span>}
                      onClick={() => setSelectedInvoice(inv)}
                      delay={idx * 0.04}
                      action={
                        <StatusPill
                          label={inv.status}
                          tone={inv.status === 'Paid' ? 'emerald' : 'amber'}
                        />
                      }
                    />
                  ))}
                  {filteredInvoices.length === 0 && (
                    <div className="py-16 text-center text-white/50 text-sm">No invoices found.</div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* AI Explainer Modal */}
        <AiExplainerModal item={explainItem} onClose={() => setExplainItem(null)} />

        {/* Slide-Over Prescription Accountability Drawer */}
        <SlideDrawer
          isOpen={!!selectedRx}
          onClose={() => setSelectedRx(null)}
          windowLabel="pharmacy / accountability"
          title={selectedRx?.medicine || 'Prescription'}
          subtitle={selectedRx ? `${selectedRx.dosage} · ${selectedRx.frequency}` : ''}
        >
          {selectedRx && (
            <>
              <div className="flex items-center justify-between p-4 rounded-2xl bg-white/[0.04] border border-white/[0.08]">
                <span className="text-xs text-white/55">Pharmacy Status</span>
                <StatusPill
                  label={selectedRx.pharmacyStatus === 'Dispensed' ? 'Dispensed' : 'Pending Pickup'}
                  tone={selectedRx.pharmacyStatus === 'Dispensed' ? 'emerald' : 'amber'}
                />
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/[0.08]">
                  <p className="text-xs text-white/50 mb-1">Quantity</p>
                  <p className="font-semibold tabular-nums">{selectedRx.dispensedQty ? `${selectedRx.dispensedQty} units` : 'Pending'}</p>
                </div>
                <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/[0.08]">
                  <p className="text-xs text-white/50 mb-1">Batch #</p>
                  <p className="font-mono text-xs">{selectedRx.batchNumber || '—'}</p>
                </div>
                <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/[0.08] col-span-2">
                  <p className="text-xs text-white/50 mb-1">Prescribed By</p>
                  <p className="font-medium">{selectedRx.doctor?.name} · {selectedRx.startDate}</p>
                </div>
                {selectedRx.dispensedAt && (
                  <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 col-span-2">
                    <p className="text-xs text-emerald-400 font-semibold mb-1 inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Dispensed & Verified
                    </p>
                    <p className="text-xs text-white/80 tabular-nums">
                      Collected on {new Date(selectedRx.dispensedAt).toLocaleString()}
                    </p>
                  </div>
                )}
              </div>

              {selectedRx.instructions && (
                <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/[0.08]">
                  <p className="text-xs text-white/50 mb-1">Instructions</p>
                  <p className="text-sm text-white/85 leading-relaxed">{selectedRx.instructions}</p>
                </div>
              )}

              <QrVerificationCard
                code={`RX-${selectedRx.id}`}
                subtitle="Scan to verify live pharmacy dispense status"
              />
            </>
          )}
        </SlideDrawer>

        {/* Slide-Over Invoice & Insurance Receipt Drawer */}
        <SlideDrawer
          isOpen={!!selectedInvoice}
          onClose={() => setSelectedInvoice(null)}
          windowLabel={`billing / ${selectedInvoice?.invoiceNumber || 'receipt'}`}
          title={selectedInvoice?.title || 'Invoice'}
          subtitle={selectedInvoice ? `${selectedInvoice.provider} · ${selectedInvoice.displayDate}` : ''}
          footer={
            selectedInvoice && (
              <div className="flex gap-3">
                <Button variant="outline" className="rounded-xl gap-2 border-white/15" onClick={() => window.print()}>
                  <Printer className="w-4 h-4" /> Print
                </Button>
                {selectedInvoice.status === 'Pending' ? (
                  <Button
                    className="flex-1 rounded-xl"
                    disabled={paying}
                    onClick={() => handlePayInvoice(selectedInvoice)}
                  >
                    {paying ? 'Processing...' : `Pay ${formatINR(selectedInvoice.patientDue, { decimals: 2 })} Now`}
                  </Button>
                ) : (
                  <div className="flex-1 flex items-center justify-center gap-2 text-sm text-emerald-400 font-medium">
                    <CheckCircle2 className="w-4 h-4" /> Paid in full
                  </div>
                )}
              </div>
            )
          }
        >
          {selectedInvoice && (
            <>
              <div className="flex items-center justify-between p-4 rounded-2xl bg-white/[0.04] border border-white/[0.08]">
                <div>
                  <p className="text-xs text-white/50">Invoice Number</p>
                  <p className="font-mono text-sm text-white">{selectedInvoice.invoiceNumber}</p>
                </div>
                <StatusPill label={selectedInvoice.status} tone={selectedInvoice.status === 'Paid' ? 'emerald' : 'amber'} />
              </div>

              <div className="space-y-2.5">
                <p className="text-xs uppercase tracking-wider text-white/45 font-semibold">Line Items</p>
                {(selectedInvoice.items || []).map((item, i) => (
                  <div key={i} className="flex justify-between items-center py-2.5 border-b border-white/[0.08] text-sm">
                    <span className="text-white/85">{item.label}</span>
                    <span className="font-mono tabular-nums">{formatINR(item.amount, { decimals: 2 })}</span>
                  </div>
                ))}
              </div>

              <div className="p-5 rounded-2xl bg-white/[0.04] border border-white/[0.08] space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-white/55">Total Bill</span>
                  <span className="font-medium tabular-nums">{formatINR(selectedInvoice.totalAmount, { decimals: 2 })}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/55">Insurance ({selectedInvoice.insuranceProvider})</span>
                  <span className="text-emerald-400 font-medium tabular-nums">-{formatINR(selectedInvoice.insuranceCovered, { decimals: 2 })}</span>
                </div>
                <div className="pt-2.5 border-t border-white/10 flex justify-between text-base">
                  <span className="font-medium">Patient Share</span>
                  <span className="font-display font-semibold tabular-nums">{formatINR(selectedInvoice.patientDue, { decimals: 2 })}</span>
                </div>
              </div>

              <p className="text-xs text-white/45 font-mono">
                Policy: {selectedInvoice.insuranceNumber}
              </p>

              <QrVerificationCard
                code={selectedInvoice.invoiceNumber}
                subtitle="Scan to verify paid / pending invoice status"
              />
            </>
          )}
        </SlideDrawer>
      </div>
    </PageTransition>
  );
}
