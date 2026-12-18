import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { KnockoutTie, MatchScore, Team } from '../types';
import { ROUND_LABELS, getTieAggregate } from '../lib/knockoutEngine';

interface TieEditorModalProps {
  tie: KnockoutTie | null;
  teamById: Map<string, Team>;
  onClose: () => void;
  onSave: (
    tieId: string,
    patch: {
      leg1: MatchScore | null;
      leg2: MatchScore | null;
      penWinnerId: string | null;
    }
  ) => void;
}

export const TieEditorModal: React.FC<TieEditorModalProps> = ({
  tie,
  teamById,
  onClose,
  onSave,
}) => {
  const [l1Home, setL1Home] = useState('');
  const [l1Away, setL1Away] = useState('');
  const [l2Home, setL2Home] = useState('');
  const [l2Away, setL2Away] = useState('');
  const [penWinnerId, setPenWinnerId] = useState<string | null>(null);

  useEffect(() => {
    if (!tie) return;
    setL1Home(tie.leg1 ? String(tie.leg1.home) : '');
    setL1Away(tie.leg1 ? String(tie.leg1.away) : '');
    setL2Home(tie.leg2 ? String(tie.leg2.home) : '');
    setL2Away(tie.leg2 ? String(tie.leg2.away) : '');
    setPenWinnerId(tie.penWinnerId);
  }, [tie]);

  if (!tie) return null;

  const isFinal = tie.round === 'final';
  const teamA = tie.teamAId ? teamById.get(tie.teamAId) ?? null : null;
  const teamB = tie.teamBId ? teamById.get(tie.teamBId) ?? null : null;
  const nameA = teamA?.name ?? tie.slotALabel;
  const nameB = teamB?.name ?? tie.slotBLabel;

  const parsedLeg1: MatchScore | null =
    l1Home.trim() !== '' && l1Away.trim() !== ''
      ? {
          home: Math.max(0, Math.min(20, parseInt(l1Home, 10) || 0)),
          away: Math.max(0, Math.min(20, parseInt(l1Away, 10) || 0)),
        }
      : null;

  const parsedLeg2: MatchScore | null =
    !isFinal && l2Home.trim() !== '' && l2Away.trim() !== ''
      ? {
          home: Math.max(0, Math.min(20, parseInt(l2Home, 10) || 0)),
          away: Math.max(0, Math.min(20, parseInt(l2Away, 10) || 0)),
        }
      : null;

  const previewAgg = getTieAggregate({
    ...tie,
    leg1: parsedLeg1,
    leg2: parsedLeg2,
    penWinnerId,
  });

  const needsPens = Boolean(
    teamA && teamB && previewAgg.complete && previewAgg.isDraw
  );

  const handleSave = () => {
    onSave(tie.id, {
      leg1: parsedLeg1,
      leg2: parsedLeg2,
      penWinnerId: needsPens ? penWinnerId : null,
    });
    onClose();
  };

  const handleClear = () => {
    onSave(tie.id, { leg1: null, leg2: null, penWinnerId: null });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Edit ${ROUND_LABELS[tie.round]} score`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-lg border border-[#1E2B48] bg-[#0B1224] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#1E2B48] px-5 py-4">
          <div>
            <div className="text-xs text-[#E5C76B] font-medium">
              {ROUND_LABELS[tie.round]}
              {isFinal ? ' · Single leg' : ' · Two legs'}
            </div>
            <h2 className="mt-0.5 text-lg font-semibold text-[#F8FAFC]">
              {nameA} vs {nameB}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close score editor"
            className="rounded-md p-2 text-[#94A3B8] hover:bg-[#16213A] hover:text-[#F8FAFC]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-5">
          {!teamA || !teamB ? (
            <p className="text-sm text-[#94A3B8]">
              Both teams must be determined in the previous round before entering scores for this tie.
            </p>
          ) : (
            <>
              {/* Leg 1 (or Final) */}
              <div>
                <div className="mb-2 text-xs font-medium text-[#94A3B8]">
                  {isFinal ? 'Final Match' : `Leg 1 · Hosted by ${nameA}`}
                </div>
                <div className="flex items-center gap-3">
                  <span className="flex-1 truncate text-right text-sm font-medium text-[#F8FAFC]">
                    {nameA}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    inputMode="numeric"
                    value={l1Home}
                    onChange={(e) => setL1Home(e.target.value)}
                    placeholder="0"
                    className="h-10 w-14 rounded-md border border-[#1E2B48] bg-[#060B18] text-center font-[var(--font-mono)] text-sm font-semibold text-[#F8FAFC] tabular-nums focus:border-[#3B82F6] focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  />
                  <span className="font-[var(--font-mono)] text-xs text-[#475569]">
                    –
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    inputMode="numeric"
                    value={l1Away}
                    onChange={(e) => setL1Away(e.target.value)}
                    placeholder="0"
                    className="h-10 w-14 rounded-md border border-[#1E2B48] bg-[#060B18] text-center font-[var(--font-mono)] text-sm font-semibold text-[#F8FAFC] tabular-nums focus:border-[#3B82F6] focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  />
                  <span className="flex-1 truncate text-left text-sm font-medium text-[#F8FAFC]">
                    {nameB}
                  </span>
                </div>
              </div>

              {/* Leg 2 */}
              {!isFinal && (
                <div>
                  <div className="mb-2 text-xs font-medium text-[#94A3B8]">
                    Leg 2 · Hosted by {nameB}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="flex-1 truncate text-right text-sm font-medium text-[#F8FAFC]">
                      {nameB}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={20}
                      inputMode="numeric"
                      value={l2Home}
                      onChange={(e) => setL2Home(e.target.value)}
                      placeholder="0"
                      className="h-10 w-14 rounded-md border border-[#1E2B48] bg-[#060B18] text-center font-[var(--font-mono)] text-sm font-semibold text-[#F8FAFC] tabular-nums focus:border-[#3B82F6] focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                    />
                    <span className="font-[var(--font-mono)] text-xs text-[#475569]">
                      –
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={20}
                      inputMode="numeric"
                      value={l2Away}
                      onChange={(e) => setL2Away(e.target.value)}
                      placeholder="0"
                      className="h-10 w-14 rounded-md border border-[#1E2B48] bg-[#060B18] text-center font-[var(--font-mono)] text-sm font-semibold text-[#F8FAFC] tabular-nums focus:border-[#3B82F6] focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                    />
                    <span className="flex-1 truncate text-left text-sm font-medium text-[#F8FAFC]">
                      {nameA}
                    </span>
                  </div>
                </div>
              )}

              {/* Aggregate summary */}
              {(parsedLeg1 || parsedLeg2) && (
                <div className="border-t border-[#1E2B48] pt-3 text-center text-xs text-[#94A3B8] tabular-nums">
                  {isFinal ? 'Score:' : 'Aggregate:'}{' '}
                  <strong className="font-[var(--font-mono)] text-[#F8FAFC]">
                    {nameA} {previewAgg.scoreA} – {previewAgg.scoreB} {nameB}
                  </strong>
                </div>
              )}

              {/* Penalties selector when level */}
              {needsPens && (
                <div className="rounded-md border border-[#E5C76B]/40 bg-[#E5C76B]/5 p-3.5">
                  <div className="mb-2 text-xs font-medium text-[#E5C76B]">
                    Level {isFinal ? 'at full time' : 'on aggregate'} — select penalty shootout winner
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPenWinnerId(teamA.id)}
                      className={`truncate rounded-md border px-3 py-2 text-xs font-semibold transition-colors ${
                        penWinnerId === teamA.id
                          ? 'border-[#E5C76B] bg-[#E5C76B]/20 text-[#F8FAFC]'
                          : 'border-[#1E2B48] bg-[#060B18] text-[#94A3B8] hover:text-[#F8FAFC]'
                      }`}
                    >
                      {nameA}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPenWinnerId(teamB.id)}
                      className={`truncate rounded-md border px-3 py-2 text-xs font-semibold transition-colors ${
                        penWinnerId === teamB.id
                          ? 'border-[#E5C76B] bg-[#E5C76B]/20 text-[#F8FAFC]'
                          : 'border-[#1E2B48] bg-[#060B18] text-[#94A3B8] hover:text-[#F8FAFC]'
                      }`}
                    >
                      {nameB}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#1E2B48] px-5 py-3.5">
          <button
            type="button"
            disabled={!tie.leg1 && !tie.leg2}
            onClick={handleClear}
            className="text-xs font-medium text-[#94A3B8] hover:text-[#FCA5A5] disabled:opacity-40"
          >
            Clear tie
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md px-3.5 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-[#16213A]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!teamA || !teamB}
              onClick={handleSave}
              className="rounded-md bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:bg-[#1E2B48] disabled:text-[#64748B]"
            >
              Save Score
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
