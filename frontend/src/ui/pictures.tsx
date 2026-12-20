import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Platform, View } from 'react-native';

import api from '@/services/api';

import { initials } from './data';
import { Button, Row, T } from './kit';
import { c } from './theme';

/*
 * Profile pictures and institution logos: showing them, choosing one, and sending it.
 * Pictures are stored by the server (Cloudinary); the app only ever holds their address.
 */

/** A smaller copy of a stored picture, so lists do not download the full one. */
const sized = (uri: string, px: number) =>
  uri.includes('res.cloudinary.com') ? uri.replace('/image/upload/', `/image/upload/c_fill,w_${px},h_${px},q_auto/`) : uri;

/** A person's photo or an institution's logo. Shows initials when there is no picture. */
export function Avatar({
  uri,
  name,
  size = 44,
  bg = c.blue,
  square,
}: {
  uri?: string | null;
  name?: string | null;
  size?: number;
  bg?: string;
  square?: boolean;
}) {
  return (
    <View
      style={{
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: square ? Math.round(size * 0.27) : size / 2,
        borderWidth: 2,
        borderColor: c.ink,
        backgroundColor: uri ? c.white : bg,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {uri ? (
        <Image
          source={{ uri: sized(uri, size * 3) }}
          style={{ width: '100%', height: '100%' }}
          contentFit="cover"
          transition={150}
          accessibilityLabel={name ? `Picture of ${name}` : 'Picture'}
        />
      ) : (
        <T size={Math.round(size * 0.35)} lh={Math.round(size * 0.4)} w={800}>
          {initials(name ?? '')}
        </T>
      )}
    </View>
  );
}

export type Picked = { uri: string; name: string; type: string; file?: Blob };

const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;
/** Thrown in the shape `errorText` reads, so the reason reaches the person. */
const refuse = (message: string) => Object.assign(new Error(message), { response: { data: { message } } });

/** Opens the phone's gallery (or the browser's file box). `aspect` null: cut to any shape. Null when the person backs out. */
export async function pickPicture(aspect: [number, number] | null = [1, 1]): Promise<Picked | null> {
  let result: ImagePicker.ImagePickerResult;
  try {
    result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, ...(aspect ? { aspect } : {}), quality: 0.8 });
  } catch {
    // The picker itself fails on a file it cannot read as a picture.
    throw refuse('Use a JPG, PNG or WebP picture.');
  }
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return null;
  const file = Platform.OS === 'web' ? (asset.file ?? (await (await fetch(asset.uri)).blob())) : undefined;
  const type = asset.mimeType ?? file?.type ?? 'image/jpeg';
  if (!TYPES.includes(type)) throw refuse('Use a JPG, PNG or WebP picture.');
  if ((asset.fileSize ?? file?.size ?? 0) > MAX_BYTES) throw refuse('That picture is too big. Use one under 5 MB.');
  return { uri: asset.uri, name: asset.fileName ?? `picture.${type.split('/')[1]}`, type, file };
}

/** Sends a picture as one field of a form, the way the server's upload routes expect it. */
export async function sendPicture(method: 'put' | 'patch', path: string, field: string, picked: Picked) {
  const form = new FormData();
  if (Platform.OS === 'web') form.append(field, picked.file as Blob, picked.name);
  else form.append(field, { uri: picked.uri, name: picked.name, type: picked.type } as unknown as Blob);
  // The form must go out untouched, with its own content type instead of the JSON default.
  return api.request({ method, url: path, data: form, headers: { 'Content-Type': 'multipart/form-data' }, transformRequest: (data) => data });
}

/** The picture with its two actions, used where a photo, logo or banner is edited. A banner is shown wide. */
export function PictureEditor({
  uri,
  name,
  what,
  square,
  busy,
  onPick,
  onRemove,
}: {
  uri?: string | null;
  name?: string | null;
  what: 'photo' | 'logo' | 'banner';
  square?: boolean;
  busy?: boolean;
  onPick: () => void;
  onRemove: () => void;
}) {
  if (what === 'banner') {
    return (
      <View style={{ gap: 10 }}>
        {uri ? (
          <Image source={{ uri }} accessibilityIgnoresInvertColors style={{ height: 96, borderRadius: 14, borderWidth: 2.5, borderColor: c.ink }} />
        ) : null}
        <Row gap={10}>
          <Button title={busy ? 'Saving…' : uri ? 'Change banner' : 'Add a banner'} icon="image" height={42} off={busy} onPress={onPick} />
          {uri ? <Button title="Remove" icon="trash" height={42} off={busy} onPress={onRemove} /> : null}
        </Row>
      </View>
    );
  }
  return (
    <Row gap={14}>
      <Avatar uri={uri} name={name} size={84} square={square} />
      <View style={{ flex: 1, gap: 8, alignItems: 'flex-start' }}>
        <Button title={busy ? 'Saving…' : uri ? `Change ${what}` : `Add a ${what}`} icon="image" height={42} off={busy} onPress={onPick} />
        {uri ? <Button title={`Remove ${what}`} icon="trash" height={42} off={busy} onPress={onRemove} /> : null}
      </View>
    </Row>
  );
}
