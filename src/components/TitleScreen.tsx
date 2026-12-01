import React, { useState } from 'react';
import { GameSettings, GraphicsPreset, SaveSlotMeta } from '../game/types';

interface TitleScreenProps {
  saveSlots: SaveSlotMeta[];
  settings: GameSettings;
  onNewGame: () => void;
  onLoadSlot: (slot: number) => void;
  onUpdateSettings: (next: Partial<GameSettings>) => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  saveSlots,
  settings,
  onNewGame,
  onLoadSlot,
  onUpdateSettings
}) => {
  const [subview, setSubview] = useState<'main' | 'load' | 'settings' | 'credits'>('main');
  const latestSave = saveSlots[0] ?? null;

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-8 md:p-14 pointer-events-none">
      {/* Subtle top-bottom vignette gradient scrim without backdrop-filter */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(12,9,6,0.82) 0%, rgba(12,9,6,0.42) 45%, rgba(12,9,6,0.12) 100%)'
        }}
      />

      {/* Left-aligned Editorial Title Lockup leaving >55% live 3D frontier vista open */}
      <div className="relative z-10 max-w-xl my-auto pointer-events-auto">
        <div className="mb-3 text-xs tracking-[0.28em] text-[#d4a862] uppercase font-mono-num">
          1898 · American Frontier
        </div>

        {/* Bespoke inline SVG emblem + Western display lockup */}
        <svg viewBox="0 0 540 120" className="w-full max-w-[490px] h-auto mb-3" aria-label="The Last Frontier">
          <line x1="0" y1="12" x2="180" y2="12" stroke="#c89a54" strokeWidth="1.5" strokeOpacity="0.7" />
          <polygon points="195,12 201,6 207,12 201,18" fill="#c89a54" />
          <line x1="222" y1="12" x2="402" y2="12" stroke="#c89a54" strokeWidth="1.5" strokeOpacity="0.7" />
          <text
            x="0"
            y="64"
            fill="#f4ead5"
            fontFamily="Cinzel, Georgia, serif"
            fontSize="46"
            fontWeight="700"
            letterSpacing="3"
          >
            THE LAST FRONTIER
          </text>
          <text
            x="2"
            y="96"
            fill="#c89a54"
            fontFamily="Source Serif 4, Georgia, serif"
            fontSize="16"
            fontStyle="italic"
            letterSpacing="1.2"
          >
            Elias Carter &amp; the Blackwood Gang
          </text>
        </svg>

        {subview === 'main' && (
          <div className="flex flex-col items-start gap-2.5 mt-6">
            <button
              onClick={onNewGame}
              className="w-64 px-6 py-3 text-left font-display text-sm tracking-[0.16em] uppercase bg-[#9c3222] hover:bg-[#b53b29] text-[#faf2e4] border border-[#d8895a]/40 transition-colors cursor-pointer"
            >
              New Game
            </button>

            {latestSave && (
              <button
                onClick={() => onLoadSlot(latestSave.slot)}
                className="w-64 px-6 py-2.5 text-left font-display text-sm tracking-[0.14em] uppercase bg-[#1c1611]/90 hover:bg-[#2a2018] text-[#f3ead8] border border-[#c89a54]/30 transition-colors cursor-pointer"
              >
                Continue · Ch. {latestSave.chapter}
              </button>
            )}

            <button
              onClick={() => setSubview('load')}
              className="w-64 px-6 py-2.5 text-left font-display text-sm tracking-[0.14em] uppercase bg-[#16120e]/85 hover:bg-[#251d16] text-[#e6dac3] border border-[#f3ead8]/15 transition-colors cursor-pointer"
            >
              Load Game
            </button>

            <button
              onClick={() => setSubview('settings')}
              className="w-64 px-6 py-2.5 text-left font-display text-sm tracking-[0.14em] uppercase bg-[#16120e]/85 hover:bg-[#251d16] text-[#e6dac3] border border-[#f3ead8]/15 transition-colors cursor-pointer"
            >
              Settings
            </button>

            <button
              onClick={() => setSubview('credits')}
              className="w-64 px-6 py-2.5 text-left font-display text-sm tracking-[0.14em] uppercase bg-[#16120e]/85 hover:bg-[#251d16] text-[#c4b69d] border border-[#f3ead8]/15 transition-colors cursor-pointer"
            >
              Credits
            </button>
          </div>
        )}

        {subview === 'load' && (
          <div className="mt-5 p-5 bg-[#15110d]/95 border border-[#c89a54]/30 max-w-md">
            <h2 className="font-display text-base tracking-widest uppercase text-[#d4a862] mb-3">Saved Expeditions</h2>
            <div className="space-y-2 mb-4">
              {[1, 2, 3].map((slot) => {
                const meta = saveSlots.find((s) => s.slot === slot);
                return (
                  <button
                    key={slot}
                    disabled={!meta}
                    onClick={() => meta && onLoadSlot(slot)}
                    className={`w-full p-3 text-left border transition-colors ${
                      meta
                        ? 'bg-[#211a14] hover:bg-[#2d231b] border-[#c89a54]/35 cursor-pointer'
                        : 'bg-[#120e0b] border-white/10 opacity-50 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex justify-between text-sm font-medium text-[#f3ead8]">
                      <span>Slot {slot}</span>
                      <span className="font-mono-num text-xs text-[#d4a862]">
                        {meta ? `Chapter ${meta.chapter} · $${meta.money}` : 'Empty'}
                      </span>
                    </div>
                    {meta && (
                      <div className="text-xs text-[#b5a78e] mt-1">
                        {meta.regionName} · {meta.savedAt}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
            <button
              onClick={() => setSubview('main')}
              className="px-4 py-2 text-xs font-display tracking-widest uppercase bg-[#282019] hover:bg-[#362b22] text-[#f3ead8] cursor-pointer"
            >
              Back
            </button>
          </div>
        )}

        {subview === 'settings' && (
          <div className="mt-5 p-5 bg-[#15110d]/95 border border-[#c89a54]/30 max-w-md space-y-4">
            <h2 className="font-display text-base tracking-widest uppercase text-[#d4a862]">Settings</h2>
            <div>
              <label className="block text-xs text-[#b8aa90] mb-1.5">Graphics Preset</label>
              <div className="grid grid-cols-5 gap-1">
                {(['low', 'medium', 'high', 'ultra', 'cinematic'] as GraphicsPreset[]).map((preset) => (
                  <button
                    key={preset}
                    onClick={() => onUpdateSettings({ graphics: preset })}
                    className={`py-1.5 text-xs capitalize border cursor-pointer ${
                      settings.graphics === preset
                        ? 'bg-[#9c3222] text-white border-[#d8895a]'
                        : 'bg-[#1e1812] text-[#d2c4ab] border-white/15'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="flex justify-between text-xs text-[#b8aa90] mb-1">
                <span>Master Volume</span>
                <span className="font-mono-num">{Math.round(settings.masterVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.masterVolume}
                onChange={(e) => onUpdateSettings({ masterVolume: parseFloat(e.target.value) })}
                className="w-full accent-[#c89a54]"
              />
            </div>
            <div className="flex items-center justify-between pt-1">
              <button
                onClick={() => onUpdateSettings({ muted: !settings.muted })}
                className="px-3 py-1.5 text-xs border border-white/20 bg-[#221b15] text-[#f3ead8] cursor-pointer"
              >
                {settings.muted ? 'Unmute Audio' : 'Mute Audio'}
              </button>
              <button
                onClick={() => setSubview('main')}
                className="px-4 py-1.5 text-xs font-display tracking-widest uppercase bg-[#9c3222] text-white cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}

        {subview === 'credits' && (
          <div className="mt-5 p-5 bg-[#15110d]/95 border border-[#c89a54]/30 max-w-md space-y-2.5 text-sm text-[#d9ccb4]">
            <h2 className="font-display text-base tracking-widest uppercase text-[#d4a862]">The Last Frontier</h2>
            <p>Original 1898 Western Storyline, Characters &amp; 7-Region Open World rendered in real-time Three.js WebGL PBR.</p>
            <p className="text-xs text-[#a5977f]">
              WebGL Browser Edition: Procedural PBR materials, dynamic 24h atmospheric scattering, living horse kinematics, Dead Eye combat, and original synthesized Western score.
            </p>
            <button
              onClick={() => setSubview('main')}
              className="mt-2 px-4 py-2 text-xs font-display tracking-widest uppercase bg-[#282019] hover:bg-[#362b22] text-[#f3ead8] cursor-pointer"
            >
              Back
            </button>
          </div>
        )}
      </div>

      {/* Single flat control-hint line */}
      <div className="relative z-10 text-xs tracking-wide text-[#cbbd9f]/85 font-mono-num">
        WASD Move · Shift Gallop / Sprint · Space Jump · Click Shoot · Q Dead Eye · F Mount / Dismount · H Whistle · E Interact · M Map · Tab Camp · Esc Pause
      </div>
    </div>
  );
};
