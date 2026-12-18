import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

// Один веб-билд и для Telegram Mini App, и для PWA.
export default function Root({ children }: PropsWithChildren) {
  // SDK 58: стили и скрипты бандла приходят через headNodes/bodyNodes.
  const { htmlAttributes, bodyAttributes, headNodes, bodyNodes } = useServerDocumentContext();
  return (
    <html lang="ru" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <title>¡Oye Tutor!</title>
        {/* SDK Mini App. Вне Telegram безвреден: initData пустой. */}
        <script src="https://telegram.org/js/telegram-web-app.js" />
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#2B6CB0" />
        <link rel="apple-touch-icon" href="/icon-192.png" />
        <ScrollViewStyleReset />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
