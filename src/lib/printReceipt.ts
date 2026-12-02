import type { InvoiceWithItems, Store } from './data/types';
import { PAYMENT_LABELS, dateTime, invoiceCode, money, qty } from './format';

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Solo web: abre una ventana con el recibo en formato tirilla (80 mm) y lanza la impresión.
 * Sirve para impresoras térmicas o para guardar como PDF desde el navegador.
 */
export function printReceipt(invoice: InvoiceWithItems, store: Store | null): boolean {
  if (typeof window === 'undefined') return false;
  const win = window.open('', '_blank', 'width=420,height=640');
  if (!win) return false;

  const voided = invoice.status === 'anulada';
  const lines = invoice.items
    .map(
      (it) => `<tr><td>${escape(qty(it.quantity))} x ${escape(it.product_name)}${it.tax_rate ? ` <small>IVA ${it.tax_rate}%</small>` : ''}</td><td class="r">${escape(money(it.line_total))}</td></tr>`,
    )
    .join('');

  win.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8" />
<title>${escape(invoiceCode(invoice.number))}</title>
<style>
  @page { size: 80mm auto; margin: 4mm; }
  * { box-sizing: border-box; }
  body { font: 13px/1.4 ui-monospace, Menlo, Consolas, monospace; color: #000; margin: 0 auto; width: 72mm; }
  h1 { font-size: 16px; text-align: center; margin: 0; }
  .c { text-align: center; } .r { text-align: right; white-space: nowrap; }
  hr { border: 0; border-top: 1px dashed #000; margin: 8px 0; }
  table { width: 100%; border-collapse: collapse; } td { vertical-align: top; padding: 2px 0; }
  .total td { font-size: 16px; font-weight: 700; }
  .void { text-align: center; font-weight: 700; border: 2px solid #000; padding: 4px; margin-top: 8px; }
</style></head><body>
  <h1>${escape(store?.name ?? 'Tienda Factus')}</h1>
  ${store?.nit ? `<div class="c">NIT ${escape(store.nit)}</div>` : ''}
  ${store?.address ? `<div class="c">${escape(store.address)}</div>` : ''}
  ${store?.phone ? `<div class="c">Tel. ${escape(store.phone)}</div>` : ''}
  <hr />
  <div><b>${escape(invoiceCode(invoice.number))}</b> · ${escape(dateTime(invoice.created_at))}</div>
  <div>Cliente: ${escape(invoice.customer_name)}${invoice.customer_doc ? ` (${escape(invoice.customer_doc)})` : ''}</div>
  <hr />
  <table>${lines}</table>
  <hr />
  <table>
    <tr><td>Base</td><td class="r">${escape(money(invoice.subtotal))}</td></tr>
    <tr><td>IVA</td><td class="r">${escape(money(invoice.tax))}</td></tr>
    <tr class="total"><td>TOTAL</td><td class="r">${escape(money(invoice.total))}</td></tr>
  </table>
  <div>Pago: ${escape(PAYMENT_LABELS[invoice.payment_method])}</div>
  ${voided ? '<div class="void">FACTURA ANULADA</div>' : '<hr /><div class="c">¡Gracias por su compra!</div>'}
  <script>window.onload = function () { window.focus(); window.print(); };</script>
</body></html>`);
  win.document.close();
  return true;
}
