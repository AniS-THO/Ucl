import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } =
    usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#334155] bg-[#0B1224] px-3 py-1.5 text-xs font-medium text-[#E5C76B] transition-colors hover:border-[#E5C76B] hover:bg-[#111A30]"
      >
        <Download className="h-3.5 w-3.5" />
        Install App
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#1E2B48] bg-[#0B1224] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#334155] hover:text-[#F8FAFC]"
      >
        <Download className="h-3.5 w-3.5" />
        {isAndroid
          ? 'Install on Android'
          : isIOS
            ? 'Install on iPhone'
            : 'Get Mobile App'}
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Install EuroDraw mobile app"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-lg border border-[#1E2B48] bg-[#0B1224] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-base font-semibold text-[#F8FAFC]">
                Install EuroDraw
              </h2>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                className="rounded p-1 text-[#94A3B8] hover:bg-[#16213A] hover:text-[#F8FAFC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 space-y-3 text-xs leading-relaxed text-[#CBD5E1]">
              <div>
                <div className="font-semibold text-[#E5C76B]">Android (Chrome)</div>
                <p className="mt-0.5 text-[#94A3B8]">
                  Tap the browser menu (three dots) and select <strong className="text-[#F8FAFC]">Install app</strong> or <strong className="text-[#F8FAFC]">Add to Home screen</strong>. It works offline like a native app.
                </p>
              </div>
              <div>
                <div className="font-semibold text-[#93C5FD]">iPhone / iPad (Safari)</div>
                <p className="mt-0.5 text-[#94A3B8]">
                  Tap <strong className="text-[#F8FAFC]">Share</strong> in Safari, then scroll and tap <strong className="text-[#F8FAFC]">Add to Home Screen</strong>.
                </p>
              </div>
              <div className="border-t border-[#1E2B48] pt-3 text-[#94A3B8]">
                Want a downloadable <strong className="text-[#F8FAFC]">.apk</strong> file? Push this repo to GitHub and open the <strong className="text-[#F8FAFC]">Actions</strong> tab — the included workflow builds <span className="font-[var(--font-mono)] text-[#CBD5E1]">EuroDraw-Android.apk</span> automatically.
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-4 w-full rounded-md bg-[#2563EB] py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;
  return (
    <div
      role="status"
      className="no-print fixed bottom-4 left-4 z-50 rounded-md border border-[#92400E] bg-[#451A03] px-3 py-1.5 text-xs font-medium text-[#FDE68A] shadow-lg"
    >
      Offline mode · Saved draws remain available
    </div>
  );
};
