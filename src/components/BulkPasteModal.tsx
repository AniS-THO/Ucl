import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { parseTeamLines } from '../lib/sampleClubs';
import { FormatPreset, PotNumber } from '../types';

interface BulkPasteModalProps {
  isOpen: boolean;
  onClose: () => void;
  preset: FormatPreset;
  onApply: (
    parsed: { name: string; country: string }[],
    options: {
      mode: 'replace' | 'fill-empty';
      distribution: 'sequential' | 'round-robin';
      targetPot?: PotNumber;
    }
  ) => void;
}

export const BulkPasteModal: React.FC<BulkPasteModalProps> = ({
  isOpen,
  onClose,
  preset,
  onApply,
}) => {
  const [rawText, setRawText] = useState('');
  const [mode, setMode] = useState<'replace' | 'fill-empty'>('replace');
  const [distribution, setDistribution] = useState<'sequential' | 'round-robin'>('sequential');

  const parsed = useMemo(() => parseTeamLines(rawText), [rawText]);

  if (!isOpen) return null;

  const handleConfirm = () => {
    if (parsed.length === 0) return;
    onApply(parsed.slice(0, preset.totalTeams), {
      mode,
      distribution,
    });
    setRawText('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bulk-paste-title"
    >
      <div className="w-full max-w-2xl rounded-lg border border-[#1E2B48] bg-[#0B1224] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#1E2B48] px-6 py-4">
          <div>
            <h2 id="bulk-paste-title" className="text-lg font-semibold text-[#F8FAFC]">
              Paste Team List
            </h2>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              One team per line · Optional country code after comma, dash, or parentheses
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md p-2 text-[#94A3B8] transition-colors hover:bg-[#16213A] hover:text-[#F8FAFC]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-6">
          <div>
            <label
              htmlFor="bulk-teams-textarea"
              className="mb-2 block text-xs font-medium text-[#CBD5E1]"
            >
              Team names (up to {preset.totalTeams} teams for {preset.shortLabel})
            </label>
            <textarea
              id="bulk-teams-textarea"
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              rows={9}
              placeholder={`Real Madrid, ESP\nManchester City, ENG\nBayern Munich, GER\nInter Milan (ITA)\nAjax - NED\nSporting CP`}
              className="w-full rounded-md border border-[#1E2B48] bg-[#060B18] p-3.5 font-[var(--font-mono)] text-sm text-[#F8FAFC] placeholder-[#475569] focus:border-[#3B82F6] focus:outline-none focus:ring-1 focus:ring-[#3B82F6]"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <span className="mb-2 block text-xs font-medium text-[#CBD5E1]">
                Import mode
              </span>
              <div className="flex items-center gap-1 rounded-md bg-[#060B18] p-1 border border-[#1E2B48]">
                <button
                  type="button"
                  onClick={() => setMode('replace')}
                  className={`flex-1 whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                    mode === 'replace'
                      ? 'bg-[#1D4ED8] text-white'
                      : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  Replace all
                </button>
                <button
                  type="button"
                  onClick={() => setMode('fill-empty')}
                  className={`flex-1 whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                    mode === 'fill-empty'
                      ? 'bg-[#1D4ED8] text-white'
                      : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  Fill empty slots
                </button>
              </div>
            </div>

            <div>
              <span className="mb-2 block text-xs font-medium text-[#CBD5E1]">
                Pot seeding order
              </span>
              <div className="flex items-center gap-1 rounded-md bg-[#060B18] p-1 border border-[#1E2B48]">
                <button
                  type="button"
                  onClick={() => setDistribution('sequential')}
                  className={`flex-1 whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                    distribution === 'sequential'
                      ? 'bg-[#1D4ED8] text-white'
                      : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  By pot (1 → 4)
                </button>
                <button
                  type="button"
                  onClick={() => setDistribution('round-robin')}
                  className={`flex-1 whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                    distribution === 'round-robin'
                      ? 'bg-[#1D4ED8] text-white'
                      : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  Deal evenly
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[#1E2B48] pt-4 text-xs text-[#94A3B8]">
            <span className="tabular-nums">
              Detected: <strong className="text-[#F8FAFC]">{parsed.length}</strong>{' '}
              {parsed.length === 1 ? 'team' : 'teams'}
              {parsed.length > preset.totalTeams && (
                <span className="text-[#FBBF24]">
                  {' '}
                  · First {preset.totalTeams} will be imported
                </span>
              )}
            </span>
            <span className="tabular-nums">
              {parsed.filter((p) => p.country).length} with country code
            </span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-[#1E2B48] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="whitespace-nowrap rounded-md px-4 py-2 text-sm font-medium text-[#CBD5E1] transition-colors hover:bg-[#16213A]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={parsed.length === 0}
            onClick={handleConfirm}
            className="whitespace-nowrap rounded-md bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:bg-[#1E2B48] disabled:text-[#64748B]"
          >
            Import {parsed.length > 0 ? Math.min(parsed.length, preset.totalTeams) : ''} Teams
          </button>
        </div>
      </div>
    </div>
  );
};
