import * as DocumentPicker from 'expo-document-picker';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import api, { SITE } from '@/services/api';
import { Icon } from '@/ui/icons';
import { Col, IconButton, Press, Row, T, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';

/** A file kept on the server for a class. */
export type StoredFile = { url: string; name: string; type: string; size: number };
/** A file chosen on this device, not sent yet. */
export type PickedFile = { uri: string; name: string; type: string; size: number; file?: Blob };

/** What the server takes: PDF, pictures, and Word, PowerPoint, Excel and text files. */
const TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
];
const MAX_BYTES = 10 * 1024 * 1024;
/** Thrown in the shape `errorText` reads, so the reason reaches the person. */
const refuse = (message: string) => Object.assign(new Error(message), { response: { data: { message } } });

/** Opens the device's file chooser. Null when the person backs out. With `pdfOnly` nothing else can be chosen. */
export async function pickFile(pdfOnly = false): Promise<PickedFile | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: pdfOnly ? 'application/pdf' : TYPES, copyToCacheDirectory: true, multiple: false });
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return null;
  const type = asset.mimeType ?? asset.file?.type ?? '';
  if (pdfOnly && type !== 'application/pdf') throw refuse('Use a PDF.');
  if (!TYPES.includes(type)) throw refuse('Use a PDF, a picture, or a Word, PowerPoint, Excel or text file.');
  const size = asset.size ?? asset.file?.size ?? 0;
  if (size > MAX_BYTES) throw refuse('That file is too big. Use one under 10 MB.');
  return { uri: asset.uri, name: asset.name, type, size, file: asset.file };
}

/**
 * Sends text fields and files as one form, the way the server's upload routes expect it.
 * A field given as a list is sent once per entry; an undefined one is left out.
 */
export function sendForm(
  method: 'post' | 'put' | 'patch',
  path: string,
  fields: Record<string, string | string[] | undefined>,
  files: { field: string; file: PickedFile }[] = [],
) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    for (const v of Array.isArray(value) ? value : value === undefined ? [] : [value]) form.append(key, v);
  }
  for (const { field, file } of files) {
    if (Platform.OS === 'web') form.append(field, file.file as Blob, file.name);
    else form.append(field, { uri: file.uri, name: file.name, type: file.type } as unknown as Blob);
  }
  // The form must go out untouched, with its own content type instead of the JSON default.
  return api.request({ method, url: path, data: form, headers: { 'Content-Type': 'multipart/form-data' }, transformRequest: (data) => data });
}

/** Opens a file or link: in the phone's in-app browser, or a new tab on the web. */
export async function openLink(url: string) {
  try {
    await WebBrowser.openBrowserAsync(url);
  } catch {
    await Linking.openURL(url);
  }
}

/** Fetches a file the server makes for this person: `path` is the link it gave, which ends after a few minutes. `page`: it is to be read, not saved. */
export const download = async (path: string, page = false) => {
  const url = `${SITE}/api${path}`;
  // A new tab would be stopped as a pop-up. The page stays, as the file is sent to be saved.
  if (Platform.OS === 'web' && !page) window.location.assign(url);
  else await openLink(url);
};

export const sizeText = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

/** The video's id when the link is a YouTube one, else ''. */
export const youtubeId = (url: string) =>
  url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/)?.[1] ?? '';

/** One file: a stored one opens when pressed; one still being chosen can be taken away again. */
export function FileRow({ file, onRemove }: { file: StoredFile | PickedFile; onRemove?: () => void }) {
  const stored = 'url' in file;
  const row = (
    <Row gap={12} style={{ padding: 10, borderRadius: 14, borderWidth: 2.5, borderColor: c.ink, backgroundColor: c.white }}>
      <Tile size={40} bg={file.type.startsWith('image/') ? c.green : c.blue}>
        <Icon name={file.type.startsWith('image/') ? 'image' : 'file'} size={20} />
      </Tile>
      <Col flex>
        <T size={15} lh={20} w={700} lines={1}>
          {file.name}
        </T>
        <T size={13} lh={17} w={600} color={c.soft}>
          {sizeText(file.size)}
        </T>
      </Col>
      {onRemove ? (
        <IconButton icon="close" label={`Remove ${file.name}`} onPress={onRemove} />
      ) : stored ? (
        <Icon name="download" size={20} stroke={2.5} />
      ) : null}
    </Row>
  );
  // With a remove button inside, the row itself is not a button.
  return stored && !onRemove ? (
    <Press label={`Open ${file.name}`} onPress={() => openLink(file.url)}>
      {row}
    </Press>
  ) : (
    row
  );
}
