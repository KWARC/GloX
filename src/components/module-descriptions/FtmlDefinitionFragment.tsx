import { Loader, Text } from "@mantine/core";
import { useEffect, useState } from "react";

type FtmlReact = typeof import("@flexiformal/ftml-react");

let ftmlReact: Promise<FtmlReact> | null = null;

/** Loads the FTML viewer once, in the browser only (it ships WASM), and points it at the backend. */
function loadFtmlReact(): Promise<FtmlReact> {
  ftmlReact ??= import("@flexiformal/ftml-react").then(async (mod) => {
    await mod.initialize(
      import.meta.env.VITE_FTML_SERVER_URL || "https://mathhub.info",
      "WARN",
    );
    return mod;
  });
  ftmlReact.catch(() => {
    ftmlReact = null; // allow a retry on the next mount
  });
  return ftmlReact;
}

/**
 * A MathHub definition rendered by the FTML viewer (`FTMLFragment`, given the FLAMS fragment HTML): notations, hovers, and math come from FTML.
 *
 * FTML is not reactive: changing `uri` in place breaks the WASM tree. Callers MUST give this
 * component `key={uri}` so each definition gets a fresh instance.
 */
export function FtmlDefinitionFragment({
  uri,
  html,
  css,
}: {
  uri: string;
  html: string;
  css: Array<{ Link: string } | { Inline: string }>;
}) {
  const [mod, setMod] = useState<FtmlReact | null>(null);
  const [failed, setFailed] = useState(false);
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // The previous fragment's WASM tree is torn down on unmount; give it a moment before mounting
    // the next one, since FTML cannot switch URIs in place.
    const timer = setTimeout(() => {
      if (!cancelled) setSettled(true);
    }, 100);
    loadFtmlReact().then(
      (loaded) => {
        if (cancelled) return;
        // Use ftml-react's own FTML instance: another @flexiformal/ftml version is installed, and
        // only the one initialized by ftml-react's `initialize` has its WASM ready.
        loaded.FTML.injectCss(css);
        setMod(loaded);
      },
      () => {
        if (!cancelled) setFailed(true);
      },
    );
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  if (failed) {
    return (
      <Text size="xs" c="dimmed">
        The FTML viewer could not be loaded.
      </Text>
    );
  }
  if (!mod || !settled) return <Loader size="xs" />;
  // FTML lays the definition out at a fixed width (~600px); scroll sideways instead of overflowing.
  return (
    <div style={{ maxWidth: "100%", minWidth: 0, overflowX: "auto", overflowY: "hidden" }}>
      <div style={{ width: "max-content", minWidth: "100%" }}>
        <mod.FTMLFragment fragment={{ type: "HtmlString", html, uri }} />
      </div>
    </div>
  );
}
