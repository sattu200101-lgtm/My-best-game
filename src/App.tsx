/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { FrontierModals } from './components/FrontierModals';
import { GameplayHud } from './components/GameplayHud';
import { TitleScreen } from './components/TitleScreen';
import { GameEngine } from './game/engine';
import { GameSettings, HudSnapshot, SaveSlotMeta } from './game/types';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [settings, setSettings] = useState<GameSettings>({
    graphics: 'high',
    masterVolume: 0.8,
    musicVolume: 0.65,
    sfxVolume: 0.85,
    muted: false,
    mouseSensitivity: 0.0024,
    firstPerson: false,
    showControlsHint: true
  });
  const [saveSlots, setSaveSlots] = useState<SaveSlotMeta[]>([]);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new GameEngine(mount, (snap) => {
      setHud(snap);
    });
    engineRef.current = engine;
    setSettings(engine.getSettings());
    setSaveSlots(engine.listSaveSlots());

    const canvas = mount.querySelector('canvas');
    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => setContextLost(false);
    canvas?.addEventListener('webglcontextlost', onLost);
    canvas?.addEventListener('webglcontextrestored', onRestored);

    return () => {
      canvas?.removeEventListener('webglcontextlost', onLost);
      canvas?.removeEventListener('webglcontextrestored', onRestored);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleUpdateSettings = (next: Partial<GameSettings>) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.updateSettings(next);
    setSettings({ ...engine.getSettings() });
  };

  const handleSaveSlot = (slot: number) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.saveToSlot(slot);
    setSaveSlots(engine.listSaveSlots());
  };

  const handleLoadSlot = (slot: number) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.loadFromSlot(slot);
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0e0b08]">
      {/* Isolated WebGL Canvas Mount */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0e0b08] text-[#f3ead8] p-6 text-center">
          <div className="max-w-md space-y-2 border border-[#c89a54]/40 p-6 bg-[#18130e]">
            <h2 className="font-display text-lg text-[#e3be6c]">Graphics Context Interrupted</h2>
            <p className="text-sm text-[#cbbd9f]">Restoring 3D Frontier viewport…</p>
          </div>
        </div>
      )}

      {hud?.screen === 'title' && (
        <TitleScreen
          saveSlots={saveSlots}
          settings={settings}
          onNewGame={() => engineRef.current?.startNewGame()}
          onLoadSlot={handleLoadSlot}
          onUpdateSettings={handleUpdateSettings}
        />
      )}

      {hud && hud.screen === 'playing' && (
        <GameplayHud
          hud={hud}
          muted={settings.muted}
          onToggleMute={() => handleUpdateSettings({ muted: !settings.muted })}
          onAdvanceDialogue={(choice) => engineRef.current?.advanceDialogue(choice)}
        />
      )}

      {hud && (
        <FrontierModals
          hud={hud}
          settings={settings}
          saveSlots={saveSlots}
          onResume={() => engineRef.current?.resumeGame()}
          onNewGame={() => engineRef.current?.startNewGame()}
          onReturnToTitle={() => engineRef.current?.openScreen('title')}
          onSaveSlot={handleSaveSlot}
          onLoadSlot={handleLoadSlot}
          onUpdateSettings={handleUpdateSettings}
          onFastTravel={(x, z, label) => engineRef.current?.fastTravelTo(x, z, label)}
          onUseItem={(id) => engineRef.current?.useInventoryItem(id)}
          onBrushHorse={() => engineRef.current?.brushHorse()}
          onChangeBreed={(b) => engineRef.current?.changeHorseBreed(b)}
          onUpgradeCamp={(part) => engineRef.current?.upgradeCamp(part)}
          onDonateCamp={() => engineRef.current?.donateToCamp()}
          onRestCamp={() => engineRef.current?.restAtCamp()}
          onBuyItem={(id, price) => engineRef.current?.buyShopItem(id, price)}
          onBlackjackResult={(delta) => engineRef.current?.resolveBlackjackResult(delta)}
          onFishingResult={(caught) => engineRef.current?.resolveFishingCatch(caught)}
          onSetWeather={(w) => engineRef.current?.setWeather(w)}
          onSetTime={(h) => engineRef.current?.setTimeOfDay(h)}
        />
      )}
    </div>
  );
}
