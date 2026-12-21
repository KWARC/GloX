import {
  TEACHING_PREDICATES,
  TEACHING_STATUSES,
  type SymbolStatus,
  type TeachingPredicate,
} from "@/lib/moduleTeachingPromise";
import { isSymbolUri } from "@/lib/mathhubDefinition";
import { assertNotDuplicateDescription } from "@/server/modules/moduleDuplicateGuards";

/** Pure input checks for `setModuleSymbolStatus` (S-MOD-35); no database. */

export function parseSetSymbolStatusInput(input: {
  status: string;
  symbolUri: string;
}): { status: SymbolStatus; symbolUri: string } {
  const status = input.status;
  if (status !== "none" && !(TEACHING_STATUSES as readonly string[]).includes(status)) {
    throw new Error(`Unknown status: ${status}`);
  }
  return { status: status as SymbolStatus, symbolUri: parseModuleSymbolUri(input.symbolUri) };
}

export function parseModuleSymbolUri(value: unknown): string {
  const symbolUri = typeof value === "string" ? value.trim() : "";
  if (!symbolUri) throw new Error("Symbol URI is required");
  return symbolUri;
}

export function predicateForStatus(status: SymbolStatus): TeachingPredicate | null {
  return status === "none" ? null : TEACHING_PREDICATES[status];
}

/** The module must exist and must not be marked as a duplicate (R-MOD-34). */
export function assertStatusTarget(
  row: { duplicateOfModuleId: string | null } | null,
): void {
  if (!row) throw new Error("Module description not found");
  assertNotDuplicateDescription(row);
}

/**
 * A status other than `none` needs a well-formed symbol URI (an absolute http(s) URI with an `s`
 * parameter). The symbol need not occur in this module: a reviewer may classify any symbol reached
 * through a MathHub definition. `none` is always allowed, so a stale concept can be removed.
 */
export function assertSymbolUri(params: { status?: SymbolStatus; symbolUri: string }): void {
  if (params.status === "none") return;
  if (!isSymbolUri(params.symbolUri)) throw new Error("Not a valid symbol URI");
}
