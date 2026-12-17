/**
 * Cloudflare Worker in front of the static app. It serves Firebase's sign-in
 * pages from the app's own domain, so Google login works in Safari, on iPhone
 * and in in-app browsers (WhatsApp, Instagram), which block the storage the
 * sign-in needs when it runs on firebaseapp.com.
 * https://firebase.google.com/docs/auth/web/redirect-best-practices (option 3)
 */
const FIREBASE_AUTH_HOST = "https://meus-gastos-2a04e.firebaseapp.com";

type Env = { ASSETS: { fetch: (request: Request) => Promise<Response> } };

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/__/auth/")) {
      const target = new URL(url.pathname + url.search, FIREBASE_AUTH_HOST);
      return fetch(new Request(target.toString(), request), { redirect: "manual" });
    }
    return env.ASSETS.fetch(request);
  },
};
