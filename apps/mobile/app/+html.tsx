import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';
import React from 'react';

/**
 * Web-only HTML root for Expo Router. Loads the exact Inter font and warm institutional
 * surface tokens used by the Next.js Admin Portal so both apps share identical typography.
 */
export default function Root({ children }: PropsWithChildren): React.JSX.Element {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <title>REC Student Wellness — Portal</title>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <ScrollViewStyleReset />
        <style
          dangerouslySetInnerHTML={{
            __html: `
              html, body, #root {
                height: 100%;
                background-color: #F8F7F4;
                color: #171A1F;
                font-family: 'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
                font-feature-settings: "cv02", "cv03", "cv04", "cv11";
                -webkit-font-smoothing: antialiased;
                -moz-osx-font-smoothing: grayscale;
                caret-color: #0F5C5B;
              }
              ::selection {
                background-color: #D0ECEA;
                color: #0B3F3E;
              }
              input, textarea, button {
                font-family: 'Inter', system-ui, -apple-system, sans-serif;
              }
              input:focus, textarea:focus {
                outline: none;
              }
            `,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
