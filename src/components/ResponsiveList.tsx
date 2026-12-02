import type { ReactElement } from 'react';
import { FlatList, RefreshControl } from 'react-native';

import { useLayout } from '@/lib/useLayout';

import { Appear } from './motion';
import { space, useColors } from './theme';
import { useUiStyles } from './ui';

/** Lista que pasa a 2 o 3 columnas en pantallas anchas, con entrada animada de cada fila. */
export function ResponsiveList<T>({
  data,
  keyExtractor,
  renderItem,
  header,
  empty,
  onRefresh,
}: {
  data: T[];
  keyExtractor: (item: T) => string;
  renderItem: (item: T) => ReactElement;
  header?: ReactElement;
  empty?: ReactElement;
  onRefresh?: () => void;
}) {
  const { columns } = useLayout();
  const c = useColors();
  const ui = useUiStyles();

  return (
    <FlatList
      // Cambiar el número de columnas exige volver a montar la lista.
      key={`cols-${columns}`}
      data={data}
      numColumns={columns}
      keyExtractor={keyExtractor}
      contentContainerStyle={ui.listContent}
      columnWrapperStyle={columns > 1 ? { gap: space(2.5) } : undefined}
      refreshControl={onRefresh ? <RefreshControl refreshing={false} onRefresh={onRefresh} tintColor={c.primary} /> : undefined}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      renderItem={({ item, index }) => (
        <Appear index={index} style={columns > 1 ? { flex: 1, maxWidth: `${100 / columns}%` } : undefined}>
          {renderItem(item)}
        </Appear>
      )}
    />
  );
}
