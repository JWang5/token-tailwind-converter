import type { ChangeEvent, DragEvent, RefObject } from "react";

interface UploadPanelProps {
  fileInputRef: RefObject<HTMLInputElement | null>;
  status: string;
  selectedFileName: string;
  hasPendingTokens: boolean;
  onFileChange: (event: ChangeEvent<HTMLInputElement>) => Promise<void>;
  onFileDrop: (event: DragEvent<HTMLLabelElement>) => Promise<void>;
  onConvertClick: () => Promise<void>;
  onLoadSample: () => Promise<void>;
  onReset: () => void;
}

const buttonBase =
  "cursor-pointer rounded-full border-0 px-lg py-sm text-panel disabled:cursor-not-allowed disabled:opacity-45";

export function UploadPanel({
  fileInputRef,
  status,
  selectedFileName,
  hasPendingTokens,
  onFileChange,
  onFileDrop,
  onConvertClick,
  onLoadSample,
  onReset
}: UploadPanelProps) {
  return (
    <section className="mt-xl rounded-3xl border border-border bg-panel p-xl shadow-panel">
      <div>
        <h2 className="text-xl font-semibold">1. Upload tokens</h2>
        <p className="text-text-muted">The API runs Style Dictionary. The web app handles review and export.</p>
      </div>
      <label
        className="my-xl grid cursor-pointer gap-2xs rounded-xl border border-dashed border-border bg-field-background p-2xl text-center"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => void onFileDrop(event)}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(event) => void onFileChange(event)}
        />
        <span className="text-lg font-bold">Choose token file</span>
        <span className="text-text-muted">
          JSON tokens are processed locally through the API. You can also drag a file here.
        </span>
        <span className="mt-lg block text-md text-text-muted">
          {selectedFileName ? `Selected: ${selectedFileName}` : "No file selected yet."}
        </span>
      </label>
      <div className="flex flex-wrap gap-sm">
        <button
          className={`${buttonBase} bg-primary`}
          onClick={() => void onConvertClick()}
          disabled={!hasPendingTokens}
        >
          Convert tokens
        </button>
        <button className={`${buttonBase} bg-text text-text-inverted`} onClick={() => void onLoadSample()}>
          Load sample tokens
        </button>
        <button
          className="cursor-pointer rounded-full border border-border bg-transparent px-lg py-sm text-text"
          onClick={onReset}
        >
          Reset
        </button>
      </div>
      <p className="text-text-muted mt-sm">{status}</p>
    </section>
  );
}
