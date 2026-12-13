import {
  assertHttpUri,
  definitionsQuery,
  orderDefinitionUris,
  parseDefinitionSymbols,
  type DefinitionSymbols,
} from "@/lib/mathhubDefinition";

const TIMEOUT_MS = 10_000;

function backendUrl(): string | null {
  const server = import.meta.env.VITE_FTML_SERVER_URL;
  return server ? String(server).replace(/\/$/, "") : null;
}

/** Definition element URIs of a symbol (SPARQL `ulo:defines`), module language first. */
export async function fetchMathHubDefinitionUris(
  symbolUri: string,
  language: string,
): Promise<string[]> {
  const server = backendUrl();
  if (!server) return [];
  const query = definitionsQuery(symbolUri);
  const resp = await fetch(`${server}/api/backend/query`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ query }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!resp.ok) throw new Error(`MathHub query failed (${resp.status})`);
  const json = (await resp.json()) as {
    results?: { bindings?: Array<{ q?: { value?: string } }> };
  };
  const uris = (json.results?.bindings ?? []).flatMap((binding) =>
    binding.q?.value ? [binding.q.value] : [],
  );
  return orderDefinitionUris(uris, language);
}

export type MathHubDefinition = DefinitionSymbols & {
  uri: string;
  html: string;
  css: Array<{ Link: string } | { Inline: string }>;
};

/**
 * The definienda and symrefs of a definition, read from its FLAMS `content/fragment` HTML. The
 * definition itself is rendered in the browser by the FTML viewer, not from this HTML.
 */
export async function fetchMathHubDefinition(
  definitionUri: string,
): Promise<MathHubDefinition> {
  const server = backendUrl();
  if (!server) throw new Error("FTML server URL not configured");
  const uri = assertHttpUri(definitionUri);
  const resp = await fetch(
    `${server}/content/fragment?${new URLSearchParams({ uri })}`,
    { signal: AbortSignal.timeout(TIMEOUT_MS) },
  );
  if (!resp.ok) throw new Error(`MathHub fragment failed (${resp.status})`);
  const json = (await resp.json()) as [string, MathHubDefinition["css"], string];
  const css = Array.isArray(json?.[1]) ? json[1] : [];
  const html = typeof json?.[2] === "string" ? json[2] : "";
  return { uri, html, css, ...parseDefinitionSymbols(html) };
}
