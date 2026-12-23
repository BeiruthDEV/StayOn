import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, NameField, Sheet } from '@/components';
import { usePreferences, useToast } from '@/state';
import { spacing } from '@/theme';

import { PhotoButton } from './Avatar';
import { pickPhoto } from './pickPhoto';

type ProfileSheetProps = {
  visible: boolean;
  onClose: () => void;
};

/** Edição da foto e do nome. */
export function ProfileSheet({ visible, onClose }: ProfileSheetProps) {
  const { preferences, setName, setPhoto } = usePreferences();
  const { showToast } = useToast();

  const [name, setLocalName] = useState('');
  const [photo, setLocalPhoto] = useState<string | undefined>(undefined);
  const [picking, setPicking] = useState(false);
  const [photoError, setPhotoError] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setLocalName(preferences.name);
    setLocalPhoto(preferences.photo);
    setPhotoError(false);
  }, [visible, preferences]);

  const handlePick = async () => {
    setPicking(true);
    setPhotoError(false);
    try {
      const chosen = await pickPhoto();
      if (chosen) setLocalPhoto(chosen);
    } catch {
      setPhotoError(true);
    } finally {
      setPicking(false);
    }
  };

  const handleSave = () => {
    if (picking) return;
    setName(name);
    setPhoto(photo);
    showToast('Perfil atualizado');
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      title="Editar perfil"
      onClose={onClose}
      footer={<Button label="Salvar" disabled={picking} onPress={handleSave} />}
    >
      <View style={styles.photo}>
        <PhotoButton preferences={{ name, photo }} onPress={handlePick} disabled={picking} />
        <Button
          label={picking ? 'Abrindo…' : photo ? 'Trocar foto' : 'Escolher foto'}
          variant="link"
          disabled={picking}
          onPress={() => void handlePick()}
        />
        {photo ? (
          <Button label="Remover foto" variant="ghost" onPress={() => setLocalPhoto(undefined)} />
        ) : null}
        {photoError ? (
          <AppText variant="caption" color="danger" accessibilityRole="alert">
            Não consegui ler essa imagem. Tente outra.
          </AppText>
        ) : null}
      </View>

      <NameField label="Como o app chama você" value={name} onChangeText={setLocalName} onSubmit={handleSave} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  photo: {
    alignItems: 'center',
    gap: spacing.lg,
    marginBottom: spacing.screen,
  },
});
