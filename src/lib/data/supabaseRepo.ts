import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';

import type { Invoice, InvoiceWithItems, Product, Repo, Store, Supplier } from './types';

function check<T>(result: { data: T | null; error: PostgrestError | null }): T {
  if (result.error) throw new Error(friendlyDbError(result.error));
  return result.data as T;
}

function friendlyDbError(error: PostgrestError): string {
  if (error.code === '23503') return 'No se puede borrar: está siendo usado en otros registros.';
  if (error.code === '42501' || error.message.includes('JWT')) {
    return 'Tu sesión no tiene permiso. Cierra sesión y vuelve a entrar.';
  }
  return error.message;
}

/** Datos en Supabase. El dueño (`owner_id`) lo pone la base de datos a partir del JWT. */
export function createSupabaseRepo(db: SupabaseClient): Repo {
  return {
    async getStore() {
      return check(await db.from('stores').select('*').maybeSingle<Store>());
    },
    async saveStore(input) {
      return check(await db.from('stores').upsert(input, { onConflict: 'owner_id' }).select().single<Store>());
    },

    async listSuppliers() {
      return check(await db.from('suppliers').select('*').order('name').returns<Supplier[]>());
    },
    async saveSupplier(input, id) {
      const query = id ? db.from('suppliers').update(input).eq('id', id) : db.from('suppliers').insert(input);
      return check(await query.select().single<Supplier>());
    },
    async deleteSupplier(id) {
      check(await db.from('suppliers').delete().eq('id', id));
    },

    async listProducts() {
      return check(await db.from('products').select('*').order('name').returns<Product[]>());
    },
    async saveProduct(input, id) {
      const query = id ? db.from('products').update(input).eq('id', id) : db.from('products').insert(input);
      return check(await query.select().single<Product>());
    },
    async deleteProduct(id) {
      check(await db.from('products').delete().eq('id', id));
    },

    async listInvoices() {
      return check(
        await db.from('invoices').select('*').order('created_at', { ascending: false }).limit(500).returns<Invoice[]>(),
      );
    },
    async getInvoice(id) {
      return check(
        await db.from('invoices').select('*, items:invoice_items(*)').eq('id', id).maybeSingle<InvoiceWithItems>(),
      );
    },
    async createInvoice(input) {
      // La función SQL calcula totales, numera la factura y descuenta el inventario en una sola transacción.
      return check(
        await db
          .rpc('create_invoice', {
            p_customer_name: input.customer_name,
            p_customer_doc: input.customer_doc,
            p_payment_method: input.payment_method,
            p_items: input.items,
          })
          .single<Invoice>(),
      );
    },
    async voidInvoice(id) {
      check(await db.rpc('void_invoice', { p_invoice_id: id }));
    },
  };
}
