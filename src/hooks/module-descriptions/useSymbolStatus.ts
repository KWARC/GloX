import type { BloomDimension, SymbolStatus, TeachingEdit } from "@/lib/moduleTeachingPromise";
import { setModuleSymbolStatus } from "@/serverFns/moduleDescription.server";
import { useMutation, useMutationState, useQueryClient } from "@tanstack/react-query";

type TeachingMutationInput = TeachingEdit & { symbolUri: string };

/** Sets one symbol's status for a module (Review mode); refreshes the module page afterwards. */
export function useSymbolStatus(params: {
  moduleId: string;
  moduleDescriptionId: string;
}) {
  const queryClient = useQueryClient();
  const mutationKey = ["module-symbol-status", params.moduleDescriptionId];
  const mutation = useMutation({
    mutationKey,
    mutationFn: (input: TeachingMutationInput) =>
      setModuleSymbolStatus({
        data: {
          ...input,
          moduleDescriptionId: params.moduleDescriptionId,
        },
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ["module-description", params.moduleId],
      }),
  });
  const pendingUris = useMutationState({
    filters: { mutationKey, exact: true, status: "pending" },
    select: (entry) => (entry.state.variables as TeachingMutationInput | undefined)?.symbolUri,
  });

  return {
    setStatus: (symbolUri: string, status: SymbolStatus) =>
      mutation.mutate({ symbolUri, status }),
    setDimension: (symbolUri: string, dimension: BloomDimension, selected: boolean) =>
      mutation.mutate({ symbolUri, dimension, selected }),
    setDimensionStatus: (symbolUri: string, dimension: BloomDimension, dimensionStatus: SymbolStatus) =>
      mutation.mutate({ symbolUri, dimension, dimensionStatus }),
    pendingUris,
    error: mutation.error,
  };
}
