import React from 'react';
import { WEAPON_ORDER, WEAPONS } from '../game/constants';
import { DialogueChoice, HudSnapshot } from '../game/types';

interface GameplayHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onAdvanceDialogue: (choice?: DialogueChoice) => void;
}

function formatClock(hourFloat: number): string {
  const h24 = Math.floor(hourFloat) % 24;
  const m = Math.floor((hourFloat - Math.floor(hourFloat)) * 60);
  const ampm = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${m.toString().padStart(2, '0')} ${ampm}`;
}

function cardinalLabel(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}

export const GameplayHud: React.FC<GameplayHudProps> = ({
  hud,
  muted,
  onToggleMute,
  onAdvanceDialogue
}) => {
  const activeWeapon = WEAPONS[hud.weapons.equipped];
  const mag = hud.weapons.ammoInMag[hud.weapons.equipped];
  const res = hud.weapons.reserveAmmo[hud.weapons.equipped];
  const cond = Math.round(hud.weapons.cleanliness[hud.weapons.equipped]);

  const targetDist = hud.story.targetPos
    ? Math.round(
        Math.hypot(
          hud.story.targetPos[0] - hud.playerPos[0],
          hud.story.targetPos[1] - hud.playerPos[2]
        )
      )
    : null;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Damage / Dead Eye Screen Tint */}
      {hud.damageFlash > 0.02 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: `inset 0 0 110px rgba(175, 28, 22, ${hud.damageFlash * 0.75})`
          }}
        />
      )}
      {hud.isDeadEye && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 140px rgba(210, 128, 38, 0.45)',
            backgroundColor: 'rgba(180, 110, 28, 0.08)'
          }}
        />
      )}

      {/* TOP CENTER: Compass, Region, Time & Active Objective */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 max-w-xl w-full px-4">
        <div className="flex items-center gap-3 px-4 py-1.5 bg-[#120e0a]/85 border border-[#c89a54]/30 text-xs text-[#efe5d0]">
          <span className="font-mono-num text-[#d4a862] font-semibold">
            {cardinalLabel(hud.headingDeg)} {Math.round(hud.headingDeg)}°
          </span>
          <span aria-hidden="true" className="text-[#c89a54]/50">·</span>
          <span className="font-display tracking-wider uppercase">{hud.region.name}</span>
          <span aria-hidden="true" className="text-[#c89a54]/50">·</span>
          <span className="font-mono-num">{formatClock(hud.timeOfDay)}</span>
          <span aria-hidden="true" className="text-[#c89a54]/50">·</span>
          <span className="capitalize text-[#c8bda6]">{hud.weather}</span>
        </div>

        <div className="px-4 py-1 bg-[#120e0a]/75 border border-white/10 text-xs text-[#e8dcc4] text-center">
          <span className="text-[#d4a862] font-semibold mr-2">{hud.story.title}</span>
          <span>{hud.story.objective}</span>
          {targetDist !== null && (
            <span className="ml-2 font-mono-num text-[#d4a862]">({targetDist}m)</span>
          )}
        </div>
      </div>

      {/* TOP RIGHT: Cash, Honor, Wanted Bounty & Mute Toggle */}
      <div className="absolute top-4 right-5 flex flex-col items-end gap-1.5">
        <div className="flex items-center gap-3 px-3.5 py-1.5 bg-[#120e0a]/85 border border-[#c89a54]/30 text-xs font-mono-num">
          <span className="text-[#e3be6c] font-semibold">${hud.player.money}</span>
          <span className="text-[#c89a54]/40">|</span>
          <span className={hud.player.honor >= 0 ? 'text-[#9cc2a4]' : 'text-[#d47568]'}>
            Honor {hud.player.honor >= 0 ? `+${hud.player.honor}` : hud.player.honor}
          </span>
          <span className="text-[#c89a54]/40">|</span>
          <button
            onClick={onToggleMute}
            className="pointer-events-auto text-[#d6cbb6] hover:text-white cursor-pointer"
            title="Toggle Audio"
          >
            {muted ? 'Audio Off' : 'Audio On'}
          </button>
        </div>

        {hud.player.bounty > 0 && (
          <div className="px-3.5 py-1 bg-[#7d1f16]/90 border border-[#e07b6b]/50 text-xs font-mono-num text-[#fff0eb] tracking-wider uppercase">
            {hud.player.wantedLevel > 0 ? `WANTED · ` : ''}Bounty ${hud.player.bounty}
          </div>
        )}
      </div>

      {/* CINEMATIC CHAPTER BANNER */}
      {hud.cinematicBanner && (
        <div className="absolute top-28 left-1/2 -translate-x-1/2 px-8 py-4 bg-[#0f0b08]/92 border-y border-[#c89a54]/50 text-center max-w-lg">
          <div className="font-display text-xl tracking-[0.18em] text-[#f4ead5]">
            {hud.cinematicBanner.title}
          </div>
          <div className="text-xs italic text-[#d4a862] mt-1">{hud.cinematicBanner.subtitle}</div>
        </div>
      )}

      {/* CENTER RETICLE */}
      {!hud.activeDialogue && (
        <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          <svg width="28" height="28" viewBox="0 0 28 28">
            <circle
              cx="14"
              cy="14"
              r="2.2"
              fill={hud.isDeadEye ? '#f59e0b' : '#f3ead8'}
              fillOpacity="0.9"
            />
            <line x1="14" y1="3" x2="14" y2="8" stroke="#f3ead8" strokeOpacity="0.55" strokeWidth="1.2" />
            <line x1="14" y1="20" x2="14" y2="25" stroke="#f3ead8" strokeOpacity="0.55" strokeWidth="1.2" />
            <line x1="3" y1="14" x2="8" y2="14" stroke="#f3ead8" strokeOpacity="0.55" strokeWidth="1.2" />
            <line x1="20" y1="14" x2="25" y2="14" stroke="#f3ead8" strokeOpacity="0.55" strokeWidth="1.2" />
            {hud.hitMarkerTimer > 0 && (
              <g stroke="#ef4444" strokeWidth="1.8">
                <line x1="8" y1="8" x2="11" y2="11" />
                <line x1="20" y1="8" x2="17" y2="11" />
                <line x1="8" y1="20" x2="11" y2="17" />
                <line x1="20" y1="20" x2="17" y2="17" />
              </g>
            )}
          </svg>
        </div>
      )}

      {/* NOTIFICATION TOAST */}
      {hud.notification && (
        <div className="absolute bottom-36 left-1/2 -translate-x-1/2 px-5 py-2 bg-[#14100b]/90 border border-[#c89a54]/45 text-xs text-[#f5ebd8] tracking-wide">
          {hud.notification}
        </div>
      )}

      {/* INTERACTION PROMPT */}
      {hud.prompt && !hud.activeDialogue && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 flex items-center gap-2.5 px-4 py-2 bg-[#14100b]/92 border border-[#d4a862]/55 text-xs text-[#f5ebd8]">
          <span className="px-1.5 py-0.5 bg-[#d4a862] text-[#14100b] font-mono-num font-semibold">E</span>
          <span>{hud.prompt.label}</span>
          {hud.prompt.sublabel && <span className="text-[#b8a98e]">· {hud.prompt.sublabel}</span>}
        </div>
      )}

      {/* DIALOGUE & MORALITY CHOICE PANEL */}
      {hud.activeDialogue && (
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 w-[min(680px,92vw)] bg-[#14100c]/95 border border-[#c89a54]/45 p-5 pointer-events-auto">
          {(() => {
            const line = hud.activeDialogue.lines[hud.dialogueIndex];
            return (
              <>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-display text-sm tracking-widest uppercase text-[#d4a862]">
                    {line.speaker}
                  </span>
                  <span className="text-xs text-[#9e9078]">{hud.activeDialogue.role}</span>
                </div>
                <p className="text-base leading-relaxed text-[#f3ead8] mb-4">{line.text}</p>
                {line.choices && line.choices.length > 0 ? (
                  <div className="flex flex-col gap-2">
                    {line.choices.map((ch, idx) => (
                      <button
                        key={idx}
                        onClick={() => onAdvanceDialogue(ch)}
                        className="px-4 py-2.5 text-left text-sm bg-[#231b14] hover:bg-[#382a1e] border border-[#c89a54]/35 text-[#f7eedc] cursor-pointer transition-colors"
                      >
                        {ch.label}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="flex justify-end">
                    <button
                      onClick={() => onAdvanceDialogue()}
                      className="px-4 py-1.5 text-xs font-display tracking-widest uppercase bg-[#9c3222] hover:bg-[#b53b29] text-white cursor-pointer"
                    >
                      Continue [Space / E]
                    </button>
                  </div>
                )}
              </>
            );
          })()}
        </div>
      )}

      {/* BOTTOM LEFT: Elias & Horse Vital Cores */}
      <div className="absolute bottom-5 left-5 flex flex-col gap-2 bg-[#120e0a]/85 border border-[#c89a54]/25 px-3.5 py-2.5 min-w-[225px]">
        <StatBar label="Health" value={hud.player.health} max={hud.player.maxHealth} color="#b53b2b" />
        <StatBar label="Stamina" value={hud.player.stamina} max={hud.player.maxStamina} color="#c79b44" />
        <StatBar label="Dead Eye" value={hud.player.deadEye} max={hud.player.maxDeadEye} color="#d97724" />
        <div className="pt-1 border-t border-white/10">
          <StatBar
            label={`${hud.horse.name} (${hud.horse.mounted ? 'Mounted' : 'On Foot'})`}
            value={hud.horse.stamina}
            max={hud.horse.maxStamina}
            color="#6f9c74"
          />
        </div>
      </div>

      {/* BOTTOM RIGHT: Equipped Weapon & Ammunition */}
      <div className="absolute bottom-5 right-5 flex flex-col items-end gap-1.5 bg-[#120e0a]/85 border border-[#c89a54]/25 px-4 py-2.5">
        <div className="flex items-baseline gap-3">
          <span className="font-display text-xs tracking-wider uppercase text-[#d4a862]">
            {activeWeapon.name}
          </span>
          {!activeWeapon.isMelee && (
            <span className="font-mono-num text-base font-semibold text-[#f4ead5]">
              {hud.weapons.reloading ? 'Reloading…' : `${mag} / ${res}`}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 text-[11px] font-mono-num text-[#b8a98e]">
          <span>Cond {cond}%</span>
          <span>·</span>
          <span>1–6 Weapons</span>
          <span>·</span>
          <span>M Map</span>
          <span>·</span>
          <span>Tab Camp</span>
        </div>
        <div className="flex items-center gap-1 pt-0.5">
          {WEAPON_ORDER.map((wId, idx) => (
            <span
              key={wId}
              className={`px-1.5 py-0.5 text-[10px] font-mono-num border ${
                hud.weapons.equipped === wId
                  ? 'bg-[#9c3222] text-white border-[#d8895a]'
                  : 'bg-[#1c1610] text-[#9b8d75] border-white/10'
              }`}
            >
              {idx + 1}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};

const StatBar: React.FC<{ label: string; value: number; max: number; color: string }> = ({
  label,
  value,
  max,
  color
}) => {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  return (
    <div className="w-full">
      <div className="flex justify-between text-[11px] mb-0.5">
        <span className="text-[#d6cbb6]">{label}</span>
        <span className="font-mono-num text-[#efe5d0]">{Math.round(value)}</span>
      </div>
      <div className="w-full h-1.5 bg-[#2a221b] overflow-hidden">
        <div className="h-full transition-all duration-100" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
    </div>
  );
};
