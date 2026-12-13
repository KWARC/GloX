import { symbolLabelFromUri, type ConceptRef } from "@/lib/moduleTeachingPromise";

/**
 * Pure helpers for showing a MathHub concept's definitions (FLAMS `content/fragment` HTML and the
 * knowledge-graph query). No network here.
 */

const MAX_URI_LENGTH = 2000;

/** A symbol URI has an `s` query parameter (`…?a=…&m=…&s=name` or `…&d=…&l=…&s=name`). */
export function isSymbolUri(uri: string): boolean {
  if (typeof uri !== "string" || uri.length === 0 || uri.length > MAX_URI_LENGTH) {
    return false;
  }
  try {
    const url = new URL(uri);
    if (url.protocol !== "http:" && url.protocol !== "https:") return false;
    return Boolean(url.searchParams.get("s"));
  } catch {
    return false;
  }
}

/** Structural symbols of the FTML meta theory (apply, of type, …) are not teachable concepts. */
export function isConceptUri(uri: string): boolean {
  if (!isSymbolUri(uri)) return false;
  const archive = new URL(uri).searchParams.get("a") ?? "";
  return !archive.startsWith("FTML/meta");
}

/** Throws unless `uri` is a plausible absolute http(s) URI (used for any URI sent to MathHub). */
export function assertHttpUri(uri: string): string {
  const trimmed = typeof uri === "string" ? uri.trim() : "";
  if (!trimmed || trimmed.length > MAX_URI_LENGTH) throw new Error("Invalid URI");
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new Error("Invalid URI");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Invalid URI");
  }
  return trimmed;
}

/**
 * Percent-encode the characters a SPARQL IRI reference may not contain (space, `<>"{}|\^\``).
 * `?`, `&`, `=` and `/` stay as they are, so the URI keeps its MathHub query form.
 */
export function encodeSparqlIri(uri: string): string {
  const checked = assertHttpUri(uri);
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(checked)) throw new Error("Invalid URI");
  return checked.replace(/[ <>"{}|\\^`]/g, (char) =>
    `%${char.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}`,
  );
}

/** SPARQL: the definition elements of a symbol (`ulo:defines`). */
export function definitionsQuery(symbolUri: string): string {
  return `SELECT DISTINCT ?q WHERE { ?q ulo:defines <${encodeSparqlIri(symbolUri)}> . }`;
}

/** Definition URIs (`…&d=doc&l=de&e=definition_1`) with the module's language first, stable otherwise. */
export function orderDefinitionUris(
  uris: readonly string[],
  language: string,
): string[] {
  const unique = [...new Set(uris)];
  const rank = (uri: string) => (definitionLanguage(uri) === language ? 0 : 1);
  return unique
    .map((uri, index) => ({ uri, index }))
    .sort((a, b) => rank(a.uri) - rank(b.uri) || a.index - b.index)
    .map((item) => item.uri);
}

export function definitionLanguage(uri: string): string | null {
  try {
    return new URL(uri).searchParams.get("l");
  } catch {
    return null;
  }
}

function decodeEntities(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function attributeValues(html: string, attribute: string): string[] {
  const pattern = new RegExp(`${attribute}="([^"]*)"`, "g");
  return [...html.matchAll(pattern)].map((match) => decodeEntities(match[1]));
}

export type DefinitionSymbols = {
  /** Symbols this definition defines (`data-ftml-definiendum`, `data-ftml-fors`). */
  definienda: ConceptRef[];
  /** Other concept symbols it uses (`data-ftml-head`); never contains a definiendum. */
  symrefs: ConceptRef[];
};

function toRefs(uris: Iterable<string>): ConceptRef[] {
  return [...new Set(uris)]
    .filter(isConceptUri)
    .map((uri) => ({ uri, label: symbolLabelFromUri(uri) }));
}

/** Definienda and symrefs of a MathHub fragment's HTML, in document order, unique, symbols only. */
export function parseDefinitionSymbols(html: string): DefinitionSymbols {
  const forUris = attributeValues(html, "data-ftml-fors").flatMap((value) =>
    value.split(",").map((part) => part.trim()),
  );
  const definienda = toRefs([
    ...attributeValues(html, "data-ftml-definiendum"),
    ...forUris,
  ]);
  const defined = new Set(definienda.map((item) => item.uri));
  const symrefs = toRefs(attributeValues(html, "data-ftml-head")).filter(
    (item) => !defined.has(item.uri),
  );
  return { definienda, symrefs };
}

/** The MathHub web page of a URI (same form as the "from mathhub" link). */
export function mathHubPageUrl(uri: string): string {
  const base = (import.meta.env.VITE_MATHHUB_APP_URL || "https://mathhub.info").replace(/\/$/, "");
  const query = uri.includes("?") ? uri.slice(uri.indexOf("?")) : "";
  return query ? `${base}/${query}` : `${base}/?uri=${encodeURIComponent(uri)}`;
}
