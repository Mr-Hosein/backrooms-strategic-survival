import React, { useState } from "react";
import { Player, Weapon } from "../types";
import { sound } from "../utils/audio";
import { Zap, Heart, ShieldAlert, Sparkles, Hammer, Shield, Wrench } from "lucide-react";

interface SurvivalPanelProps {
  player: Player;
  setPlayer: React.Dispatch<React.SetStateAction<Player>>;
  weapons: Weapon[];
  setWeapons: React.Dispatch<React.SetStateAction<Weapon[]>>;
  activeWeapon: Weapon;
  addLog: (text: string, type: "system" | "survivor" | "player" | "anomaly") => void;
}

export const SurvivalPanel: React.FC<SurvivalPanelProps> = ({
  player,
  setPlayer,
  weapons,
  setWeapons,
  activeWeapon,
  addLog,
}) => {
  const [activeTab, setActiveTab] = useState<"craft" | "workbench">("craft");

  const handleUpgradeDamage = () => {
    const currentLvl = activeWeapon.damageLevel || 0;
    if (currentLvl >= 5) return;
    const cost = 15 + 5 * currentLvl;
    if (player.scrap < cost) {
      addLog(`Need ${cost} scrap to upgrade damage.`, "system");
      sound.playClick();
      return;
    }

    sound.playPickup();
    setPlayer((prev) => ({ ...prev, scrap: prev.scrap - cost }));
    
    const bonus = activeWeapon.id === "fists" || activeWeapon.id === "screwdriver" ? 2 
                : activeWeapon.id === "shotgun" ? 8 
                : Math.max(3, Math.round(activeWeapon.damage * 0.15));

    setWeapons((prev) =>
      prev.map((w) => {
        if (w.id === activeWeapon.id) {
          return {
            ...w,
            damageLevel: currentLvl + 1,
            damage: w.damage + bonus,
          };
        }
        return w;
      })
    );
    addLog(`WORKBENCH: Upgraded ${activeWeapon.name} Damage to Lv.${currentLvl + 1} (+${bonus} DMG)!`, "system");
  };

  const handleUpgradeFireRate = () => {
    const currentLvl = activeWeapon.fireRateLevel || 0;
    if (currentLvl >= 5) return;
    const cost = 12 + 4 * currentLvl;
    if (player.scrap < cost) {
      addLog(`Need ${cost} scrap to upgrade action speed.`, "system");
      sound.playClick();
      return;
    }

    sound.playPickup();
    setPlayer((prev) => ({ ...prev, scrap: prev.scrap - cost }));

    setWeapons((prev) =>
      prev.map((w) => {
        if (w.id === activeWeapon.id) {
          const nextRefire = Math.max(50, Math.round(w.fireRate * 0.82));
          return {
            ...w,
            fireRateLevel: currentLvl + 1,
            fireRate: nextRefire,
          };
        }
        return w;
      })
    );
    addLog(`WORKBENCH: Upgraded ${activeWeapon.name} Action Speed to Lv.${currentLvl + 1} (Fires Faster)!`, "system");
  };

  // Drink Almond Water
  const handleDrinkAlmondWater = () => {
    // Check if player has almond water ammo or items?
    // Let's check the ammo of Almond Water Launcher OR store a custom inventory counter.
    // Let's use the Liquid Almond reserve as Almond Water bottles to simplify.
    // Each Almond Water consumes 15 units of almond launcher reserve ammo!
    const launcherWeapon = weapons.find((w) => w.id === "almond_launcher");
    
    if (player.health >= player.maxHealth && player.sanity >= player.maxSanity) {
      addLog("Your vitals are already completely stable.", "system");
      return;
    }

    if (launcherWeapon && launcherWeapon.reserveAmmo >= 15) {
      sound.playHeal();
      
      // Consume 15 almond water liquid units
      setWeapons((prev) =>
        prev.map((w) => (w.id === "almond_launcher" ? { ...w, reserveAmmo: w.reserveAmmo - 15 } : w))
      );

      setPlayer((prev) => ({
        ...prev,
        health: Math.min(prev.maxHealth, prev.health + 35),
        sanity: Math.min(prev.maxSanity, prev.sanity + 25),
      }));

      addLog("Gulp... Drank purified Almond Water. Health and Sanity restored!", "system");
    } else {
      addLog("No Almond Water left! Find bottles or craft some using Scrap.", "system");
      sound.playClick();
    }
  };

  // Charge flashlight battery
  const handleUseBattery = () => {
    if (player.battery >= 100) {
      addLog("Flashlight battery is already at maximum capacity.", "system");
      return;
    }

    if (player.batteries > 0) {
      sound.playPickup();
      setPlayer((prev) => ({
        ...prev,
        batteries: prev.batteries - 1,
        battery: Math.min(100, prev.battery + 40),
      }));
      addLog("Inserted Lithium Battery. Flashlight recharged (+40%).", "system");
    } else {
      addLog("No spare lithium batteries. Craft one using Metal Scrap or scavenge lockers!", "system");
      sound.playClick();
    }
  };

  // Crafting items
  const craftItem = (itemType: "battery" | "ammo_9mm" | "ammo_shell" | "almond") => {
    let cost = 10;
    let desc = "";

    if (itemType === "battery") {
      cost = 12;
      desc = "Lithium Battery Cell (+1 Inventory Battery)";
    } else if (itemType === "ammo_9mm") {
      cost = 10;
      desc = "9mm Clip (+12 rounds)";
    } else if (itemType === "ammo_shell") {
      cost = 15;
      desc = "Shotgun Shell Box (+4 shells)";
    } else if (itemType === "almond") {
      cost = 20;
      desc = "Purified Almond Water Bottle (+25 liquid units)";
    }

    if (player.scrap < cost) {
      addLog(`Insufficient metal scrap. Need ${cost} scrap (Have: ${player.scrap}).`, "system");
      sound.playClick();
      return;
    }

    sound.playPickup();

    // Deduct scrap and add battery to player's inventory
    setPlayer((prev) => ({
      ...prev,
      scrap: prev.scrap - cost,
      batteries: itemType === "battery" ? prev.batteries + 1 : prev.batteries,
    }));

    // Add to weapon reserve
    setWeapons((prev) =>
      prev.map((w) => {
        if (itemType === "battery" && w.id === "taser") {
          return { ...w, reserveAmmo: w.reserveAmmo + 1 };
        }
        if (itemType === "ammo_9mm" && w.ammoType === "9mm") {
          return { ...w, reserveAmmo: w.reserveAmmo + 12 };
        }
        if (itemType === "ammo_shell" && w.ammoType === "shell") {
          return { ...w, reserveAmmo: w.reserveAmmo + 4 };
        }
        if (itemType === "almond" && w.id === "almond_launcher") {
          return { ...w, reserveAmmo: w.reserveAmmo + 25 };
        }
        return w;
      })
    );

    addLog(`SUCCESSFULLY CRAFTED: ${desc}!`, "system");
  };

  // Quick select equipped weapon
  const equipWeapon = (id: string) => {
    sound.playClick();
    setPlayer((prev) => ({ ...prev, activeWeaponId: id }));
    addLog(`Equipped Weapon: ${weapons.find((w) => w.id === id)?.name}`, "system");
  };

  // Get total Almond Water bottles remaining (represented as launcher reserve units / 15)
  const almondLauncher = weapons.find((w) => w.id === "almond_launcher");
  const almondBottles = almondLauncher ? Math.floor(almondLauncher.reserveAmmo / 15) : 0;

  // Get battery counts
  const spareBatteries = player.batteries;

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 h-full bg-stone-900 border-2 border-stone-800 p-4 rounded-lg text-stone-200 font-mono">
      {/* Vitals Left Column */}
      <div className="md:col-span-4 bg-stone-950 p-3 rounded border border-stone-800/80 flex flex-col justify-between">
        <div>
          <div className="text-stone-400 text-2xs uppercase tracking-wider mb-2 border-b border-stone-800 pb-1 flex items-center gap-1">
            <Heart className="w-3.5 h-3.5 text-red-500" /> Player Status Metrics
          </div>

          {/* Health Bar */}
          <div className="mb-3">
            <div className="flex justify-between text-2xs mb-1">
              <span>VITAL HEALTH</span>
              <span className={player.health < 30 ? "text-red-500 animate-pulse font-bold" : "text-red-400"}>
                {player.health} / {player.maxHealth} HP
              </span>
            </div>
            <div className="h-4 bg-stone-900 rounded border border-stone-800 overflow-hidden p-0.5">
              <div
                className={`h-full rounded-2xs transition-all duration-300 ${
                  player.health < 30 ? "bg-red-600 animate-pulse" : "bg-red-500"
                }`}
                style={{ width: `${player.health}%` }}
              />
            </div>
          </div>

          {/* Sanity Bar */}
          <div className="mb-3">
            <div className="flex justify-between text-2xs mb-1">
              <span>COGNITIVE SANITY</span>
              <span className={player.sanity < 30 ? "text-fuchsia-500 animate-pulse font-bold" : "text-fuchsia-400"}>
                {Math.round(player.sanity)}%
              </span>
            </div>
            <div className="h-4 bg-stone-900 rounded border border-stone-800 overflow-hidden p-0.5">
              <div
                className="h-full bg-fuchsia-600 rounded-2xs transition-all duration-300"
                style={{ width: `${player.sanity}%` }}
              />
            </div>
            {player.sanity < 30 && (
              <div className="text-2xs text-fuchsia-400/80 mt-1 flex items-center gap-1 leading-tight animate-pulse">
                <ShieldAlert className="w-3 h-3 flex-shrink-0" /> Auditory delusions detected.
              </div>
            )}
          </div>

          {/* Stamina Bar */}
          <div className="mb-3">
            <div className="flex justify-between text-2xs mb-1">
              <span>STAMINA (SPRINT)</span>
              <span className="text-emerald-400">{Math.round(player.stamina)}%</span>
            </div>
            <div className="h-4 bg-stone-900 rounded border border-stone-800 overflow-hidden p-0.5">
              <div
                className="h-full bg-emerald-500 rounded-2xs transition-all duration-300"
                style={{ width: `${player.stamina}%` }}
              />
            </div>
          </div>

          {/* Flashlight Battery */}
          <div className="mb-3">
            <div className="flex justify-between text-2xs mb-1">
              <span>FLASHLIGHT CELL</span>
              <span className={player.battery < 20 ? "text-amber-500 animate-pulse font-bold" : "text-cyan-400"}>
                {Math.round(player.battery)}%
              </span>
            </div>
            <div className="h-4 bg-stone-900 rounded border border-stone-800 overflow-hidden p-0.5">
              <div
                className={`h-full rounded-2xs transition-all duration-300 ${
                  player.battery < 20 ? "bg-amber-500 animate-pulse" : "bg-cyan-500"
                }`}
                style={{ width: `${player.battery}%` }}
              />
            </div>
          </div>
        </div>

        {/* Quick Action Consumables */}
        <div className="mt-4 border-t border-stone-800 pt-3 space-y-2">
          <div className="text-2xs text-stone-500">CONSUMABLES INDEX</div>
          
          <button
            onClick={handleDrinkAlmondWater}
            disabled={almondBottles <= 0}
            className="w-full flex justify-between items-center text-xs bg-stone-900 hover:bg-stone-850 active:bg-stone-800 disabled:opacity-40 disabled:hover:bg-stone-900 border border-stone-800 hover:border-sky-500/50 p-2 rounded transition text-sky-400"
          >
            <span>🥤 Drink Almond Water</span>
            <span className="font-bold">x{almondBottles}</span>
          </button>

          <button
            onClick={handleUseBattery}
            disabled={spareBatteries <= 0}
            className="w-full flex justify-between items-center text-xs bg-stone-900 hover:bg-stone-850 active:bg-stone-800 disabled:opacity-40 disabled:hover:bg-stone-900 border border-stone-800 hover:border-cyan-500/50 p-2 rounded transition text-cyan-400"
          >
            <span>🔋 Insert Flashlight Battery</span>
            <span className="font-bold">x{spareBatteries}</span>
          </button>
        </div>
      </div>

      {/* Strategic Arsenal Middle Column */}
      <div className="md:col-span-4 bg-stone-950 p-3 rounded border border-stone-800/80 flex flex-col justify-between">
        <div>
          <div className="text-stone-400 text-2xs uppercase tracking-wider mb-2 border-b border-stone-800 pb-1 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" /> Strategic Arsenal (10 Slots)
          </div>

          {/* Scrollable grid of the 10 distinct weapons */}
          <div className="grid grid-cols-2 gap-1.5 max-h-[195px] overflow-y-auto pr-1">
            {weapons.map((w) => {
              const isActive = w.id === activeWeapon.id;
              const hasAmmo = w.type === "melee" || w.ammoInClip > 0 || w.reserveAmmo > 0;
              return (
                <button
                  key={w.id}
                  onClick={() => equipWeapon(w.id)}
                  className={`relative p-1.5 border rounded flex flex-col text-left transition-all ${
                    isActive
                      ? "bg-amber-950/40 border-amber-500 text-amber-300 shadow-inner"
                      : "bg-stone-900 border-stone-800 text-stone-300 hover:border-stone-700 hover:text-white"
                  }`}
                >
                  <div className="flex justify-between items-center w-full mb-0.5">
                    <span className="text-3xs font-bold truncate max-w-[70px] uppercase">{w.name}</span>
                    <span className="text-3xs text-stone-500">{w.icon}</span>
                  </div>

                  {w.type !== "melee" ? (
                    <div className="text-4xs text-stone-400 flex justify-between items-center mt-1 w-full">
                      <span>Clip: {w.ammoInClip}/{w.clipSize}</span>
                      <span className="text-stone-500">Res: {w.reserveAmmo}</span>
                    </div>
                  ) : (
                    <span className="text-4xs text-stone-500 mt-1">Stamina: {w.staminaCost}%</span>
                  )}

                  {isActive && (
                    <span className="absolute bottom-1 right-1 text-4xs bg-amber-500 text-stone-950 px-1 font-bold rounded-2xs">
                      EQ
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Weapon Stats Card */}
        <div className="mt-4 border-t border-stone-800 pt-3 bg-stone-900/40 p-2 rounded border border-stone-800/60">
          <div className="text-3xs font-bold uppercase text-amber-400 mb-0.5 flex items-center gap-1">
            Weapon Spec: {activeWeapon.name} {activeWeapon.icon}
          </div>
          <p className="text-4xs text-stone-400 mb-1 leading-relaxed">{activeWeapon.desc}</p>
          <div className="grid grid-cols-3 gap-1 text-4xs text-stone-400 border-t border-stone-800/40 pt-1.5 mt-1">
            <div>
              <span className="text-stone-500">DMG:</span> {activeWeapon.damage}
            </div>
            <div>
              <span className="text-stone-500">RNG:</span> {activeWeapon.range}m
            </div>
            <div>
              <span className="text-stone-500">TYPE:</span> {activeWeapon.type.toUpperCase()}
            </div>
          </div>
        </div>
      </div>

      {/* Crafting & Scrap Right Column (Dual-tab Crafting & Weapon Workbench) */}
      <div className="md:col-span-4 bg-stone-950 p-3 rounded border border-stone-800/80 flex flex-col justify-between" id="right-col-panel">
        <div>
          {/* Tabs header */}
          <div className="flex border-b border-stone-800 pb-1.5 mb-2.5 justify-between items-center">
            <div className="flex gap-2">
              <button
                onClick={() => { sound.playClick(); setActiveTab("craft"); }}
                className={`text-2xs font-mono font-semibold uppercase tracking-wider px-2 py-0.5 rounded flex items-center gap-1 transition ${
                  activeTab === "craft"
                    ? "bg-blue-900/45 text-blue-400 border border-blue-800/60"
                    : "text-stone-500 hover:text-stone-300"
                }`}
                id="tab-craft-btn"
              >
                <Hammer className="w-3 h-3" /> Craft
              </button>
              <button
                onClick={() => { sound.playClick(); setActiveTab("workbench"); }}
                className={`text-2xs font-mono font-semibold uppercase tracking-wider px-2 py-0.5 rounded flex items-center gap-1 transition ${
                  activeTab === "workbench"
                    ? "bg-amber-900/40 text-amber-400 border border-amber-800/50"
                    : "text-stone-500 hover:text-stone-300"
                }`}
                id="tab-workbench-btn"
              >
                <Wrench className="w-3 h-3" /> Upgrade
              </button>
            </div>
            <span className="text-amber-400 bg-stone-900 border border-stone-800 px-1.5 py-0.5 rounded text-3xs font-bold flex items-center gap-0.5 font-mono">
              🔩 {player.scrap} SCP
            </span>
          </div>

          {activeTab === "craft" ? (
            <>
              <p className="text-4xs text-stone-500 mb-3 leading-tight font-mono">
                Repurpose raw metal plates recovered from lockers and elevator shafts into ammo and battery supplies.
              </p>

              <div className="space-y-1.5">
                {/* Battery craft */}
                <div className="flex justify-between items-center bg-stone-900/60 p-1.5 rounded border border-stone-800 text-xs" id="craft-item-battery">
                  <div className="flex flex-col text-left">
                    <span className="text-3xs text-stone-200">🔋 Flashlight Cell</span>
                    <span className="text-4xs text-stone-500">Gives +1 Spare cell</span>
                  </div>
                  <button
                    onClick={() => craftItem("battery")}
                    className="text-4xs bg-blue-900/30 text-blue-400 hover:bg-blue-900/50 hover:text-blue-300 border border-blue-500/30 px-2 py-1 rounded transition font-bold"
                  >
                    12 Scrap
                  </button>
                </div>

                {/* 9mm clip craft */}
                <div className="flex justify-between items-center bg-stone-900/60 p-1.5 rounded border border-stone-800 text-xs" id="craft-item-9mm">
                  <div className="flex flex-col text-left">
                    <span className="text-3xs text-stone-200">🔫 9mm Pistol Clip</span>
                    <span className="text-4xs text-stone-500">Gives +12 bullets</span>
                  </div>
                  <button
                    onClick={() => craftItem("ammo_9mm")}
                    className="text-4xs bg-blue-900/30 text-blue-400 hover:bg-blue-900/50 hover:text-blue-300 border border-blue-500/30 px-2 py-1 rounded transition font-bold"
                  >
                    10 Scrap
                  </button>
                </div>

                {/* Shotgun shells craft */}
                <div className="flex justify-between items-center bg-stone-900/60 p-1.5 rounded border border-stone-800 text-xs" id="craft-item-shells">
                  <div className="flex flex-col text-left">
                    <span className="text-3xs text-stone-200">💥 Shotgun Shells</span>
                    <span className="text-4xs text-stone-500">Gives +4 heavy shells</span>
                  </div>
                  <button
                    onClick={() => craftItem("ammo_shell")}
                    className="text-4xs bg-blue-900/30 text-blue-400 hover:bg-blue-900/50 hover:text-blue-300 border border-blue-500/30 px-2 py-1 rounded transition font-bold"
                  >
                    15 Scrap
                  </button>
                </div>

                {/* Almond Water concentration craft */}
                <div className="flex justify-between items-center bg-stone-900/60 p-1.5 rounded border border-stone-800 text-xs" id="craft-item-almond">
                  <div className="flex flex-col text-left">
                    <span className="text-3xs text-stone-200">🥤 Almond Water</span>
                    <span className="text-4xs text-stone-500">Gives +25 Liquid units</span>
                  </div>
                  <button
                    onClick={() => craftItem("almond")}
                    className="text-4xs bg-blue-900/30 text-blue-400 hover:bg-blue-900/50 hover:text-blue-300 border border-blue-500/30 px-2 py-1 rounded transition font-bold"
                  >
                    20 Scrap
                  </button>
                </div>
              </div>
            </>
          ) : (
            // WORKBENCH TAB
            <div className="space-y-3 font-mono" id="workbench-panel">
              <div className="bg-stone-900/80 p-2 rounded border border-amber-500/10 text-left">
                <div className="text-4xs text-amber-500 font-bold uppercase tracking-wider mb-1">🛠️ ACTIVE WORKBENCH</div>
                <div className="flex justify-between items-center">
                  <div className="text-xs font-bold text-stone-100 flex items-center gap-1.5">
                    <span className="text-lg">{activeWeapon.icon}</span>
                    <span>{activeWeapon.name}</span>
                  </div>
                  <span className="text-4xs text-stone-500 uppercase px-1.5 py-0.5 rounded bg-stone-950 border border-stone-800">{activeWeapon.type}</span>
                </div>
              </div>

              {/* UPGRADE LIST */}
              <div className="space-y-2.5">
                {/* Upgrade 1: Damage */}
                <div className="bg-stone-900/40 p-2 rounded border border-stone-850 flex flex-col text-left" id="upgrade-damage-item">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-3xs font-bold text-stone-200 uppercase tracking-wide">💥 Strike Force (Damage)</span>
                    <span className="text-4xs text-amber-400 font-bold">
                      {(activeWeapon.damageLevel || 0) >= 5 ? "MAX LEVEL" : `LV. ${activeWeapon.damageLevel || 0} / 5`}
                    </span>
                  </div>
                  
                  {/* Stats comparison & bar */}
                  <div className="flex justify-between text-4xs text-stone-500 mb-1.5">
                    <span>Current: <strong className="text-stone-300">{activeWeapon.damage} DMG</strong></span>
                    {(activeWeapon.damageLevel || 0) < 5 && (
                      <span>Next: <strong className="text-amber-400">+{
                        activeWeapon.id === "fists" || activeWeapon.id === "screwdriver" ? 2 
                        : activeWeapon.id === "shotgun" ? 8 
                        : Math.max(3, Math.round(activeWeapon.damage * 0.15))
                      } DMG</strong></span>
                    )}
                  </div>

                  {/* Level dots */}
                  <div className="flex gap-1 mb-2">
                    {[1, 2, 3, 4, 5].map((dot) => (
                      <span
                        key={dot}
                        className={`h-1.5 flex-1 rounded-full ${
                          dot <= (activeWeapon.damageLevel || 0)
                            ? "bg-amber-500"
                            : "bg-stone-800"
                        }`}
                      />
                    ))}
                  </div>

                  {(activeWeapon.damageLevel || 0) < 5 ? (
                    <button
                      onClick={handleUpgradeDamage}
                      disabled={player.scrap < (15 + 5 * (activeWeapon.damageLevel || 0))}
                      className="w-full text-4xs py-1.5 rounded font-bold uppercase tracking-wider text-center transition border border-amber-600/30 bg-amber-950/25 text-amber-400 hover:bg-amber-950/45 disabled:opacity-40 disabled:hover:bg-transparent"
                    >
                      Calibrate Caliber ({15 + 5 * (activeWeapon.damageLevel || 0)} Scrap)
                    </button>
                  ) : (
                    <div className="w-full text-center text-4xs py-1 text-stone-500 bg-stone-900/50 border border-stone-850 rounded uppercase tracking-wider font-bold">
                      Caliber Maximized
                    </div>
                  )}
                </div>

                {/* Upgrade 2: Fire rate / reload speed */}
                <div className="bg-stone-900/40 p-2 rounded border border-stone-850 flex flex-col text-left" id="upgrade-speed-item">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-3xs font-bold text-stone-200 uppercase tracking-wide">⚡ Action Tuning (Refire)</span>
                    <span className="text-4xs text-amber-400 font-bold">
                      {(activeWeapon.fireRateLevel || 0) >= 5 ? "MAX LEVEL" : `LV. ${activeWeapon.fireRateLevel || 0} / 5`}
                    </span>
                  </div>
                  
                  {/* Stats comparison & bar */}
                  <div className="flex justify-between text-4xs text-stone-500 mb-1.5">
                    <span>Delay: <strong className="text-stone-300">{activeWeapon.fireRate}ms</strong></span>
                    {(activeWeapon.fireRateLevel || 0) < 5 && (
                      <span>Next: <strong className="text-amber-400">{Math.max(50, Math.round(activeWeapon.fireRate * 0.82))}ms</strong></span>
                    )}
                  </div>

                  {/* Level dots */}
                  <div className="flex gap-1 mb-2">
                    {[1, 2, 3, 4, 5].map((dot) => (
                      <span
                        key={dot}
                        className={`h-1.5 flex-1 rounded-full ${
                          dot <= (activeWeapon.fireRateLevel || 0)
                            ? "bg-amber-500"
                            : "bg-stone-800"
                        }`}
                      />
                    ))}
                  </div>

                  {(activeWeapon.fireRateLevel || 0) < 5 ? (
                    <button
                      onClick={handleUpgradeFireRate}
                      disabled={player.scrap < (12 + 4 * (activeWeapon.fireRateLevel || 0))}
                      className="w-full text-4xs py-1.5 rounded font-bold uppercase tracking-wider text-center transition border border-amber-600/30 bg-amber-950/25 text-amber-400 hover:bg-amber-950/45 disabled:opacity-40 disabled:hover:bg-transparent"
                    >
                      Refine Action ({12 + 4 * (activeWeapon.fireRateLevel || 0)} Scrap)
                    </button>
                  ) : (
                    <div className="w-full text-center text-4xs py-1 text-stone-500 bg-stone-900/50 border border-stone-850 rounded uppercase tracking-wider font-bold">
                      Action Maximized
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Tip section */}
        <div className="text-4xs text-stone-500/80 mt-2 bg-stone-900/20 p-1.5 border border-stone-850 rounded leading-tight flex gap-1 items-center">
          <Shield className="w-3.5 h-3.5 text-stone-600 flex-shrink-0" />
          <span>Fists or Screwdrivers do not consume ammunition but require stamina to swing!</span>
        </div>
      </div>
    </div>
  );
};
