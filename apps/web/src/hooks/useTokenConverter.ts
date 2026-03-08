import { useMemo, useState, type ChangeEvent, type DragEvent } from "react";
import {
  flattenTokens,
  generateTailwindConfig,
  type TokenMapping,
  updateMappingKey
} from "@ttc/core";
import sampleTokens from "../../../../examples/sample-tokens.json";
import { parseApiResponse, postConvert } from "../converter/api";
import {
  getTabLabel,
  type MappingTab,
  type MappingTabItem,
  TAB_ORDER
} from "../converter/types";

export interface ConversionState {
  status: string;
  selectedFileName: string;
  pendingTokens: unknown | null;
  mappings: TokenMapping[];
  cssOutput: string;
  configOutput: string;
  activeTab: MappingTab;
  availableTabs: MappingTabItem[];
  visibleMappings: TokenMapping[];
}

export interface ConversionActions {
  setActiveTab: (tab: MappingTab) => void;
  onFileChange: (event: ChangeEvent<HTMLInputElement>) => Promise<void>;
  onFileDrop: (event: DragEvent<HTMLLabelElement>) => Promise<void>;
  onConvertClick: () => Promise<void>;
  onLoadSample: () => Promise<void>;
  onUpdateThemeKey: (cssVarName: string, themeKey: string) => void;
  resetState: () => void;
}

export function useTokenConverter(): [ConversionState, ConversionActions] {
  const [status, setStatus] = useState("Waiting for a token file.");
  const [selectedFileName, setSelectedFileName] = useState("");
  const [pendingTokens, setPendingTokens] = useState<unknown | null>(null);
  const [mappings, setMappings] = useState<TokenMapping[]>([]);
  const [cssOutput, setCssOutput] = useState("");
  const [configOutput, setConfigOutput] = useState("");
  const [activeTab, setActiveTab] = useState<MappingTab>("all");

  const availableTabs = useMemo(() => getAvailableTabs(mappings), [mappings]);
  const visibleMappings = useMemo(
    () => getVisibleMappings(mappings, activeTab),
    [activeTab, mappings]
  );

  async function handleTokens(tokens: unknown, sourceName: string) {
    const parsed = flattenTokens(tokens);
    if (!parsed.length) {
      setStatus("No tokens found. Expected leaf nodes with value or $value.");
      return;
    }

    try {
      setStatus(`Converting ${sourceName} with Style Dictionary...`);

      const response = await postConvert({ tokens });
      const payload = await parseApiResponse(response);

      if (!response.ok) {
        setStatus(payload.error ?? "Conversion failed.");
        return;
      }

      setMappings(payload.mappings);
      setCssOutput(payload.css);
      setConfigOutput(payload.tailwindConfig);
      setActiveTab("all");
      setStatus(`Processed ${payload.mappings.length} tokens from ${sourceName}.`);
    } catch (error) {
      if (error instanceof TypeError) {
        setStatus("Could not reach the conversion API. Start `npm run dev:api` and try again.");
        return;
      }

      setStatus(error instanceof Error ? error.message : "Conversion failed.");
    }
  }

  async function stageFile(file: File) {
    setSelectedFileName(file.name);
    setStatus(`Reading ${file.name}...`);

    try {
      const text = await file.text();
      setPendingTokens(parseJsonInput(text));
      setStatus(`${file.name} is ready. Click "Convert tokens" to continue.`);
    } catch (error) {
      setPendingTokens(null);
      setStatus(
        error instanceof Error
          ? `Could not parse ${file.name}: ${error.message}`
          : "Could not parse JSON."
      );
    }
  }

  async function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    await stageFile(file);
    event.target.value = "";
  }

  async function onFileDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    const file = event.dataTransfer.files?.[0];
    if (!file) return;

    await stageFile(file);
  }

  async function onConvertClick() {
    if (!pendingTokens || !selectedFileName) {
      setStatus("Choose a token JSON file before converting.");
      return;
    }

    await handleTokens(pendingTokens, selectedFileName);
  }

  async function onLoadSample() {
    await handleTokens(sampleTokens, "sample-tokens.json");
  }

  function onUpdateThemeKey(cssVarName: string, themeKey: string) {
    const nextMappings = mappings.map((mapping) =>
      mapping.cssVarName === cssVarName ? updateMappingKey(mapping, themeKey) : mapping
    );
    setMappings(nextMappings);
    setConfigOutput(generateTailwindConfig(nextMappings));
  }

  function resetState() {
    setSelectedFileName("");
    setPendingTokens(null);
    setMappings([]);
    setCssOutput("");
    setConfigOutput("");
    setActiveTab("all");
    setStatus("Waiting for a token file.");
  }

  return [
    {
      status,
      selectedFileName,
      pendingTokens,
      mappings,
      cssOutput,
      configOutput,
      activeTab,
      availableTabs,
      visibleMappings
    },
    {
      setActiveTab,
      onFileChange,
      onFileDrop,
      onConvertClick,
      onLoadSample,
      onUpdateThemeKey,
      resetState
    }
  ];
}

function getAvailableTabs(mappings: TokenMapping[]): MappingTabItem[] {
  const counts = new Map<MappingTab, number>();
  for (const tab of TAB_ORDER) {
    counts.set(tab, 0);
  }

  for (const mapping of mappings) {
    counts.set("all", (counts.get("all") ?? 0) + 1);
    const tab = mapping.type as MappingTab;
    counts.set(tab, (counts.get(tab) ?? 0) + 1);
  }

  return TAB_ORDER.filter((tab) => tab === "all" || (counts.get(tab) ?? 0) > 0).map((tab) => ({
    id: tab,
    label: getTabLabel(tab),
    count: counts.get(tab) ?? 0
  }));
}

function getVisibleMappings(mappings: TokenMapping[], activeTab: MappingTab): TokenMapping[] {
  if (activeTab === "all") {
    return mappings;
  }

  return mappings.filter((mapping) => mapping.type === activeTab);
}

function parseJsonInput(input: string): unknown {
  const normalized = input
    .replace(/^\uFEFF/, "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");

  return JSON.parse(normalized);
}
