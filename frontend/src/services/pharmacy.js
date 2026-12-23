import { http } from './http';
import { publishEvent } from '../lib/realtime';

function hydrateOrder(o) {
  const dispensed = String(o.status || '').toUpperCase() === 'DISPENSED';
  return {
    id: o.id,
    prescriptionId: o.prescriptionId,
    status: dispensed ? 'Dispensed' : 'Pending',
    batchNumber: o.batchNumber || '',
    quantity: o.quantity || 30,
    unitPrice: Number(o.unitPriceInr ?? o.unitPrice ?? 12),
    dispensedAt: o.dispensedAt || null,
    dispensedBy: dispensed ? 'CarePulse Pharmacy Desk' : '',
    medicine: o.medicine || 'Medication',
    dosage: o.dosage || '',
    verificationCode: o.verificationCode || `RX-${o.prescriptionId}`,
    patientName: o.patientName || 'Patient',
    doctorName: o.doctorName || 'Doctor',
    createdAt: o.dispensedAt || new Date().toISOString(),
  };
}

export const pharmacyService = {
  async getOrders() {
    const list = await http.get('/pharmacy/orders');
    return Array.isArray(list)
      ? list.map(hydrateOrder).sort((a, b) => {
          if (a.status !== b.status) return a.status === 'Pending' ? -1 : 1;
          return b.id - a.id;
        })
      : [];
  },

  async dispenseOrder(orderId, { quantity = 30, batchNumber = '', unitPrice = 12 } = {}) {
    const res = await http.post(`/pharmacy/orders/${orderId}/dispense`, {
      quantity: Math.max(1, Number(quantity) || 30),
      batchNumber: (batchNumber || '').trim(),
      unitPriceInr: Math.max(1, Number(unitPrice) || 12),
    });
    const order = hydrateOrder(res.order || {});
    publishEvent('PHARMACY_DISPENSED', { orderId, prescriptionId: order.prescriptionId });
    return order;
  },
};
