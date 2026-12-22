import { ftmlSearchSymbols } from "@/server/ftml/searchSymbols";
import { searchSymbol } from "@/serverFns/symbol.server";
import { useQuery } from "@tanstack/react-query";

export type SymbolSearchResult =
  | {
      source: "DB";
      id: string;
      symbolName: string;
      symbolUri: string;
      futureRepo: string;
      filePath: string;
      fileName: string;
      language: string;
    }
  | { source: "MATHHUB"; uri: string };

const MIN_SEARCH_LENGTH = 2;
const MATHHUB_RESULTS_LIMIT = 15;

/**
 * The symbol URI of a search result: a DB declaration's `symbolUri`, or a MathHub hit's `uri`.
 * Every consumer that has to write or compare a symbol needs this narrowing.
 */
export function symbolSearchResultUri(result: SymbolSearchResult): string {
  return result.source === "DB" ? result.symbolUri : result.uri;
}

/** A display name for a search result: the declared name, else the URI. */
export function symbolSearchResultName(result: SymbolSearchResult): string {
  return result.source === "DB" ? result.symbolName : result.uri;
}

export function useSymbolSearch(query: string, enabled: boolean = true) {
  const isSearchValid = query.trim().length >= MIN_SEARCH_LENGTH;

  const { data: mathHubResults = [], isFetching: isSearchingMathHub } = useQuery({
    queryKey: ["symbol-search-mathhub", query],
    queryFn: () => ftmlSearchSymbols(query, MATHHUB_RESULTS_LIMIT),
    enabled: isSearchValid && enabled,
  });

  const { data: databaseResults = [], isFetching: isSearchingDatabase } = useQuery({
    queryKey: ["symbol-search-db", query],
    queryFn: () => searchSymbol({ data: query }),
    enabled: isSearchValid && enabled,
  });

  const combinedResults: SymbolSearchResult[] = [
    ...databaseResults.map(
      (s): SymbolSearchResult => ({
        source: "DB" as const,
        id: s.id,
        symbolName: s.symbolName,
        symbolUri: s.symbolUri,
        futureRepo: s.futureRepo,
        filePath: s.filePath,
        fileName: s.fileName,
        language: s.language,
      }),
    ),
    ...mathHubResults.map(
      (uri): SymbolSearchResult => ({
        source: "MATHHUB" as const,
        uri,
      }),
    ),
  ];

  return {
    results: combinedResults,
    isLoading: isSearchingMathHub || isSearchingDatabase,
    isReady: !isSearchingMathHub && !isSearchingDatabase,
    hasResults: combinedResults.length > 0,
  };
}
