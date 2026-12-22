import { createElement } from 'react';
import { Platform, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { c } from '@/ui/theme';

/** A YouTube video inside the screen, 16 by 9. */
export function Player({ video }: { video: string }) {
  const src = `https://www.youtube.com/embed/${video}?playsinline=1&rel=0`;
  return (
    <View style={{ aspectRatio: 16 / 9, borderRadius: 16, borderWidth: 2.5, borderColor: c.ink, overflow: 'hidden', backgroundColor: c.ink }}>
      {Platform.OS === 'web' ? (
        createElement('iframe', {
          src,
          allowFullScreen: true,
          allow: 'fullscreen; picture-in-picture',
          style: { border: 0, width: '100%', height: '100%' },
        })
      ) : (
        <WebView
          // YouTube refuses to play in a page that does not say where it is shown, so the player sits in a small page of ours.
          source={{
            baseUrl: 'https://mindovia.app',
            html: `<meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;background:#000"><iframe src="${src}" style="border:0;width:100vw;height:100vh" allow="fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></body>`,
          }}
          allowsFullscreenVideo
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          javaScriptEnabled
          style={{ flex: 1, backgroundColor: c.ink }}
        />
      )}
    </View>
  );
}
