import { StoreForm } from '@/components/StoreForm';
import { Card, Screen } from '@/components/ui';
import { goBack } from '@/lib/nav';
import { useData } from '@/lib/data/DataProvider';

export default function StoreSettingsScreen() {
  const { store, saveStore } = useData();
  return (
    <Screen>
      <Card>
        <StoreForm
          initial={store}
          submitLabel="Guardar cambios"
          onSubmit={async (input) => {
            await saveStore(input);
            goBack('/cuenta');
          }}
        />
      </Card>
    </Screen>
  );
}
