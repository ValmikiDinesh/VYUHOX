import crypto from 'crypto';
import { Invoice } from '../../models/Invoice.js';
import { Workspace } from '../../models/Workspace.js';

export class InvoiceService {
  static generateInvoiceNumber() {
    const now = new Date();
    const ym = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
    const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
    return `INV-${ym}-${rand}`;
  }

  /**
   * Idempotently creates a PAID Invoice linked to a settled PaymentOrder.
   */
  static async createPaidInvoice({
    workspaceId,
    subscriptionId = null,
    orderId = null,
    paymentEventId = null,
    currency,
    subtotal,
    discountCode = '',
    discountAmount = 0,
    taxLabel = 'GST',
    taxRatePercent = 0,
    taxAmount = 0,
    totalAmount,
    description = 'VYUHOX Subscription',
    session = null,
  }) {
    if (orderId) {
      const existing = await Invoice.findOne({ orderId }).session(session);
      if (existing) return existing;
    }

    const ws = await Workspace.findById(workspaceId).session(session).lean();
    const invoiceNumber = this.generateInvoiceNumber();
    const now = new Date();

    const doc = {
      invoiceNumber,
      workspaceId,
      subscriptionId,
      orderId,
      paymentEventId,
      currency: (currency || ws?.currency || 'INR').toUpperCase(),
      subtotal: Math.round(Number(subtotal || 0) * 100) / 100,
      discountCode,
      discountAmount: Math.round(Number(discountAmount || 0) * 100) / 100,
      taxLabel,
      taxRatePercent: Number(taxRatePercent || 0),
      taxAmount: Math.round(Number(taxAmount || 0) * 100) / 100,
      totalAmount: Math.round(Number(totalAmount || 0) * 100) / 100,
      status: 'PAID',
      lineItems: [
        {
          description,
          quantity: 1,
          unitPrice: Math.round(Number(subtotal || 0) * 100) / 100,
          amount: Math.round(Number(subtotal || 0) * 100) / 100,
        },
      ],
      billingDetails: {
        companyName: ws?.name || '',
        email: ws?.ownerEmail || '',
        country: ws?.billingCountry || ws?.baseCountry || 'IN',
        gstin: ws?.gstin || '',
      },
      issuedAt: now,
      paidAt: now,
    };

    const [created] = await Invoice.create([doc], { session });
    return created;
  }
}

export default InvoiceService;
