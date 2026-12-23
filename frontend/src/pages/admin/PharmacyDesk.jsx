import { useEffect, useState } from 'react';
import { Search, CheckCircle2, Loader2, Pill, PackageCheck } from 'lucide-react';
import { motion } from 'framer-motion';
import { pharmacyService } from '../../services/pharmacy';
import { useRealtimeEvents } from '../../lib/realtime';
import { PageTransition } from '../../components/ui/page-transition';
import { EditorialListRow, MacWindowDots } from '../../components/ui/mac-row';
import { StatusPill } from '../../components/ui/status-pill';
import { SlideDrawer } from '../../components/ui/slide-drawer';
import { Button } from '../../components/ui/button';
import { toast } from '../../components/ui/toast-store';
import { cn, formatINR } from '../../lib/utils';

export default function PharmacyDesk() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('Pending');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [dispensing, setDispensing] = useState(false);

  const [form, setForm] = useState({
    quantity: 30,
    batchNumber: '',
    unitPrice: 12,
    notes: '',
  });

  const loadOrders = async () => {
    setLoading(true);
    try {
      const data = await pharmacyService.getOrders();
      setOrders(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  useRealtimeEvents(['PHARMACY_DISPENSED', 'PRESCRIPTION_CREATED'], () => {
    pharmacyService.getOrders().then(setOrders);
  });

  const openOrder = (order) => {
    setSelected(order);
    setForm({
      quantity: order.quantity || 30,
      batchNumber: order.batchNumber || `CP-${Math.floor(2500 + Math.random() * 500)}`,
      unitPrice: order.unitPrice || 12,
      notes: order.notes || 'Verified against prescription and counseled patient.',
    });
  };

  const handleDispense = async () => {
    if (!selected) return;
    setDispensing(true);
    try {
      const updated = await pharmacyService.dispenseOrder(selected.id, form);
      setOrders(prev => prev.map(o => o.id === updated.id ? updated : o));
      setSelected(updated);
      toast.success(
        `${updated.medicine} dispensed`,
        'Updated Patient, Doctor, Billing invoice, and notifications.'
      );
    } catch (err) {
      toast.error(err?.message || 'Unable to dispense order');
    } finally {
      setDispensing(false);
    }
  };

  const q = search.trim().toLowerCase();
  const filtered = orders.filter(o => {
    const matchFilter = filter === 'All' || o.status === filter;
    const matchSearch = !q || o.patientName.toLowerCase().includes(q) || o.medicine.toLowerCase().includes(q) || o.doctorName.toLowerCase().includes(q);
    return matchFilter && matchSearch;
  });

  const pendingCount = orders.filter(o => o.status === 'Pending').length;
  const dispensedCount = orders.filter(o => o.status === 'Dispensed').length;
  const estimatedBill = Math.round(Number(form.quantity || 0) * Number(form.unitPrice || 0) * 100) / 100;

  return (
    <PageTransition>
      <div className="px-6 md:px-10 lg:px-14 py-10 max-w-6xl space-y-8">
        <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-400 mb-2">Pharmacy Accountability</p>
            <h1 className="text-4xl md:text-6xl font-display font-medium tracking-tight mb-2">Dispense Desk</h1>
            <p className="text-white/55 text-sm md:text-base">
              Every prescribed medication flows here. Marking it dispensed syncs live to both the Patient and Doctor portals and creates an invoice.
            </p>
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/60 z-10 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search patient or medicine..."
              className="w-full h-11 mac-surface rounded-full pl-11 pr-4 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-accent"
            />
          </div>
        </header>

        {/* Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div className="mac-surface rounded-[2rem] p-6">
            <p className="text-xs text-white/55 mb-1">Awaiting Pickup</p>
            <p className="text-4xl font-display font-medium tabular-nums text-amber-300">{pendingCount}</p>
            <p className="text-xs text-white/45 mt-1">Pending verification</p>
          </div>
          <div className="mac-surface rounded-[2rem] p-6">
            <p className="text-xs text-white/55 mb-1">Dispensed</p>
            <p className="text-4xl font-display font-medium tabular-nums text-emerald-400">{dispensedCount}</p>
            <p className="text-xs text-white/45 mt-1">Synced to patient & doctor</p>
          </div>
          <div className="mac-surface rounded-[2rem] p-6">
            <p className="text-xs text-white/55 mb-1">Total Orders</p>
            <p className="text-4xl font-display font-medium tabular-nums text-white">{orders.length}</p>
            <p className="text-xs text-teal-400 mt-1 inline-flex items-center gap-1"><Pill className="w-3 h-3" /> Closed-loop tracked</p>
          </div>
        </div>

        {/* Segmented Filter */}
        <div className="flex gap-1.5 p-1.5 mac-surface rounded-2xl w-fit max-w-full overflow-x-auto sidebar-no-scroll">
          {['Pending', 'Dispensed', 'All'].map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                'relative px-4 py-2 rounded-xl text-sm font-medium transition-colors',
                filter === f ? 'text-neutral-950' : 'text-white/60 hover:text-white'
              )}
            >
              {filter === f && (
                <motion.span
                  layoutId="pharmacy-filter-pill"
                  transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                  className="absolute inset-0 bg-white rounded-xl"
                />
              )}
              <span className="relative z-10">{f}</span>
            </button>
          ))}
        </div>

        {/* Orders Window */}
        <div className="group mac-surface rounded-[2.25rem] p-6 md:p-9 space-y-4">
          <div className="flex items-center justify-between pb-4 border-b border-white/10">
            <MacWindowDots label={`pharmacy / ${filter.toLowerCase()}`} />
            <span className="text-xs font-mono text-white/45 tabular-nums">{filtered.length} orders</span>
          </div>

          {loading ? (
            <div className="py-20 flex justify-center">
              <Loader2 className="w-7 h-7 animate-spin text-accent" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center text-white/50 text-sm">No pharmacy orders in this view.</div>
          ) : (
            <div>
              {filtered.map((order, idx) => (
                <EditorialListRow
                  key={order.id}
                  index={idx}
                  title={`${order.medicine} ${order.dosage}`}
                  subtitle={`${order.patientName} · Prescribed by ${order.doctorName}`}
                  meta={order.quantity ? `Qty ${order.quantity} · ${order.batchNumber}` : order.frequency}
                  onClick={() => openOrder(order)}
                  delay={idx * 0.04}
                  action={
                    <StatusPill
                      label={order.status}
                      tone={order.status === 'Dispensed' ? 'emerald' : 'amber'}
                      pulse={order.status === 'Pending'}
                    />
                  }
                />
              ))}
            </div>
          )}
        </div>

        {/* Slide-over Dispense Drawer */}
        <SlideDrawer
          isOpen={!!selected}
          onClose={() => setSelected(null)}
          windowLabel={`pharmacy / order-${selected?.id || ''}`}
          title={selected ? `${selected.medicine} ${selected.dosage}` : ''}
          subtitle={selected ? `${selected.patientName} · ${selected.doctorName}` : ''}
          footer={
            selected && (
              selected.status === 'Pending' ? (
                <Button
                  className="w-full h-12 rounded-xl gap-2"
                  disabled={dispensing}
                  onClick={handleDispense}
                >
                  <PackageCheck className="w-4 h-4" />
                  {dispensing ? 'Syncing portals...' : `Mark Dispensed & Bill ${formatINR(estimatedBill, { decimals: 2 })}`}
                </Button>
              ) : (
                <div className="flex items-center justify-center gap-2 text-sm text-emerald-400 font-medium">
                  <CheckCircle2 className="w-4 h-4" /> Dispensed & synced to Patient & Doctor
                </div>
              )
            )
          }
        >
          {selected && (
            <>
              <div className="flex items-center justify-between p-4 rounded-2xl bg-white/[0.04] border border-white/[0.08]">
                <span className="text-xs text-white/55">Status</span>
                <StatusPill label={selected.status} tone={selected.status === 'Dispensed' ? 'emerald' : 'amber'} />
              </div>

              <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/[0.08] text-sm space-y-1">
                <p className="text-xs text-white/50">Prescription Directions</p>
                <p>{selected.frequency} · {selected.duration}</p>
                {selected.instructions && <p className="text-xs text-white/60 pt-1">{selected.instructions}</p>}
              </div>

              {selected.status === 'Pending' ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-white/70">Quantity (units)</label>
                      <input
                        type="number"
                        min="1"
                        value={form.quantity}
                        onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                        className="w-full h-11 bg-background border border-white/15 rounded-xl px-3 text-sm tabular-nums focus:outline-none focus:border-accent"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-white/70">Unit Price (₹)</label>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={form.unitPrice}
                        onChange={(e) => setForm({ ...form, unitPrice: e.target.value })}
                        className="w-full h-11 bg-background border border-white/15 rounded-xl px-3 text-sm tabular-nums focus:outline-none focus:border-accent"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-white/70">Batch Number</label>
                    <input
                      type="text"
                      value={form.batchNumber}
                      onChange={(e) => setForm({ ...form, batchNumber: e.target.value })}
                      className="w-full h-11 bg-background border border-white/15 rounded-xl px-3 text-sm font-mono focus:outline-none focus:border-accent"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-white/70">Pharmacist Notes</label>
                    <textarea
                      value={form.notes}
                      onChange={(e) => setForm({ ...form, notes: e.target.value })}
                      className="w-full h-24 bg-background border border-white/15 rounded-xl p-3 text-sm resize-none focus:outline-none focus:border-accent"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/[0.08]">
                    <p className="text-xs text-white/50 mb-1">Quantity Dispensed</p>
                    <p className="font-semibold tabular-nums">{selected.quantity} units</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/[0.08]">
                    <p className="text-xs text-white/50 mb-1">Batch #</p>
                    <p className="font-mono text-xs">{selected.batchNumber}</p>
                  </div>
                  {selected.dispensedAt && (
                    <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 col-span-2">
                      <p className="text-xs text-emerald-400 font-medium">Dispensed Timestamp</p>
                      <p className="text-xs text-white/80 mt-0.5 tabular-nums">{new Date(selected.dispensedAt).toLocaleString()}</p>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </SlideDrawer>
      </div>
    </PageTransition>
  );
}
