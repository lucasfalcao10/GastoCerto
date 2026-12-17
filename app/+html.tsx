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
        <meta name="theme-color" content="#27132F" />
        <meta name="apple-mobile-web-app-title" content="Nossos Rolês" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="mobile-web-app-capable" content="yes" />
        <link rel="apple-touch-icon" href={`${base}/apple-touch-icon.png`} />
        <link rel="manifest" href={`${base}/manifest.json`} />
        <link
          rel="preload"
          href={`${base}/fonts/plus-jakarta-sans-latin.woff2`}
          as="font"
          type="font/woff2"
          crossOrigin=""
        />
        <ScrollViewStyleReset />
        {/* The app's font, Plus Jakarta Sans (OFL, public/fonts), served with the app so it also works offline.
            Applied to texts and inputs only: icons set their own font inline, which still wins. */}
        <style
          dangerouslySetInnerHTML={{
            __html:
              `@font-face{font-family:"Plus Jakarta Sans";font-style:normal;font-weight:200 800;font-display:swap;src:url(${base}/fonts/plus-jakarta-sans-latin.woff2) format("woff2")}` +
              'body{background-color:#F7F4F1;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}body,div[dir],span[dir],input,textarea{font-family:"Plus Jakarta Sans",-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}',
          }}
        />
        {/* Picks up new versions on its own: when the app opens or comes back to the screen, it asks
            the server which build is current and reloads once if it is not the one running. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){var re=/\\/_expo\\/static\\/js\\/web\\/entry-[0-9a-f]+\\.js/;function running(){var s=document.querySelector('script[src*="/_expo/static/js/web/entry-"]');var m=s&&s.getAttribute("src").match(re);return m&&m[0]}var busy=false;function check(){if(busy||document.visibilityState!=="visible"||!navigator.onLine)return;var mine=running();if(!mine)return;busy=true;fetch(location.pathname+"?versao="+Date.now(),{cache:"no-store"}).then(function(r){return r.ok?r.text():""}).then(function(html){var m=html.match(re);if(!m||m[0]===mine)return;var key="nossosroles.reloadedFor";try{if(localStorage.getItem(key)===m[0])return;localStorage.setItem(key,m[0])}catch(e){}location.reload()}).catch(function(){}).then(function(){busy=false})}addEventListener("load",function(){setTimeout(check,2000)});document.addEventListener("visibilitychange",check);addEventListener("pageshow",function(e){if(e.persisted)check()})})();`,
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
