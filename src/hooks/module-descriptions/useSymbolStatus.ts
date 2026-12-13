import type { SymbolStatus } from "@/lib/moduleTeachingPromise";
import { setModuleSymbolStatus } from "@/serverFns/moduleDescription.server";
import { useMutation, useQueryClient } from "@tanstack/react-query";

/** Sets one symbol's status for a module (Review mode); refreshes the module page afterwards. */
export function useSymbolStatus(params: {
  moduleId: string;
  moduleDescriptionId: string;
}) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (input: { symbolUri: string; status: SymbolStatus }) =>
      setModuleSymbolStatus({
        data: {
          moduleDescriptionId: params.moduleDescriptionId,
          symbolUri: input.symbolUri,
          status: input.status,
        },
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ["module-description", params.moduleId],
      }),
  });

  return {
    setStatus: (symbolUri: string, status: SymbolStatus) =>
      mutation.mutate({ symbolUri, status }),
    pendingSymbolUri: mutation.isPending ? mutation.variables?.symbolUri : undefined,
    error: mutation.error as Error | null,
  };
}
