import { ScrollViewStyleReset } from "expo-router/html";
import type { PropsWithChildren } from "react";

// The page shell for the web build: tab title, colours and the icon used
// when someone adds the site to their phone's home screen.
export default function Root({ children }: PropsWithChildren) {
  const base = process.env.EXPO_BASE_URL ?? "";
  return (
    <html lang="pt-BR">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover"
        />
        <title>Nossos Rolês</title>
        <meta
          name="description"
          content="Os lugares que vocês querem conhecer e os que já foram em Presidente Prudente."
        />
        <meta name="theme-color" content="#F4F4F6" />
        <meta name="apple-mobile-web-app-title" content="Nossos Rolês" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="mobile-web-app-capable" content="yes" />
        <link rel="apple-touch-icon" href={`${base}/apple-touch-icon.png`} />
        <link rel="manifest" href={`${base}/manifest.json`} />
        <ScrollViewStyleReset />
        <style
          dangerouslySetInnerHTML={{
            __html: "body{background-color:#F4F4F6;}",
          }}
        />
        {/* Keeps the app working offline. Skipped on localhost so development always gets fresh code. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `if("serviceWorker" in navigator && location.hostname !== "localhost"){addEventListener("load",function(){navigator.serviceWorker.register("${base}/sw.js",{scope:"${base}/"}).catch(function(){})})}`,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
