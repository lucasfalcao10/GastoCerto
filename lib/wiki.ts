/**
 * Free photo and short description from Wikipedia and Wikimedia Commons,
 * for places that OpenStreetMap links to them (parks, museums, landmarks).
 */
export type WikiInfo = {
  photo: string | null;
  extract: string | null;
  url: string | null;
};

const cache = new Map<string, Promise<WikiInfo | null>>();

function commonsFileUrl(file: string) {
  const name = file.replace(/^File:/i, "").trim();
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(name)}?width=900`;
}

async function getJson<T>(url: string): Promise<T | null> {
  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
    });
    return response.ok ? ((await response.json()) as T) : null;
  } catch {
    return null;
  }
}

async function wikipediaSummary(
  lang: string,
  title: string,
): Promise<WikiInfo | null> {
  const data = await getJson<{
    extract?: string;
    thumbnail?: { source: string };
    originalimage?: { source: string };
    content_urls?: { mobile?: { page?: string } };
    type?: string;
  }>(
    `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, "_"))}`,
  );
  if (!data || data.type === "disambiguation") return null;
  return {
    photo: data.originalimage?.source ?? data.thumbnail?.source ?? null,
    extract: data.extract || null,
    url: data.content_urls?.mobile?.page ?? null,
  };
}

async function fromWikidata(id: string): Promise<WikiInfo | null> {
  type Entity = {
    sitelinks?: Record<string, { title: string }>;
    claims?: { P18?: { mainsnak?: { datavalue?: { value?: string } } }[] };
  };
  const data = await getJson<{ entities?: Record<string, Entity> }>(
    `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(id)}&props=sitelinks|claims&format=json&origin=*`,
  );
  const entity = data?.entities?.[id];
  if (!entity) return null;
  const file = entity.claims?.P18?.[0]?.mainsnak?.datavalue?.value;
  const pt = entity.sitelinks?.ptwiki?.title;
  const summary = pt ? await wikipediaSummary("pt", pt) : null;
  return {
    photo: summary?.photo ?? (file ? commonsFileUrl(file) : null),
    extract: summary?.extract ?? null,
    url: summary?.url ?? null,
  };
}

async function lookup(source: {
  wikipedia?: string | null;
  wikidata?: string | null;
  image?: string | null;
}): Promise<WikiInfo | null> {
  let info: WikiInfo | null = null;
  if (source.wikipedia) {
    const [lang, ...rest] = source.wikipedia.split(":");
    info = rest.length
      ? await wikipediaSummary(lang, rest.join(":"))
      : await wikipediaSummary("pt", lang);
  }
  if (!info?.photo && source.wikidata) {
    const data = await fromWikidata(source.wikidata);
    info = {
      photo: info?.photo ?? data?.photo ?? null,
      extract: info?.extract ?? data?.extract ?? null,
      url: info?.url ?? data?.url ?? null,
    };
  }
  const image = source.image?.trim();
  const tagPhoto = image
    ? /^https:\/\//.test(image)
      ? image
      : /^File:/i.test(image)
        ? commonsFileUrl(image)
        : null
    : null;
  if (!info && !tagPhoto) return null;
  return {
    photo: info?.photo ?? tagPhoto,
    extract: info?.extract ?? null,
    url: info?.url ?? null,
  };
}

export function loadWikiInfo(source: {
  wikipedia?: string | null;
  wikidata?: string | null;
  image?: string | null;
}) {
  const key = [source.wikipedia, source.wikidata, source.image].join("|");
  if (key === "||") return Promise.resolve(null);
  if (!cache.has(key)) cache.set(key, lookup(source));
  return cache.get(key)!;
}
