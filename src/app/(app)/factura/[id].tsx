import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Platform, Share, Text, View } from 'react-native';

import { Appear } from '@/components/motion';
import { useToast } from '@/components/Toast';
import { makeStyles, space, useColors, type Palette } from '@/components/theme';
import { Badge, Button, Card, Loading, Screen, confirmAction, notify } from '@/components/ui';
import { useData } from '@/lib/data/DataProvider';
import type { InvoiceWithItems } from '@/lib/data/types';
import { PAYMENT_LABELS, dateTime, invoiceCode, money, qty } from '@/lib/format';
import { printReceipt } from '@/lib/printReceipt';

export default function InvoiceDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { repo, store, voidInvoice } = useData();
  const colors = useColors();
  const s = useStyles();
  const toast = useToast();
  const [invoice, setInvoice] = useState<InvoiceWithItems | null | undefined>(undefined);
  const [voiding, setVoiding] = useState(false);
  const [version, setVersion] = useState(0);
  const load = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    if (!repo) return;
    let active = true;
    repo
      .getInvoice(id)
      .then((result) => {
        if (active) setInvoice(result);
      })
      .catch((e: unknown) => {
        if (!active) return;
        notify('No se pudo cargar la factura', e instanceof Error ? e.message : undefined);
        setInvoice(null);
      });
    return () => {
      active = false;
    };
  }, [repo, id, version]);

  if (invoice === undefined) return <Loading />;
  if (invoice === null) {
    return (
      <Screen>
        <Text style={{ color: colors.muted }}>No encontramos esta factura.</Text>
      </Screen>
    );
  }

  const voided = invoice.status === 'anulada';

  const shareText = () =>
    [
      store?.name,
      store?.nit ? `NIT ${store.nit}` : null,
      `${invoiceCode(invoice.number)} · ${dateTime(invoice.created_at)}`,
      `Cliente: ${invoice.customer_name}${invoice.customer_doc ? ` (${invoice.customer_doc})` : ''}`,
      '',
      ...invoice.items.map((it) => `${qty(it.quantity)} x ${it.product_name}  ${money(it.line_total)}`),
      '',
      `Base: ${money(invoice.subtotal)}`,
      `IVA: ${money(invoice.tax)}`,
      `TOTAL: ${money(invoice.total)}`,
      `Pago: ${PAYMENT_LABELS[invoice.payment_method]}`,
      voided ? 'FACTURA ANULADA' : '¡Gracias por su compra!',
    ]
      .filter((l) => l !== null)
      .join('\n');

  const onShare = async () => {
    try {
      await Share.share({ message: shareText(), title: invoiceCode(invoice.number) });
    } catch {
      notify('No se pudo compartir en este dispositivo');
    }
  };

  const onPrint = () => {
    if (!printReceipt(invoice, store)) notify('No se pudo abrir la impresión', 'Permite las ventanas emergentes para este sitio.');
  };

  const onVoid = async () => {
    const ok = await confirmAction(
      'Anular factura',
      `La ${invoiceCode(invoice.number)} quedará anulada y los productos volverán al inventario.`,
      'Anular',
    );
    if (!ok) return;
    setVoiding(true);
    try {
      await voidInvoice(invoice.id);
      load();
      toast.show({ message: `${invoiceCode(invoice.number)} anulada. El stock volvió al inventario.`, tone: 'info' });
    } catch (e) {
      notify('No se pudo anular', e instanceof Error ? e.message : undefined);
    } finally {
      setVoiding(false);
    }
  };

  return (
    <Screen maxWidth={620}>
      <Stack.Screen options={{ title: invoiceCode(invoice.number) }} />
      <Appear index={0}>
      <Card style={s.receipt}>
        <View style={{ alignItems: 'center', gap: 2 }}>
          <Text style={s.store}>{store?.name}</Text>
          {store?.nit ? <Text style={s.muted}>NIT {store.nit}</Text> : null}
          {store?.address ? <Text style={s.muted}>{store.address}</Text> : null}
          {store?.phone ? <Text style={s.muted}>Tel. {store.phone}</Text> : null}
        </View>

        <View style={s.dashed} />

        <View style={s.rowBetween}>
          <Text style={s.code}>{invoiceCode(invoice.number)}</Text>
          <Badge text={voided ? 'Anulada' : 'Pagada'} tone={voided ? 'danger' : 'success'} />
        </View>
        <Text style={s.muted}>{dateTime(invoice.created_at)}</Text>
        <Text style={s.text}>
          Cliente: <Text style={{ fontWeight: '700' }}>{invoice.customer_name}</Text>
          {invoice.customer_doc ? ` · ${invoice.customer_doc}` : ''}
        </Text>

        <View style={s.dashed} />

        {invoice.items.map((it) => (
          <View key={it.id} style={s.item}>
            <View style={{ flex: 1 }}>
              <Text style={s.text}>{it.product_name}</Text>
              <Text style={s.muted}>
                {qty(it.quantity)} x {money(it.unit_price)}
                {it.tax_rate ? ` · IVA ${it.tax_rate}%` : ''}
              </Text>
            </View>
            <Text style={s.amount}>{money(it.line_total)}</Text>
          </View>
        ))}

        <View style={s.dashed} />

        <View style={s.rowBetween}>
          <Text style={s.muted}>Base</Text>
          <Text style={s.text}>{money(invoice.subtotal)}</Text>
        </View>
        <View style={s.rowBetween}>
          <Text style={s.muted}>IVA</Text>
          <Text style={s.text}>{money(invoice.tax)}</Text>
        </View>
        <View style={s.rowBetween}>
          <Text style={s.totalLabel}>Total</Text>
          <Text style={[s.total, voided && { textDecorationLine: 'line-through', color: colors.faint }]}>
            {money(invoice.total)}
          </Text>
        </View>
        <Text style={s.muted}>Pago: {PAYMENT_LABELS[invoice.payment_method]}</Text>
      </Card>
      </Appear>

      <Appear index={1} style={s.actions}>
        {Platform.OS === 'web' ? (
          <Button title="Imprimir" icon="print-outline" onPress={onPrint} style={s.action} />
        ) : null}
        <Button
          title="Compartir"
          icon="share-outline"
          variant={Platform.OS === 'web' ? 'secondary' : 'primary'}
          onPress={onShare}
          style={s.action}
        />
      </Appear>
      <Appear index={2} style={{ gap: space(3) }}>
        <Button title="Nueva factura" icon="add" variant="secondary" onPress={() => router.replace('/factura/nueva')} />
        {!voided ? <Button title="Anular factura" icon="close-circle-outline" variant="danger" onPress={onVoid} loading={voiding} /> : null}
      </Appear>
    </Screen>
  );
}

const useStyles = makeStyles((c: Palette) => ({
  receipt: { gap: space(2) },
  store: { fontSize: 20, fontWeight: '800', color: c.text, textAlign: 'center' },
  muted: { fontSize: 13, color: c.muted },
  text: { fontSize: 15, color: c.text },
  code: { fontSize: 18, fontWeight: '800', color: c.text },
  dashed: { borderBottomWidth: 1, borderStyle: 'dashed', borderColor: c.border, marginVertical: space(1) },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  item: { flexDirection: 'row', gap: space(3), alignItems: 'center' },
  amount: { fontSize: 15, fontWeight: '700', color: c.text },
  totalLabel: { fontSize: 18, fontWeight: '800', color: c.text },
  total: { fontSize: 24, fontWeight: '800', color: c.primaryDark },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space(3) },
  action: { flexGrow: 1, flexBasis: 160 },
}));
