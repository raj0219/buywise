import type { Collection, Product } from './types';

const COLS = ['Title', 'Store', 'Category', 'Status', 'Price', 'Currency', 'Quantity', 'Shipping', 'Shipping currency', 'Est. tax', 'Tax currency', 'Collection', 'Favourite', 'URL', 'Notes', 'Added', 'Purchased at', 'Paid', 'Paid currency'];
const esc = (v: unknown) => { const s = v == null ? '' : String(v); return /[",\n\r]/.test(s) || /^[=+\-@]/.test(s) ? `"${(/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""')}"` : s; };

export function toCsv(products: Product[], cols: Collection[]): string {
  const name = new Map(cols.map((c) => [c.id, c.title]));
  const rows = products.map((p) => [p.title, p.store_name, p.category, p.status, p.original_price, p.original_currency, p.quantity, p.shipping_cost, p.shipping_currency, p.estimated_tax, p.tax_currency, p.collection_id ? name.get(p.collection_id) : '', p.is_favourite ? 'yes' : 'no', p.product_url, p.notes, p.created_at, p.purchased_at, p.purchase_price, p.purchase_currency]);
  return '﻿' + [COLS, ...rows].map((r) => r.map(esc).join(',')).join('\r\n');
}

export function download(name: string, data: Blob) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export async function toPdf(products: Product[], cols: Collection[], owner: string): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 48;
  let y = M;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(22); doc.text('buywise.', M, y); y += 20;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(119, 120, 110);
  doc.text(`Wishlist export for ${owner} · ${new Date().toLocaleDateString()}`, M, y); y += 28;
  doc.setTextColor(23, 25, 20);
  const groups = [...cols.map((c) => ({ title: c.title, items: products.filter((p) => p.collection_id === c.id) })), { title: 'Unsorted', items: products.filter((p) => !p.collection_id) }].filter((g) => g.items.length);
  // Prices are printed in their original currency (no conversion = nothing approximated).
  const priceStr = (p: Product) => (p.original_price && p.original_currency ? `${p.original_currency} ${p.original_price}${p.quantity > 1 ? ` x${p.quantity}` : ''}` : '-');
  for (const g of groups) {
    if (y > H - 100) { doc.addPage(); y = M; }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text(g.title, M, y); y += 8;
    doc.setDrawColor(231, 231, 222); doc.line(M, y, W - M, y); y += 16;
    doc.setFontSize(10);
    for (const p of g.items) {
      if (y > H - 60) { doc.addPage(); y = M; }
      doc.setFont('helvetica', 'normal');
      const title = doc.splitTextToSize(p.title, W - M * 2 - 170);
      doc.text(title, M, y);
      doc.text(priceStr(p), W - M - 90, y, { align: 'right' });
      doc.setTextColor(119, 120, 110);
      doc.text(p.status.replace(/_/g, ' '), W - M, y, { align: 'right' });
      const sub = [p.store_name, p.category].filter(Boolean).join(' · ');
      y += title.length * 12;
      if (sub) { doc.text(sub, M, y); y += 12; }
      doc.setTextColor(23, 25, 20); y += 8;
    }
    y += 10;
  }
  return doc.output('blob');
}
