-- =====================================================================
-- Tienda Factus · Esquema de base de datos para Supabase
-- Ejecuta este archivo completo en: Supabase > SQL Editor > New query
-- (en el proyecto tienda_factus ya está aplicado como migración "caja_clara_schema").
--
-- Autenticación (JWT):
--   * Correo y contraseña -> Supabase Auth. El `sub` del JWT es el id (uuid) del usuario.
--   * Google              -> Clerk. El `sub` del JWT es el id de Clerk (user_xxx).
--     Requiere activar Clerk en Supabase: Authentication > Sign In / Providers >
--     Third-Party Auth > Clerk (ver README).
-- Por eso los dueños se guardan como texto: se llenan con auth.jwt()->>'sub' y RLS
-- solo deja ver y modificar las filas de quien hizo la petición.
-- =====================================================================

-- Id del usuario dueño de la petición (Supabase Auth o Clerk)
create or replace function public.current_owner() returns text
language sql stable
set search_path = ''
as $$ select nullif(auth.jwt()->>'sub', '') $$;

-- Mantiene updated_at al día
create or replace function public.touch_updated_at() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------

-- Perfil del tendero: nombre, correo y foto (sirve para usuarios de Supabase y de Clerk)
create table if not exists public.profiles (
  id                  text primary key default public.current_owner(),
  email               text,
  full_name           text check (full_name is null or char_length(full_name) <= 120),
  avatar_url          text,   -- foto que el usuario sube (Storage, bucket avatars)
  provider_avatar_url text,   -- foto de su cuenta de Google o Apple (viene de Clerk)
  provider            text not null default 'email' check (provider in ('email', 'google', 'apple')),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at before update on public.profiles
for each row execute function public.touch_updated_at();

create table if not exists public.stores (
  owner_id   text primary key default public.current_owner(),
  name       text not null check (char_length(name) between 2 and 120),
  owner_name text,
  nit        text,
  phone      text,
  address    text,
  created_at timestamptz not null default now()
);

create table if not exists public.suppliers (
  id           uuid primary key default gen_random_uuid(),
  owner_id     text not null default public.current_owner(),
  name         text not null check (char_length(name) between 2 and 120),
  nit          text,
  contact_name text,
  phone        text,
  email        text,
  address      text,
  notes        text,
  created_at   timestamptz not null default now()
);
create index if not exists suppliers_owner_idx on public.suppliers(owner_id);

create table if not exists public.products (
  id          uuid primary key default gen_random_uuid(),
  owner_id    text not null default public.current_owner(),
  name        text not null check (char_length(name) between 2 and 160),
  sku         text,
  category    text,
  price       numeric(14,2) not null check (price > 0),       -- precio de venta con IVA incluido
  cost        numeric(14,2) not null default 0 check (cost >= 0),
  stock       numeric(14,3) not null default 0,
  min_stock   numeric(14,3) not null default 0 check (min_stock >= 0),
  tax_rate    numeric(5,2)  not null default 19 check (tax_rate in (0, 5, 19)),
  supplier_id uuid references public.suppliers(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists products_owner_idx on public.products(owner_id);
create index if not exists products_supplier_idx on public.products(supplier_id);

create table if not exists public.invoices (
  id             uuid primary key default gen_random_uuid(),
  owner_id       text not null default public.current_owner(),
  number         integer not null,
  customer_name  text not null default 'Consumidor final',
  customer_doc   text,
  payment_method text not null default 'efectivo'
                 check (payment_method in ('efectivo','nequi','daviplata','tarjeta','transferencia')),
  subtotal       numeric(14,2) not null default 0,
  tax            numeric(14,2) not null default 0,
  total          numeric(14,2) not null default 0,
  status         text not null default 'pagada' check (status in ('pagada','anulada')),
  created_at     timestamptz not null default now(),
  unique (owner_id, number)
);
create index if not exists invoices_owner_created_idx on public.invoices(owner_id, created_at desc);

create table if not exists public.invoice_items (
  id           uuid primary key default gen_random_uuid(),
  owner_id     text not null default public.current_owner(),
  invoice_id   uuid not null references public.invoices(id) on delete cascade,
  product_id   uuid references public.products(id) on delete set null,
  product_name text not null,
  quantity     numeric(14,3) not null check (quantity > 0),
  unit_price   numeric(14,2) not null,
  tax_rate     numeric(5,2)  not null,
  line_total   numeric(14,2) not null
);
create index if not exists invoice_items_invoice_idx on public.invoice_items(invoice_id);
create index if not exists invoice_items_product_idx on public.invoice_items(product_id);

-- ---------------------------------------------------------------------
-- Row Level Security: cada tendero solo ve sus propios datos
-- ---------------------------------------------------------------------
alter table public.profiles      enable row level security;
alter table public.stores        enable row level security;
alter table public.suppliers     enable row level security;
alter table public.products      enable row level security;
alter table public.invoices      enable row level security;
alter table public.invoice_items enable row level security;

drop policy if exists "owner_all" on public.profiles;
create policy "owner_all" on public.profiles for all to authenticated
  using (id = (select public.current_owner()))
  with check (id = (select public.current_owner()));

drop policy if exists "owner_all" on public.stores;
create policy "owner_all" on public.stores for all to authenticated
  using (owner_id = (select public.current_owner()))
  with check (owner_id = (select public.current_owner()));

drop policy if exists "owner_all" on public.suppliers;
create policy "owner_all" on public.suppliers for all to authenticated
  using (owner_id = (select public.current_owner()))
  with check (owner_id = (select public.current_owner()));

drop policy if exists "owner_all" on public.products;
create policy "owner_all" on public.products for all to authenticated
  using (owner_id = (select public.current_owner()))
  with check (owner_id = (select public.current_owner()));

-- Las facturas solo se leen desde la app; se crean y anulan con las funciones de abajo.
drop policy if exists "owner_select" on public.invoices;
create policy "owner_select" on public.invoices for select to authenticated
  using (owner_id = (select public.current_owner()));

drop policy if exists "owner_select" on public.invoice_items;
create policy "owner_select" on public.invoice_items for select to authenticated
  using (owner_id = (select public.current_owner()));

revoke all on public.profiles, public.stores, public.suppliers, public.products,
              public.invoices, public.invoice_items from anon;
revoke insert, update, delete on public.invoices, public.invoice_items from authenticated;

-- Un producto solo puede apuntar a un proveedor del mismo dueño.
create or replace function public.check_product_supplier() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.supplier_id is not null and not exists (
    select 1 from public.suppliers s where s.id = new.supplier_id and s.owner_id = new.owner_id
  ) then
    raise exception 'Proveedor no válido';
  end if;
  return new;
end $$;

drop trigger if exists products_supplier_owner on public.products;
create trigger products_supplier_owner before insert or update of supplier_id, owner_id on public.products
for each row execute function public.check_product_supplier();

-- ---------------------------------------------------------------------
-- create_invoice: numera, calcula IVA y descuenta inventario en una transacción
-- p_items = [{ "product_id": "uuid", "quantity": 2 }, ...]
-- ---------------------------------------------------------------------
create or replace function public.create_invoice(
  p_customer_name  text,
  p_customer_doc   text,
  p_payment_method text,
  p_items          jsonb
) returns public.invoices
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner   text := public.current_owner();
  v_invoice public.invoices;
  v_item    jsonb;
  v_product public.products;
  v_qty     numeric;
  v_line    numeric;
  v_total   numeric := 0;
  v_tax     numeric := 0;
  v_number  integer;
begin
  if v_owner is null then
    raise exception 'No autenticado' using errcode = '42501';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'La factura no tiene productos';
  end if;

  -- Evita que dos facturas simultáneas del mismo tendero tomen el mismo número.
  perform pg_advisory_xact_lock(hashtext('invoice:' || v_owner));
  select coalesce(max(i.number), 0) + 1 into v_number from public.invoices i where i.owner_id = v_owner;

  insert into public.invoices (owner_id, number, customer_name, customer_doc, payment_method)
  values (v_owner, v_number, coalesce(nullif(trim(p_customer_name), ''), 'Consumidor final'),
          nullif(trim(p_customer_doc), ''), coalesce(p_payment_method, 'efectivo'))
  returning * into v_invoice;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item->>'quantity')::numeric;
    if v_qty is null or v_qty <= 0 then
      raise exception 'Cantidad inválida';
    end if;

    select * into v_product from public.products p
     where p.id = (v_item->>'product_id')::uuid and p.owner_id = v_owner
     for update;
    if not found then
      raise exception 'Producto no encontrado';
    end if;
    if v_product.stock < v_qty then
      raise exception 'Stock insuficiente para %', v_product.name;
    end if;

    v_line  := round(v_product.price * v_qty, 2);
    v_total := v_total + v_line;
    v_tax   := v_tax + round(v_line - v_line / (1 + v_product.tax_rate / 100), 2);

    insert into public.invoice_items (owner_id, invoice_id, product_id, product_name, quantity, unit_price, tax_rate, line_total)
    values (v_owner, v_invoice.id, v_product.id, v_product.name, v_qty, v_product.price, v_product.tax_rate, v_line);

    update public.products set stock = stock - v_qty where id = v_product.id;
  end loop;

  update public.invoices
     set subtotal = v_total - v_tax, tax = v_tax, total = v_total
   where id = v_invoice.id
  returning * into v_invoice;

  return v_invoice;
end $$;

-- ---------------------------------------------------------------------
-- void_invoice: anula una factura y devuelve los productos al inventario
-- ---------------------------------------------------------------------
create or replace function public.void_invoice(p_invoice_id uuid) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner  text := public.current_owner();
  v_status text;
begin
  if v_owner is null then
    raise exception 'No autenticado' using errcode = '42501';
  end if;

  select i.status into v_status from public.invoices i
   where i.id = p_invoice_id and i.owner_id = v_owner
   for update;
  if not found then
    raise exception 'Factura no encontrada';
  end if;
  if v_status = 'anulada' then
    return;
  end if;

  update public.products p
     set stock = p.stock + it.quantity
    from public.invoice_items it
   where it.invoice_id = p_invoice_id and it.product_id = p.id and p.owner_id = v_owner;

  update public.invoices set status = 'anulada' where id = p_invoice_id;
end $$;

revoke all on function public.create_invoice(text, text, text, jsonb) from public, anon;
revoke all on function public.void_invoice(uuid) from public, anon;
grant execute on function public.create_invoice(text, text, text, jsonb) to authenticated;
grant execute on function public.void_invoice(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- Storage: fotos de perfil en el bucket "avatars"
-- Cada usuario solo puede escribir en su carpeta: avatars/<sub>/...
-- El bucket es público para poder mostrar la foto con su URL.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatars_select_own" on storage.objects;
create policy "avatars_select_own" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select public.current_owner()));

drop policy if exists "avatars_insert_own" on storage.objects;
create policy "avatars_insert_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select public.current_owner()));

drop policy if exists "avatars_update_own" on storage.objects;
create policy "avatars_update_own" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select public.current_owner()))
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select public.current_owner()));

drop policy if exists "avatars_delete_own" on storage.objects;
create policy "avatars_delete_own" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select public.current_owner()));
