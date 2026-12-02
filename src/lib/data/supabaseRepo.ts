import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';

import type { Invoice, InvoiceWithItems, Product, Profile, Repo, Store, Supplier } from './types';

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

// Tipos permitidos en el bucket "avatars" (ver supabase/schema.sql).
const AVATAR_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/**
 * Datos en Supabase. El dueño (`owner_id` / `id` del perfil) lo pone la base de datos
 * a partir del `sub` del JWT; `userId` es ese mismo `sub` (carpeta de la foto en Storage).
 */
export function createSupabaseRepo(db: SupabaseClient, userId: string): Repo {
  const getProfile = async () => check(await db.from('profiles').select('*').maybeSingle<Profile>());

  return {
    async syncProfile(input) {
      const existing = await getProfile();
      if (!existing) {
        return check(await db.from('profiles').insert(input).select().single<Profile>());
      }
      // El nombre solo se copia si el perfil no tiene uno (el usuario puede haberlo editado).
      const patch = {
        email: input.email,
        provider: input.provider,
        provider_avatar_url: input.provider_avatar_url,
        ...(existing.full_name ? {} : { full_name: input.full_name }),
      };
      return check(await db.from('profiles').update(patch).eq('id', existing.id).select().single<Profile>());
    },
    async updateProfile(patch) {
      // upsert: si por algún motivo el perfil aún no existe, lo crea con estos datos.
      return check(
        await db.from('profiles').upsert({ id: userId, ...patch }, { onConflict: 'id' }).select().single<Profile>(),
      );
    },
    async uploadAvatar({ base64, mimeType }) {
      const ext = AVATAR_EXTENSIONS[mimeType];
      if (!ext) throw new Error('Usa una foto JPG, PNG o WebP.');
      const path = `${userId}/avatar.${ext}`;
      const { error } = await db.storage
        .from('avatars')
        .upload(path, base64ToBytes(base64), { contentType: mimeType, upsert: true });
      if (error) {
        const tooBig = /size|large|exceed/i.test(error.message);
        throw new Error(tooBig ? 'La foto pesa más de 2 MB. Elige una más liviana.' : `No se pudo subir la foto: ${error.message}`);
      }
      const { data } = db.storage.from('avatars').getPublicUrl(path);
      // El nombre del archivo no cambia: el parámetro evita que se vea la foto anterior en caché.
      return `${data.publicUrl}?v=${Date.now()}`;
    },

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
