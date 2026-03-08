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
    <section className="panel upload-panel">
      <div>
        <h2>1. Upload tokens</h2>
        <p>The API runs Style Dictionary. The web app handles review and export.</p>
      </div>
      <label
        className="upload-dropzone"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => void onFileDrop(event)}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={(event) => void onFileChange(event)}
        />
        <span className="upload-title">Choose token file</span>
        <span className="upload-subtitle">
          JSON tokens are processed locally through the API. You can also drag a file here.
        </span>
        <span className="upload-meta">
          {selectedFileName ? `Selected: ${selectedFileName}` : "No file selected yet."}
        </span>
      </label>
      <div className="quick-actions">
        <button className="button" onClick={() => void onConvertClick()} disabled={!hasPendingTokens}>
          Convert tokens
        </button>
        <button className="button button-secondary" onClick={() => void onLoadSample()}>
          Load sample tokens
        </button>
        <button className="button button-ghost" onClick={onReset}>
          Reset
        </button>
      </div>
      <p className="status">{status}</p>
    </section>
  );
}
