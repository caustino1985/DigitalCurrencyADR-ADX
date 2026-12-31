import React from 'react';
import { X, Type, Eye, Shield, Sparkles, Keyboard } from 'lucide-react';
import { useEnterprise, TextScale } from './EnterpriseProvider.tsx';

interface AccessibilityDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AccessibilityDrawer: React.FC<AccessibilityDrawerProps> = ({ isOpen, onClose }) => {
  const { a11y, updateA11y } = useEnterprise();

  if (!isOpen) return null;

  const textScales: { id: TextScale; label: string }[] = [
    { id: 'std', label: 'Standard' },
    { id: 'lg', label: 'Large (112%)' },
    { id: 'xl', label: 'Extra Large (125%)' },
  ];

  return (
    <div
      className="fixed inset-0 z-[80] flex justify-end bg-black/70"
      role="dialog"
      aria-modal="true"
      aria-label="Accessibility and Safeguard Preferences"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md h-full bg-[#0C121E] border-l border-slate-700 text-slate-100 p-6 overflow-y-auto flex flex-col gap-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-white">Accessibility & Safeguards</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Customize readability, motion, and spending protections.
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close accessibility settings"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg border border-slate-700 text-slate-300 hover:text-white hover:border-slate-500 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Text Scaling */}
        <section className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-medium text-white">
            <Type className="w-4 h-4 text-sky-400" />
            <span>Text Size</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {textScales.map((opt) => (
              <button
                key={opt.id}
                onClick={() => updateA11y({ textScale: opt.id })}
                className={`min-h-[44px] px-3 py-2 text-xs font-medium rounded-lg border transition-colors ${
                  a11y.textScale === opt.id
                    ? 'bg-sky-600 border-sky-400 text-white'
                    : 'bg-[#11192A] border-slate-700 text-slate-300 hover:border-slate-500'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </section>

        {/* Toggles */}
        <section className="space-y-3">
          <label className="flex items-start justify-between gap-4 p-4 rounded-lg bg-[#11192A] border border-slate-800 cursor-pointer min-h-[60px]">
            <div className="flex items-start gap-3">
              <Eye className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
              <div>
                <div className="text-sm font-medium text-white">High Contrast Mode</div>
                <div className="text-xs text-slate-400 mt-0.5">
                  Pure black canvas, brighter borders, and crisp white text.
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={a11y.highContrast}
              onChange={(e) => updateA11y({ highContrast: e.target.checked })}
              className="w-5 h-5 mt-1 accent-emerald-500 shrink-0"
            />
          </label>

          <label className="flex items-start justify-between gap-4 p-4 rounded-lg bg-[#11192A] border border-slate-800 cursor-pointer min-h-[60px]">
            <div className="flex items-start gap-3">
              <Sparkles className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
              <div>
                <div className="text-sm font-medium text-white">Reduced Motion</div>
                <div className="text-xs text-slate-400 mt-0.5">
                  Turns off animations and transitions for vestibular comfort.
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={a11y.reducedMotion}
              onChange={(e) => updateA11y({ reducedMotion: e.target.checked })}
              className="w-5 h-5 mt-1 accent-amber-500 shrink-0"
            />
          </label>

          <label className="flex items-start justify-between gap-4 p-4 rounded-lg bg-[#11192A] border border-slate-800 cursor-pointer min-h-[60px]">
            <div className="flex items-start gap-3">
              <Type className="w-4 h-4 text-sky-400 mt-0.5 shrink-0" />
              <div>
                <div className="text-sm font-medium text-white">Plain-Language Guidance</div>
                <div className="text-xs text-slate-400 mt-0.5">
                  Shows clear everyday explanations on financial metrics and order tickets.
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={a11y.plainLanguage}
              onChange={(e) => updateA11y({ plainLanguage: e.target.checked })}
              className="w-5 h-5 mt-1 accent-sky-500 shrink-0"
            />
          </label>

          <label className="flex items-start justify-between gap-4 p-4 rounded-lg bg-[#11192A] border border-slate-800 cursor-pointer min-h-[60px]">
            <div className="flex items-start gap-3">
              <Shield className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
              <div>
                <div className="text-sm font-medium text-white">Large-Trade Safeguard</div>
                <div className="text-xs text-slate-400 mt-0.5">
                  Requires an extra confirmation step on manual orders over $1,000.
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={a11y.confirmLargeTrades}
              onChange={(e) => updateA11y({ confirmLargeTrades: e.target.checked })}
              className="w-5 h-5 mt-1 accent-emerald-500 shrink-0"
            />
          </label>
        </section>

        {/* Keyboard Shortcuts */}
        <section className="pt-4 border-t border-slate-800 space-y-2.5 text-xs text-slate-300">
          <div className="flex items-center gap-2 text-sm font-medium text-white mb-2">
            <Keyboard className="w-4 h-4 text-slate-400" />
            <span>Keyboard Navigation</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Switch primary workspace</span>
            <span className="font-mono text-slate-200">Alt + 1 through 5</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Start / pause enterprise cycle</span>
            <span className="font-mono text-slate-200">Alt + S</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Open Accessibility panel</span>
            <span className="font-mono text-slate-200">Alt + A</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Close active dialog</span>
            <span className="font-mono text-slate-200">Escape</span>
          </div>
        </section>
      </div>
    </div>
  );
};
