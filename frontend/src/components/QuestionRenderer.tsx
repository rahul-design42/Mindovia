import React, { useMemo, useState } from 'react';
import { View, StyleSheet, useColorScheme } from 'react-native';
import { WebView } from 'react-native-webview';

interface QuestionRendererProps {
  content: string;
  style?: any;
}

const QuestionRenderer: React.FC<QuestionRendererProps> = ({ content, style }) => {
  const [height, setHeight] = useState(50); // Default height
  // Force light theme text since parent containers (Cards, etc.) have hardcoded white backgrounds
  const theme: string = 'light';

  const html = useMemo(() => {
    return `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.css">
  <script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.js"></script>
  <script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/contrib/auto-render.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/marked/marked.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/dompurify@3.1.6/dist/purify.min.js"></script>
  <style>
    body {
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      font-size: 17px;
      font-weight: 500;
      color: ${theme === 'dark' ? '#FFFFFF' : '#000000'};
      background-color: transparent;
      word-wrap: break-word;
      line-height: 1.6;
    }
    img { max-width: 100%; height: auto; border-radius: 8px; margin: 8px 0; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 1rem; }
    th, td { border: 1px solid ${theme === 'dark' ? '#475569' : '#CBD5E1'}; padding: 8px; }
    pre { background: ${theme === 'dark' ? '#1E293B' : '#F1F5F9'}; padding: 10px; border-radius: 8px; overflow-x: auto; }
    code { font-family: monospace; background: ${theme === 'dark' ? '#1E293B' : '#F1F5F9'}; padding: 2px 4px; border-radius: 4px; }
    .katex-display { margin: 1em 0; overflow-x: auto; overflow-y: hidden; }
    #content-container { padding: 10px; }
    p { margin: 0 0 0.5em 0; }
    p:last-child { margin-bottom: 0; }
    p:first-child { margin-top: 0; }
    
    /* Disable user selection for exam mode */
    * {
      -webkit-touch-callout: none;
      -webkit-user-select: none;
      user-select: none;
    }
  </style>
</head>
<body>
  <div id="content-container"></div>
  <script>
    function renderContent() {
      try {
        var rawContent = decodeURIComponent("${encodeURIComponent(content || '')}");
        var htmlContent = marked.parse(rawContent, { breaks: true });
        // Sanitize before injecting: question/post content can originate from other
        // users (community posts, chat, teacher-authored or imported exam questions),
        // and this WebView runs with javaScriptEnabled — so unsanitized HTML here is
        // a stored-XSS vector. DOMPurify strips <script>, event handler attributes
        // (onerror, onclick, ...) and javascript: URIs while keeping safe formatting/images.
        if (typeof DOMPurify !== 'undefined') {
          htmlContent = DOMPurify.sanitize(htmlContent);
        }
        var container = document.getElementById('content-container');
        container.innerHTML = htmlContent;
        
        if (typeof renderMathInElement === 'function') {
          renderMathInElement(container, {
            delimiters: [
              {left: '$$', right: '$$', display: true},
              {left: '\\\\[', right: '\\\\]', display: true},
              {left: '$', right: '$', display: false},
              {left: '\\\\(', right: '\\\\)', display: false}
            ],
            throwOnError: false
          });
        }

        var sendHeight = () => {
          var newHeight = Math.ceil(document.body.scrollHeight);
          window.ReactNativeWebView.postMessage(newHeight.toString());
        };
        
        if (window.ResizeObserver) {
          var resizeObserver = new ResizeObserver(sendHeight);
          resizeObserver.observe(document.body);
        } else {
          setTimeout(sendHeight, 100);
          setTimeout(sendHeight, 500);
        }
      } catch (e) {
        console.error("Error rendering content:", e);
      }
    }

    // Run when DOM is ready
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', renderContent);
    } else {
      renderContent();
    }
  </script>
</body>
</html>
    `;
  }, [content, theme]);

  if (!content) return null;

  return (
    <View style={[styles.container, { height }, style]}>
      <WebView
        source={{ html }}
        style={styles.webview}
        scrollEnabled={false}
        bounces={false}
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        onMessage={(event) => {
          const newHeight = parseInt(event.nativeEvent.data, 10);
          if (newHeight && newHeight > 0 && newHeight !== height) {
            setHeight(newHeight);
          }
        }}
        originWhitelist={['*']}
        javaScriptEnabled={true}
        androidHardwareAccelerationDisabled={false}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    backgroundColor: 'transparent',
    overflow: 'hidden',
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
});

// Use memo to avoid re-rendering WebViews unnecessarily
export default React.memo(QuestionRenderer);
