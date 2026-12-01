import React, { useEffect, useState } from 'react';
import { HORSE_BREEDS, REGION_LIST, WORLD_HALF_SIZE } from '../game/constants';
import { FAST_TRAVEL_POINTS } from '../game/story';
import {
  CampUpgrades,
  GameSettings,
  GraphicsPreset,
  HorseBreed,
  HudSnapshot,
  SaveSlotMeta,
  WeatherType
} from '../game/types';

interface FrontierModalsProps {
  hud: HudSnapshot;
  settings: GameSettings;
  saveSlots: SaveSlotMeta[];
  onResume: () => void;
  onNewGame: () => void;
  onReturnToTitle: () => void;
  onSaveSlot: (slot: number) => void;
  onLoadSlot: (slot: number) => void;
  onUpdateSettings: (next: Partial<GameSettings>) => void;
  onFastTravel: (x: number, z: number, label: string) => void;
  onUseItem: (itemId: string) => void;
  onBrushHorse: () => void;
  onChangeBreed: (breed: HorseBreed) => void;
  onUpgradeCamp: (part: keyof Omit<CampUpgrades, 'supplies'>) => void;
  onDonateCamp: () => void;
  onRestCamp: () => void;
  onBuyItem: (itemId: string, price: number) => void;
  onBlackjackResult: (delta: number) => void;
  onFishingResult: (caught: boolean) => void;
  onSetWeather: (w: WeatherType) => void;
  onSetTime: (h: number) => void;
}

export const FrontierModals: React.FC<FrontierModalsProps> = ({
  hud,
  settings,
  saveSlots,
  onResume,
  onNewGame,
  onReturnToTitle,
  onSaveSlot,
  onLoadSlot,
  onUpdateSettings,
  onFastTravel,
  onUseItem,
  onBrushHorse,
  onChangeBreed,
  onUpgradeCamp,
  onDonateCamp,
  onRestCamp,
  onBuyItem,
  onBlackjackResult,
  onFishingResult,
  onSetWeather,
  onSetTime
}) => {
  const [campTab, setCampTab] = useState<'satchel' | 'horse' | 'camp' | 'gang'>('satchel');

  if (hud.screen === 'playing' || hud.screen === 'title') return null;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0c0906]/82 p-4 md:p-8">
      {/* INTERACTIVE FRONTIER MAP */}
      {hud.screen === 'map' && (
        <div className="w-full max-w-4xl bg-[#1a140f] border border-[#c89a54]/45 p-6 text-[#f3ead8]">
          <div className="flex items-center justify-between mb-4 border-b border-[#c89a54]/20 pb-3">
            <div>
              <h2 className="font-display text-xl tracking-widest uppercase text-[#e3be6c]">
                1898 Frontier Territory Map
              </h2>
              <p className="text-xs text-[#b5a78e] mt-0.5">
                Current Region: {hud.region.name} — {hud.region.description}
              </p>
            </div>
            <button
              onClick={onResume}
              className="px-4 py-1.5 text-xs font-display tracking-widest uppercase bg-[#9c3222] text-white cursor-pointer"
            >
              Close [M / Esc]
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Parchment Map Canvas */}
            <div className="md:col-span-2 relative aspect-square max-h-[430px] w-full bg-[#cdb891] border-2 border-[#4d3722] overflow-hidden text-[#2a1d12]">
              <svg viewBox="-450 -450 900 900" className="w-full h-full">
                {/* River Path */}
                <path
                  d="M -30 -350 Q -90 -180 -30 0 T 30 350"
                  fill="none"
                  stroke="#4d7a88"
                  strokeWidth="18"
                  strokeOpacity="0.65"
                />
                {/* Railway Oval */}
                <ellipse
                  cx="0"
                  cy="-12"
                  rx="215"
                  ry="165"
                  fill="none"
                  stroke="#3b2f26"
                  strokeWidth="5"
                  strokeDasharray="12 8"
                />
                {/* Regions */}
                {REGION_LIST.map((r) => (
                  <g key={r.id}>
                    <circle
                      cx={r.center[0]}
                      cy={r.center[1]}
                      r={r.radius * 0.68}
                      fill={r.ambientColor}
                      fillOpacity="0.16"
                      stroke="#594028"
                      strokeWidth="2"
                      strokeDasharray="4 4"
                    />
                    <text
                      x={r.center[0]}
                      y={r.center[1] - 12}
                      textAnchor="middle"
                      fontSize="22"
                      fontWeight="bold"
                      fill="#2b1b0e"
                      fontFamily="Cinzel, serif"
                    >
                      {r.name}
                    </text>
                  </g>
                ))}
                {/* Active Story Target */}
                {hud.story.targetPos && (
                  <g transform={`translate(${hud.story.targetPos[0]}, ${hud.story.targetPos[1]})`}>
                    <circle r="18" fill="#c9841e" fillOpacity="0.35" stroke="#9c3222" strokeWidth="4" />
                    <circle r="6" fill="#9c3222" />
                  </g>
                )}
                {/* Moving Train Marker */}
                <g transform={`translate(${hud.trainPos[0]}, ${hud.trainPos[1]})`}>
                  <rect x="-10" y="-10" width="20" height="20" fill="#1e1e1e" stroke="#e3be6c" strokeWidth="3" />
                </g>
                {/* Elias Marker */}
                <g transform={`translate(${hud.playerPos[0]}, ${hud.playerPos[2]})`}>
                  <polygon points="0,-18 13,12 0,6 -13,12" fill="#9c3222" stroke="#ffffff" strokeWidth="3" />
                </g>
              </svg>
              <div className="absolute bottom-2 left-2 px-2 py-1 bg-[#261a10]/85 text-[#f3ead8] text-[11px] font-mono-num">
                Red Arrow: Elias · Gold Ring: Objective · Square: Steam Train
              </div>
            </div>

            {/* Fast Travel & Legend */}
            <div className="flex flex-col justify-between gap-3">
              <div>
                <h3 className="font-display text-xs tracking-widest uppercase text-[#d4a862] mb-2">
                  Fast Travel Landmarks
                </h3>
                <div className="space-y-1.5">
                  {FAST_TRAVEL_POINTS.map((pt) => (
                    <button
                      key={pt.id}
                      onClick={() => onFastTravel(pt.pos[0], pt.pos[1], pt.name)}
                      className="w-full px-3 py-2 text-left text-xs bg-[#241c15] hover:bg-[#36291e] border border-[#c89a54]/25 flex justify-between items-center cursor-pointer"
                    >
                      <span>{pt.name}</span>
                      <span className="font-mono-num text-[#d4a862]">
                        {Math.round(Math.hypot(pt.pos[0] - hud.playerPos[0], pt.pos[1] - hud.playerPos[2]))}m
                      </span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="p-3 bg-[#140f0b] border border-white/10 text-xs text-[#bfb096] space-y-1">
                <div>Map Bounds: {WORLD_HALF_SIZE * 2}m × {WORLD_HALF_SIZE * 2}m</div>
                <div>Clues Found: {hud.story.ledgerClues} / 2</div>
                <div>Animals Hunted: {hud.stats.animalsHunted}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CAMP, SATCHEL, HORSE & GANG LEDGER */}
      {hud.screen === 'camp' && (
        <div className="w-full max-w-4xl bg-[#18130e] border border-[#c89a54]/45 p-6 text-[#f3ead8] max-h-[88vh] overflow-y-auto">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4 border-b border-[#c89a54]/20 pb-3">
            <div className="flex items-center gap-2">
              {(['satchel', 'horse', 'camp', 'gang'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setCampTab(t)}
                  className={`px-4 py-1.5 text-xs font-display tracking-widest uppercase border cursor-pointer ${
                    campTab === t
                      ? 'bg-[#9c3222] text-white border-[#d8895a]'
                      : 'bg-[#221b14] text-[#cbbd9f] border-white/15'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <button
              onClick={onResume}
              className="px-4 py-1.5 text-xs font-display tracking-widest uppercase bg-[#2b2219] text-[#f3ead8] cursor-pointer"
            >
              Close [Tab / Esc]
            </button>
          </div>

          {campTab === 'satchel' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 bg-[#120e0a] border border-white/10 space-y-2 text-xs">
                <h3 className="font-display text-sm text-[#d4a862] uppercase mb-2">Elias Carter Vitals</h3>
                <div className="flex justify-between"><span>Hunger</span><span className="font-mono-num">{Math.round(hud.player.hunger)}%</span></div>
                <div className="flex justify-between"><span>Thirst</span><span className="font-mono-num">{Math.round(hud.player.thirst)}%</span></div>
                <div className="flex justify-between"><span>Fatigue</span><span className="font-mono-num">{Math.round(hud.player.fatigue)}%</span></div>
                <div className="flex justify-between"><span>Body Temp</span><span className="font-mono-num">{hud.player.temperature.toFixed(1)}°F</span></div>
                <div className="flex justify-between"><span>Honor</span><span className="font-mono-num">{hud.player.honor}</span></div>
                <div className="flex justify-between"><span>Cash</span><span className="font-mono-num text-[#e3be6c]">${hud.player.money}</span></div>
              </div>
              <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {hud.inventory.map((item) => (
                  <div key={item.id} className="p-3 bg-[#211a14] border border-[#c89a54]/20 flex flex-col justify-between">
                    <div>
                      <div className="flex justify-between text-sm font-semibold">
                        <span>{item.name}</span>
                        <span className="font-mono-num text-[#d4a862]">×{item.count}</span>
                      </div>
                      <p className="text-xs text-[#b5a78e] mt-1">{item.description}</p>
                    </div>
                    <button
                      disabled={item.count <= 0}
                      onClick={() => onUseItem(item.id)}
                      className={`mt-3 py-1.5 text-xs uppercase tracking-wider font-display ${
                        item.count > 0
                          ? 'bg-[#9c3222] hover:bg-[#b53b29] text-white cursor-pointer'
                          : 'bg-[#17120e] text-[#6d6354] cursor-not-allowed'
                      }`}
                    >
                      Use Item
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {campTab === 'horse' && (
            <div className="space-y-4">
              <div className="p-4 bg-[#120e0a] border border-white/10 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="font-display text-lg text-[#e3be6c]">
                    {hud.horse.name} · {hud.horse.breed}
                  </div>
                  <div className="text-xs text-[#bfb096] font-mono-num mt-1">
                    Bonding Level {hud.horse.bondingLevel} ({Math.round(hud.horse.bonding)}%) · Cleanliness {Math.round(hud.horse.cleanliness)}% · Distance Ridden {Math.round(hud.stats.distanceRidden)}m
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={onBrushHorse}
                    className="px-4 py-2 text-xs bg-[#2c2219] hover:bg-[#3d2f23] border border-[#c89a54]/35 cursor-pointer"
                  >
                    Brush &amp; Groom (+Bonding)
                  </button>
                  <button
                    onClick={() => onUseItem('oatcake')}
                    className="px-4 py-2 text-xs bg-[#9c3222] hover:bg-[#b53b29] text-white cursor-pointer"
                  >
                    Feed Oatcake
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {(Object.keys(HORSE_BREEDS) as HorseBreed[]).map((b) => {
                  const spec = HORSE_BREEDS[b];
                  const active = hud.horse.breed === b;
                  return (
                    <button
                      key={b}
                      onClick={() => onChangeBreed(b)}
                      className={`p-3 text-left border cursor-pointer ${
                        active ? 'bg-[#2c2218] border-[#e3be6c]' : 'bg-[#1c1611] border-white/10 hover:border-white/30'
                      }`}
                    >
                      <div className="font-display text-sm text-[#f3ead8]">{b}</div>
                      <div className="text-[11px] font-mono-num text-[#d4a862] mt-1">
                        Speed {spec.speedMult}× · Stam {spec.maxStamina}
                      </div>
                      <p className="text-xs text-[#b5a78e] mt-1.5">{spec.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {campTab === 'camp' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-[#120e0a] border border-white/10">
                <div>
                  <div className="font-display text-base text-[#e3be6c]">Redwood Valley Camp Supplies: {hud.camp.supplies}%</div>
                  <div className="text-xs text-[#b5a78e]">Keep morale high and upgrade gang wagons for better gear.</div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={onDonateCamp}
                    className="px-4 py-2 text-xs bg-[#2c2219] hover:bg-[#3d2f23] border border-[#c89a54]/40 cursor-pointer"
                  >
                    Donate $20 Supplies (+Honor)
                  </button>
                  <button
                    onClick={onRestCamp}
                    className="px-4 py-2 text-xs bg-[#9c3222] hover:bg-[#b53b29] text-white cursor-pointer"
                  >
                    Sleep Until Morning
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(
                  [
                    { key: 'cookfire', title: 'Camp Cookfire', desc: 'Improves provisions & camp morale.' },
                    { key: 'medical', title: "Clara's Medical Wagon", desc: 'Permanently boosts Elias max Health (+15).' },
                    { key: 'ammunition', title: "Benjamin's Ammo Crate", desc: 'Grants Revolver & Repeater cartridges.' },
                    { key: 'stables', title: 'Hitching & Stables', desc: 'Boosts horse stamina capacity (+15).' }
                  ] as const
                ).map((u) => {
                  const lvl = hud.camp[u.key];
                  const cost = lvl * 45;
                  return (
                    <div key={u.key} className="p-4 bg-[#211a14] border border-[#c89a54]/20 flex justify-between items-center gap-3">
                      <div>
                        <div className="font-display text-sm text-[#f3ead8]">
                          {u.title} <span className="font-mono-num text-xs text-[#d4a862]">Tier {lvl}/3</span>
                        </div>
                        <p className="text-xs text-[#b5a78e] mt-1">{u.desc}</p>
                      </div>
                      <button
                        disabled={lvl >= 3 || hud.player.money < cost}
                        onClick={() => onUpgradeCamp(u.key)}
                        className={`px-3 py-2 text-xs font-mono-num shrink-0 ${
                          lvl >= 3
                            ? 'bg-[#17120e] text-[#7a6f5f]'
                            : hud.player.money >= cost
                              ? 'bg-[#9c3222] text-white cursor-pointer'
                              : 'bg-[#1b1510] text-[#7a6f5f] cursor-not-allowed'
                        }`}
                      >
                        {lvl >= 3 ? 'Maxed' : `Upgrade $${cost}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {campTab === 'gang' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {hud.gang.map((m) => (
                <div key={m.id} className="p-4 bg-[#211a14] border border-[#c89a54]/20">
                  <div className="flex justify-between items-baseline">
                    <span className="font-display text-sm text-[#e3be6c]">{m.name}</span>
                    <span className="font-mono-num text-xs text-[#cbbd9f]">Trust {m.trust}%</span>
                  </div>
                  <div className="text-xs text-[#a5977f] mb-1.5">{m.role}</div>
                  <p className="text-xs text-[#e3d7c0] leading-relaxed">{m.bio}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* GENERAL STORE */}
      {hud.screen === 'shop' && (
        <div className="w-full max-w-xl bg-[#18130e] border border-[#c89a54]/45 p-6 text-[#f3ead8]">
          <div className="flex justify-between items-center mb-4 border-b border-white/10 pb-3">
            <div>
              <h2 className="font-display text-lg text-[#e3be6c] uppercase">Dusthaven General Store</h2>
              <div className="text-xs font-mono-num text-[#cbbd9f]">Your Cash: ${hud.player.money}</div>
            </div>
            <button onClick={onResume} className="px-4 py-1.5 text-xs bg-[#2c2219] cursor-pointer">
              Leave Store
            </button>
          </div>
          <div className="space-y-2.5">
            {[
              { id: 'ammo_pack', name: 'Frontier Ammunition Bundle (All Guns + Dynamite)', price: 25 },
              { id: 'tonic', name: "Clara's Herbal Tonic (+65 HP)", price: 15 },
              { id: 'salted_beef', name: 'Salted Venison Rations', price: 8 },
              { id: 'gun_oil', name: 'Refined Gun Oil', price: 10 },
              { id: 'oatcake', name: 'Horse Oatcakes', price: 6 }
            ].map((item) => (
              <div key={item.id} className="flex items-center justify-between p-3 bg-[#211a14] border border-white/10">
                <span className="text-sm">{item.name}</span>
                <button
                  disabled={hud.player.money < item.price}
                  onClick={() => onBuyItem(item.id, item.price)}
                  className={`px-3.5 py-1.5 text-xs font-mono-num ${
                    hud.player.money >= item.price
                      ? 'bg-[#9c3222] text-white cursor-pointer'
                      : 'bg-[#17120e] text-[#6d6354] cursor-not-allowed'
                  }`}
                >
                  Buy ${item.price}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SALOON BLACKJACK MINI-GAME */}
      {hud.screen === 'blackjack' && (
        <SaloonBlackjack
          cash={hud.player.money}
          onFinish={onBlackjackResult}
          onClose={onResume}
        />
      )}

      {/* RIVER FISHING MINI-GAME */}
      {hud.screen === 'fishing' && (
        <RiverFishing onResult={onFishingResult} onClose={onResume} />
      )}

      {/* PAUSE, SAVE/LOAD & ENVIRONMENT SETTINGS */}
      {hud.screen === 'paused' && (
        <div className="w-full max-w-2xl bg-[#18130e] border border-[#c89a54]/45 p-6 text-[#f3ead8] space-y-5 max-h-[90vh] overflow-y-auto">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h2 className="font-display text-xl tracking-widest uppercase text-[#e3be6c]">Game Paused</h2>
            <div className="flex gap-2">
              <button
                onClick={onResume}
                className="px-4 py-1.5 text-xs font-display tracking-widest uppercase bg-[#9c3222] text-white cursor-pointer"
              >
                Resume
              </button>
              <button
                onClick={onReturnToTitle}
                className="px-4 py-1.5 text-xs font-display tracking-widest uppercase bg-[#282019] text-[#e3d7c0] cursor-pointer"
              >
                Main Menu
              </button>
            </div>
          </div>

          {/* Save & Load Slots */}
          <div>
            <h3 className="font-display text-xs tracking-widest uppercase text-[#d4a862] mb-2">Save / Load Progress</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {[1, 2, 3].map((slot) => {
                const meta = saveSlots.find((s) => s.slot === slot);
                return (
                  <div key={slot} className="p-3 bg-[#211a14] border border-white/10 text-xs space-y-2">
                    <div className="font-semibold">Slot {slot}</div>
                    <div className="text-[#b5a78e] min-h-[28px]">
                      {meta ? `Ch.${meta.chapter} · ${meta.regionName}` : 'Empty'}
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => onSaveSlot(slot)}
                        className="flex-1 py-1 bg-[#9c3222] text-white cursor-pointer"
                      >
                        Save
                      </button>
                      <button
                        disabled={!meta}
                        onClick={() => meta && onLoadSlot(slot)}
                        className={`flex-1 py-1 ${
                          meta ? 'bg-[#362a20] text-[#f3ead8] cursor-pointer' : 'bg-[#17120e] text-[#6d6354]'
                        }`}
                      >
                        Load
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Graphics, Audio & Atmosphere */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="block text-xs text-[#d4a862] font-display uppercase tracking-wider">Graphics Preset</label>
              <div className="grid grid-cols-5 gap-1">
                {(['low', 'medium', 'high', 'ultra', 'cinematic'] as GraphicsPreset[]).map((p) => (
                  <button
                    key={p}
                    onClick={() => onUpdateSettings({ graphics: p })}
                    className={`py-1.5 text-[11px] capitalize border cursor-pointer ${
                      settings.graphics === p ? 'bg-[#9c3222] text-white border-[#d8895a]' : 'bg-[#211a14] border-white/10'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
              <label className="block text-xs text-[#d4a862] font-display uppercase tracking-wider pt-2">
                Perspective
              </label>
              <div className="flex gap-2">
                <button
                  onClick={() => onUpdateSettings({ firstPerson: false })}
                  className={`flex-1 py-1.5 text-xs border cursor-pointer ${
                    !settings.firstPerson ? 'bg-[#9c3222] text-white border-[#d8895a]' : 'bg-[#211a14] border-white/10'
                  }`}
                >
                  Third-Person
                </button>
                <button
                  onClick={() => onUpdateSettings({ firstPerson: true })}
                  className={`flex-1 py-1.5 text-xs border cursor-pointer ${
                    settings.firstPerson ? 'bg-[#9c3222] text-white border-[#d8895a]' : 'bg-[#211a14] border-white/10'
                  }`}
                >
                  First-Person
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs text-[#d4a862] font-display uppercase tracking-wider">
                Time &amp; Weather
              </label>
              <div className="grid grid-cols-4 gap-1 text-xs">
                {[
                  { label: 'Dawn', h: 6.5 },
                  { label: 'Noon', h: 12.5 },
                  { label: 'Sunset', h: 18.2 },
                  { label: 'Night', h: 22.5 }
                ].map((t) => (
                  <button
                    key={t.label}
                    onClick={() => onSetTime(t.h)}
                    className="py-1.5 bg-[#211a14] hover:bg-[#32271e] border border-white/10 cursor-pointer"
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-1 text-xs pt-1">
                {(['clear', 'rain', 'thunderstorm', 'snow', 'fog', 'dust'] as WeatherType[]).map((w) => (
                  <button
                    key={w}
                    onClick={() => onSetWeather(w)}
                    className={`py-1 capitalize border cursor-pointer ${
                      hud.weather === w ? 'bg-[#9c3222] text-white border-[#d8895a]' : 'bg-[#211a14] border-white/10'
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER */}
      {hud.screen === 'gameover' && (
        <div className="max-w-md w-full bg-[#150f0c] border border-[#9c3222] p-8 text-center space-y-4">
          <h2 className="font-display text-3xl tracking-widest text-[#d45745]">DEAD</h2>
          <p className="text-sm text-[#d6cbb6]">
            The frontier claimed Elias Carter in {hud.region.name}.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <button
              onClick={onNewGame}
              className="px-5 py-2.5 text-xs font-display tracking-widest uppercase bg-[#9c3222] text-white cursor-pointer"
            >
              Restart Story
            </button>
            <button
              onClick={onReturnToTitle}
              className="px-5 py-2.5 text-xs font-display tracking-widest uppercase bg-[#2a2119] text-[#f3ead8] cursor-pointer"
            >
              Title Screen
            </button>
          </div>
        </div>
      )}

      {/* FINAL CHAPTER ENDING */}
      {hud.screen === 'ending' && (
        <div className="max-w-xl w-full bg-[#15110c] border border-[#d4a862]/60 p-8 text-center space-y-4">
          <div className="text-xs font-mono-num tracking-[0.25em] uppercase text-[#d4a862]">
            1898 · Final Chapter Complete
          </div>
          <h2 className="font-display text-2xl tracking-wider text-[#f5ebd8]">{hud.story.title}</h2>
          <p className="text-sm leading-relaxed text-[#ddd0b8]">{hud.story.objective}</p>
          <div className="grid grid-cols-3 gap-2 pt-2 text-xs font-mono-num bg-[#1e1711] p-3 border border-white/10">
            <div>Honor: {hud.player.honor}</div>
            <div>Clues: {hud.story.ledgerClues}/2</div>
            <div>Enemies: {hud.stats.enemiesDefeated}</div>
          </div>
          <div className="flex justify-center gap-3 pt-2">
            <button
              onClick={onResume}
              className="px-5 py-2.5 text-xs font-display tracking-widest uppercase bg-[#9c3222] text-white cursor-pointer"
            >
              Continue Free Roam
            </button>
            <button
              onClick={onReturnToTitle}
              className="px-5 py-2.5 text-xs font-display tracking-widest uppercase bg-[#2a2119] text-[#f3ead8] cursor-pointer"
            >
              Title Screen
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// --- Playable Saloon Blackjack Table ---
const SaloonBlackjack: React.FC<{ cash: number; onFinish: (delta: number) => void; onClose: () => void }> = ({
  cash,
  onFinish,
  onClose
}) => {
  const [bet, setBet] = useState(15);
  const [playerCards, setPlayerCards] = useState<number[]>([]);
  const [dealerCards, setDealerCards] = useState<number[]>([]);
  const [phase, setPhase] = useState<'bet' | 'play' | 'done'>('bet');
  const [msg, setMsg] = useState('Place your frontier wager.');

  const draw = () => Math.min(10, Math.floor(Math.random() * 13) + 1);
  const sum = (cards: number[]) => cards.reduce((a, b) => a + b, 0);

  const deal = () => {
    if (cash < bet) {
      setMsg('Not enough cash for that wager.');
      return;
    }
    const p = [draw(), draw()];
    const d = [draw(), draw()];
    setPlayerCards(p);
    setDealerCards(d);
    setPhase('play');
    setMsg('Hit or Stand?');
  };

  const hit = () => {
    const next = [...playerCards, draw()];
    setPlayerCards(next);
    if (sum(next) > 21) {
      setPhase('done');
      setMsg(`Bust (${sum(next)})! Dealer takes $${bet}.`);
      onFinish(-bet);
    }
  };

  const stand = () => {
    const d = [...dealerCards];
    while (sum(d) < 17) d.push(draw());
    setDealerCards(d);
    const ps = sum(playerCards);
    const ds = sum(d);
    setPhase('done');
    if (ds > 21 || ps > ds) {
      setMsg(`You win $${bet}! (${ps} vs ${ds})`);
      onFinish(bet);
    } else if (ps < ds) {
      setMsg(`Dealer wins (${ds} vs ${ps}).`);
      onFinish(-bet);
    } else {
      setMsg(`Push (${ps} vs ${ds}).`);
    }
  };

  return (
    <div className="w-full max-w-md bg-[#18130e] border border-[#c89a54]/50 p-6 text-[#f3ead8] space-y-4">
      <div className="flex justify-between items-center border-b border-white/10 pb-2">
        <h2 className="font-display text-lg text-[#e3be6c]">Saloon 21 Table</h2>
        <button onClick={onClose} className="text-xs px-3 py-1 bg-[#2a2119] cursor-pointer">
          Leave
        </button>
      </div>
      <div className="text-xs font-mono-num text-[#cbbd9f]">Cash: ${cash} · Current Wager: ${bet}</div>
      <div className="p-4 bg-[#1c3624] border border-[#5a4126] space-y-3 font-mono-num text-sm">
        <div>Dealer: {phase === 'play' ? `${dealerCards[0]} + ?` : `${dealerCards.join(' · ')} (${sum(dealerCards)})`}</div>
        <div>Elias: {playerCards.length ? `${playerCards.join(' · ')} (${sum(playerCards)})` : '—'}</div>
      </div>
      <div className="text-sm text-[#e3be6c]">{msg}</div>
      {phase === 'bet' || phase === 'done' ? (
        <div className="flex gap-2">
          <button onClick={() => setBet(15)} className="px-3 py-2 text-xs bg-[#261e17] cursor-pointer">$15</button>
          <button onClick={() => setBet(35)} className="px-3 py-2 text-xs bg-[#261e17] cursor-pointer">$35</button>
          <button onClick={deal} className="flex-1 py-2 text-xs font-display uppercase bg-[#9c3222] text-white cursor-pointer">
            Deal Hand
          </button>
        </div>
      ) : (
        <div className="flex gap-2">
          <button onClick={hit} className="flex-1 py-2 text-xs font-display uppercase bg-[#9c3222] text-white cursor-pointer">
            Hit
          </button>
          <button onClick={stand} className="flex-1 py-2 text-xs font-display uppercase bg-[#33281e] text-white cursor-pointer">
            Stand
          </button>
        </div>
      )}
    </div>
  );
};

// --- Playable River Fishing Mini-Game ---
const RiverFishing: React.FC<{ onResult: (caught: boolean) => void; onClose: () => void }> = ({
  onResult,
  onClose
}) => {
  const [cursor, setCursor] = useState(50);

  useEffect(() => {
    const start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const t = (now - start) / 1000;
      setCursor(50 + Math.sin(t * 4.2) * 44);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);

  const reelIn = () => {
    const caught = cursor >= 36 && cursor <= 64;
    onResult(caught);
  };

  return (
    <div className="w-full max-w-md bg-[#18130e] border border-[#c89a54]/50 p-6 text-[#f3ead8] space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="font-display text-lg text-[#e3be6c]">Redwood River Fishing</h2>
        <button onClick={onClose} className="text-xs px-3 py-1 bg-[#2a2119] cursor-pointer">
          Pack Rod
        </button>
      </div>
      <p className="text-xs text-[#cbbd9f]">Reel in when the bobber crosses the green strike zone.</p>
      <div className="relative h-6 bg-[#261e17] border border-white/15">
        <div className="absolute top-0 bottom-0 left-[36%] w-[28%] bg-[#3d7a4a]/70" />
        <div
          className="absolute top-0 bottom-0 w-2 bg-[#f3ead8]"
          style={{ left: `calc(${cursor}% - 4px)` }}
        />
      </div>
      <button
        onClick={reelIn}
        className="w-full py-2.5 text-xs font-display tracking-widest uppercase bg-[#9c3222] text-white cursor-pointer"
      >
        Reel In!
      </button>
    </div>
  );
};
