import { http } from './http';
import { publishEvent } from '../lib/realtime';

function formatDisplayDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).split('T')[0];
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function hydrateInvoice(inv) {
  let items = [];
  try {
    const parsed = inv.itemsJson ? JSON.parse(inv.itemsJson) : [];
    items = Array.isArray(parsed)
      ? parsed.map((it) => ({
          label: `${it.name || it.label || 'Item'} × ${it.qty || 1}`,
          amount: Number(it.unitPrice || it.amount || 0) * Number(it.qty || 1),
        }))
      : [];
  } catch {
    items = [];
  }
  const totalAmount = Number(inv.totalInr ?? inv.totalAmount ?? 0);
  const insuranceCovered = Number(inv.insuranceCoveredInr ?? inv.insuranceCovered ?? 0);
  const patientDue = Number(inv.patientPayableInr ?? Math.max(0, totalAmount - insuranceCovered));
  const paid = String(inv.status || '').toUpperCase() === 'PAID';

  return {
    id: String(inv.id),
    invoiceNumber: inv.verificationCode || `INV-${inv.id}`,
    verificationCode: inv.verificationCode,
    patientId: String(inv.patientId),
    title: items[0]?.label ? `Pharmacy: ${items[0].label}` : 'Hospital Billing Invoice',
    provider: 'CarePulse Pharmacy',
    date: String(inv.createdAt || '').split('T')[0],
    displayDate: formatDisplayDate(inv.createdAt),
    totalAmount,
    insuranceCovered,
    patientDue,
    insuranceProvider: 'CarePulse Health Shield',
    insuranceNumber: 'CP-INS-70',
    status: paid ? 'Paid' : 'Pending',
    items,
  };
}

export const billingService = {
  async getPatientInvoices() {
    const list = await http.get('/invoices');
    return Array.isArray(list) ? list.map(hydrateInvoice) : [];
  },

  async getAllInvoices() {
    const list = await http.get('/invoices');
    return Array.isArray(list) ? list.map(hydrateInvoice) : [];
  },

  async payInvoice(id) {
    const updated = await http.patch(`/invoices/${id}/pay`);
    const hydrated = hydrateInvoice(updated);
    publishEvent('INVOICE_PAID', { invoiceId: updated.id, invoiceNumber: hydrated.invoiceNumber });
    return hydrated;
  },
};
