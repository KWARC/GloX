import { MultiSelect } from "@mantine/core";
import { useMemo } from "react";
import {
  toSubjectAreaComboboxData,
  type SubjectAreaFacet,
} from "@/lib/moduleCatalogFilter";

type StudyProgramFilterProps = {
  /** Hierarchy facets from `listModuleSubjectAreas`; empty while loading. */
  facets: readonly SubjectAreaFacet[];
  /** Selected subject areas (the controlled value). */
  value: string[];
  onChange: (value: string[]) => void;
  disabled?: boolean;
  /** Helper line under the label; omitted in dense control rows. */
  description?: string;
};

/**
 * Multi-select over catalog study programs, grouped by faculty. Options come from the hierarchy
 * catalog only, so the labels match the faculty — subject area line shown beneath a hit's title.
 */
export function StudyProgramFilter({
  facets,
  value,
  onChange,
  disabled = false,
  description,
}: StudyProgramFilterProps) {
  const data = useMemo(() => toSubjectAreaComboboxData(facets), [facets]);

  return (
    <MultiSelect
      label="Filter by study program"
      description={description}
      placeholder={value.length === 0 ? "All study programs" : undefined}
      data={data}
      value={value}
      onChange={onChange}
      disabled={disabled}
      searchable
      clearable
      hidePickedOptions
      nothingFoundMessage="No study program found"
      size="sm"
      styles={{
        label: { fontWeight: 500, marginBottom: 4 },
      }}
    />
  );
}
