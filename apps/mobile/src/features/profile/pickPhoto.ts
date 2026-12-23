import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

/** Lado da foto guardada, em px: nítida no avatar e com poucos KB no disco. */
const SIZE = 320;

/**
 * Abre a galeria e devolve a foto recortada em quadrado, já pequena, como data
 * URI. `undefined` quando a pessoa desiste; lança se a imagem não puder ser lida.
 */
export async function pickPhoto(): Promise<string | undefined> {
  const picked = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
  });
  const asset = picked.canceled ? undefined : picked.assets[0];
  if (!asset) return undefined;

  try {
    // Desenhar antes de medir aplica a rotação gravada pela câmera.
    const original = await ImageManipulator.manipulate(asset.uri).renderAsync();
    const side = Math.min(original.width, original.height);
    const small = await ImageManipulator.manipulate(original)
      .crop({
        originX: Math.floor((original.width - side) / 2),
        originY: Math.floor((original.height - side) / 2),
        width: side,
        height: side,
      })
      .resize({ width: SIZE, height: SIZE })
      .renderAsync();
    const saved = await small.saveAsync({ base64: true, compress: 0.8, format: SaveFormat.JPEG });
    discard(saved.uri);

    if (!saved.base64) throw new Error('Foto sem conteúdo');
    return `data:image/jpeg;base64,${saved.base64.replace(/^data:[^,]*,/, '')}`;
  } finally {
    discard(asset.uri);
  }
}

/** Apaga a cópia temporária, que fica sem cifra no cache do aplicativo. */
function discard(uri: string) {
  if (Platform.OS === 'web') return;
  try {
    new File(uri).delete();
  } catch {
    // Sem a exclusão imediata, o sistema limpa o cache depois.
  }
}
