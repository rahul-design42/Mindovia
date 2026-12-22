import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

import { MOTION } from '@/ui/web/motion';

/** The page around the app in a browser. Only for the web, and drawn once, when the site is made. */
export default function Html({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <title>Mindoviaa</title>
        <meta name="description" content="Turn any question paper into practice. Exams, revision and progress for students; classes, homework, attendance and fees for institutions." />
        <meta name="theme-color" content="#FFF4D6" />
        <meta property="og:title" content="Mindoviaa" />
        <meta property="og:description" content="Turn any question paper into practice." />
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: CSS + MOTION }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

const CSS = `
body { background: #FFF4D6; }
/* Where the keyboard is. With a mouse nothing shows. */
[role]:focus-visible, a:focus-visible { outline: 3px solid #4A2FE0; outline-offset: 2px; }
/* What can be done with a chat message: a small button beside it. */
[data-more] { opacity: 0; align-self: center; }
[data-line]:hover [data-more], [data-more]:focus-within { opacity: 1; }
/* The browser's own box around the text of a field, and its tint behind a saved name or password. */
input, textarea { outline: none !important; }
input:-webkit-autofill { -webkit-text-fill-color: #1A1A1A; -webkit-box-shadow: 0 0 0 100px #FFFFFF inset; }
/* Fields show it on their box, because the text line inside is much smaller. */
div:has(> input:focus), div:has(> textarea:focus) { box-shadow: 0 0 0 3px #FFD23F; }
/* Room for the scrollbar on both sides, so that a page stays in line with its title. */
[data-gutter] { scrollbar-gutter: stable both-edges; }
* { scrollbar-color: #B8AC86 transparent; scrollbar-width: thin; }
::selection { background: #FFD23F; }
@media (prefers-reduced-motion: reduce) { * { transition-duration: 0s !important; animation-duration: 0s !important; } }
@media print { [data-sidebar] { display: none !important; } }
`;
