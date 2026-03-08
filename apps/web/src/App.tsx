import { useRef } from "react";
import { DashboardSection } from "./components/DashboardSection";
import { HeroSection } from "./components/HeroSection";
import { UploadPanel } from "./components/UploadPanel";
import { useTokenConverter } from "./hooks/useTokenConverter";

export function App() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [state, actions] = useTokenConverter();

  function onReset() {
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    actions.resetState();
  }

  return (
    <main className="min-h-screen text-text">
      <div className="mx-auto w-[min(1200px,calc(100%-32px))] px-0 pb-4xl pt-3xl max-[900px]:w-[min(100%-20px,1200px)] max-[900px]:pt-xl">
        <HeroSection />
        <UploadPanel
          fileInputRef={fileInputRef}
          status={state.status}
          selectedFileName={state.selectedFileName}
          hasPendingTokens={Boolean(state.pendingTokens)}
          onFileChange={actions.onFileChange}
          onFileDrop={actions.onFileDrop}
          onConvertClick={actions.onConvertClick}
          onLoadSample={actions.onLoadSample}
          onReset={onReset}
        />

        {state.mappings.length > 0 ? (
          <DashboardSection
            mappings={state.mappings}
            cssOutput={state.cssOutput}
            configOutput={state.configOutput}
            activeTab={state.activeTab}
            availableTabs={state.availableTabs}
            visibleMappings={state.visibleMappings}
            onSetActiveTab={actions.setActiveTab}
            onUpdateThemeKey={actions.onUpdateThemeKey}
          />
        ) : null}
      </div>
    </main>
  );
}

