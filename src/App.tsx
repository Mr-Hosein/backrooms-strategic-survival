import { useState, useEffect } from "react";
import { Player, Level, Weapon, ChatMessage } from "./types";
import { generateFloor } from "./utils/procedural";
import { sound } from "./utils/audio";
import { GameCanvas } from "./components/GameCanvas";
import { SurvivalPanel } from "./components/SurvivalPanel";
import { RadioChat } from "./components/RadioChat";
import { Radio, ShieldAlert, Sparkles, Volume2, VolumeX, Eye, Info, RefreshCw } from "lucide-react";

// The 10 specialized weapons configuration
const INITIAL_WEAPONS: Weapon[] = [
  {
    id: "fists",
    name: "Bare Fists",
    type: "melee",
    damage: 8,
    range: 0.6,
    staminaCost: 10,
    ammoType: "none",
    ammoInClip: 0,
    clipSize: 0,
    maxReserve: 0,
    reserveAmmo: 0,
    fireRate: 350,
    lastFireTime: 0,
    desc: "Your default self-defense. Short range, consumes high physical stamina to swing.",
    icon: "✊",
    soundType: "punch",
  },
  {
    id: "screwdriver",
    name: "Screwdriver",
    type: "melee",
    damage: 15,
    range: 0.7,
    staminaCost: 6,
    ammoType: "none",
    ammoInClip: 0,
    clipSize: 0,
    maxReserve: 0,
    reserveAmmo: 0,
    fireRate: 200,
    lastFireTime: 0,
    desc: "Fast stabbing speed, low stamina cost. Excellent for penetrating Wretch armor.",
    icon: "🪛",
    soundType: "swing",
  },
  {
    id: "pipe",
    name: "Lead Pipe",
    type: "melee",
    damage: 24,
    range: 0.9,
    staminaCost: 16,
    ammoType: "none",
    ammoInClip: 0,
    clipSize: 0,
    maxReserve: 0,
    reserveAmmo: 0,
    fireRate: 500,
    lastFireTime: 0,
    desc: "Improvised metal piping. Medium swing speed, delivers high physical knockback stuns.",
    icon: "🥖",
    soundType: "swing",
  },
  {
    id: "axe",
    name: "Fire Axe",
    type: "melee",
    damage: 48,
    range: 1.1,
    staminaCost: 32,
    ammoType: "none",
    ammoInClip: 0,
    clipSize: 0,
    maxReserve: 0,
    reserveAmmo: 0,
    fireRate: 850,
    lastFireTime: 0,
    desc: "Heavy emergency axe. Devastating close-quarter damage, splits lockers open instantly.",
    icon: "🪓",
    soundType: "swing",
  },
  {
    id: "pistol",
    name: "M1911 Pistol",
    type: "ranged",
    damage: 22,
    range: 6.0,
    staminaCost: 0,
    ammoType: "9mm",
    ammoInClip: 7,
    clipSize: 7,
    maxReserve: 84,
    reserveAmmo: 14,
    fireRate: 400,
    lastFireTime: 0,
    desc: "Reliable military sidearm. Quick reload cycle, fires scarce 9mm ammo cartridges.",
    icon: "🔫",
    soundType: "pistol",
  },
  {
    id: "shotgun",
    name: "DB Shotgun",
    type: "ranged",
    damage: 75,
    range: 3.5,
    staminaCost: 0,
    ammoType: "shell",
    ammoInClip: 2,
    clipSize: 2,
    maxReserve: 16,
    reserveAmmo: 4,
    fireRate: 600,
    lastFireTime: 0,
    desc: "Double-barrel shotgun. Blasts close range targets into oblivion with huge stuns.",
    icon: "💥",
    soundType: "shotgun",
  },
  {
    id: "smg",
    name: "Compact SMG",
    type: "ranged",
    damage: 13,
    range: 5.5,
    staminaCost: 0,
    ammoType: "9mm",
    ammoInClip: 30,
    clipSize: 30,
    maxReserve: 120,
    reserveAmmo: 30,
    fireRate: 110,
    lastFireTime: 0,
    desc: "Fully automatic submachine gun. High cyclic rate of fire, runs out of clips quickly.",
    icon: "🔥",
    soundType: "smg",
  },
  {
    id: "taser",
    name: "Volt Taser",
    type: "utility",
    damage: 2,
    range: 2.2,
    staminaCost: 0,
    ammoType: "battery",
    ammoInClip: 1,
    clipSize: 1,
    maxReserve: 5,
    reserveAmmo: 1,
    fireRate: 1000,
    lastFireTime: 0,
    desc: "Discharges high-voltage stun nodes. Paralyzes entities for 4 seconds. Quiet.",
    icon: "⚡",
    soundType: "taser",
  },
  {
    id: "almond_launcher",
    name: "Almond Cannon",
    type: "launcher",
    damage: 32,
    range: 4.5,
    staminaCost: 0,
    ammoType: "almond",
    ammoInClip: 50,
    clipSize: 50,
    maxReserve: 150,
    reserveAmmo: 50,
    fireRate: 250,
    lastFireTime: 0,
    desc: "Shoots high-pressure Almond Water streams. Purifies anomalies, heals survivors.",
    icon: "🥤",
    soundType: "splash",
  },
  {
    id: "flare_gun",
    name: "Flare Gun",
    type: "flare",
    damage: 10,
    range: 7.0,
    staminaCost: 0,
    ammoType: "flare",
    ammoInClip: 1,
    clipSize: 1,
    maxReserve: 6,
    reserveAmmo: 2,
    fireRate: 1500,
    lastFireTime: 0,
    desc: "Fires glowing magnesium flares. Illuminates deep rooms, panicking dark beasts.",
    icon: "🚨",
    soundType: "flare",
  },
];

export default function App() {
  const [gameState, setGameState] = useState<"menu" | "playing" | "gameover" | "victory">("menu");
  const [player, setPlayer] = useState<Player>({
    x: 3.5,
    y: 3.5,
    angle: 0,
    health: 100,
    maxHealth: 100,
    sanity: 100,
    maxSanity: 100,
    stamina: 100,
    maxStamina: 100,
    battery: 100,
    batteries: 1,
    scrap: 20,
    activeWeaponId: "fists",
    currentFloor: 0,
    isFlashlightOn: true,
    score: 0,
    kills: 0,
  });

  const [weapons, setWeapons] = useState<Weapon[]>(INITIAL_WEAPONS);
  const [level, setLevel] = useState<Level | null>(null);
  const [chatLogs, setChatLogs] = useState<ChatMessage[]>([]);
  const [isMuted, setIsMuted] = useState(false);

  // Mic states
  const [micActive, setMicActive] = useState(false);
  const [micVolume, setMicVolume] = useState(0);

  // Generate / Load Level
  useEffect(() => {
    if (gameState === "playing") {
      const seed = 42 + player.currentFloor * 777;
      const nextLevel = generateFloor(player.currentFloor, seed);
      setLevel(nextLevel);

      // Spawn player in empty cell
      let pSpawned = false;
      for (let y = 1; y < nextLevel.height - 1; y++) {
        for (let x = 1; x < nextLevel.width - 1; x++) {
          if (nextLevel.grid[y][x].type === "empty") {
            setPlayer((prev) => ({
              ...prev,
              x: x + 0.5,
              y: y + 0.5,
              angle: 0,
            }));
            pSpawned = true;
            break;
          }
        }
        if (pSpawned) break;
      }

      // Play level start hum
      sound.playRadioBeep();
      sound.setHumPitch(nextLevel.ambientHumPitch);
      addLog(`SYSTEM: Procedural Floor Loaded - ${nextLevel.name}. Escaping down is mandatory.`, "system");
    }
  }, [player.currentFloor, gameState]);

  // Handle Mute Button
  const toggleMute = () => {
    const muted = sound.toggleMute();
    setIsMuted(muted);
  };

  // Add a line to chat log
  const addLog = (text: string, type: "system" | "survivor" | "player" | "anomaly") => {
    const sender =
      type === "system"
        ? "TRANS-SYSTEM"
        : type === "player"
        ? "DISPATCH (YOU)"
        : type === "anomaly"
        ? "ANOMALY SIGNAL"
        : "LOST SQUAD RADIO";

    const frequency = level?.survivors[0]?.frequency || 144.1;

    const newMsg: ChatMessage = {
      id: `msg_${Date.now()}_${Math.random()}`,
      sender,
      text,
      frequency,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      type,
      signalStrength: 100,
    };

    setChatLogs((prev) => [...prev, newMsg]);
  };

  // Trigger Gemini API Radio Responses from Survivor in the level
  const triggerSurvivorResponse = async (userMessage: string) => {
    if (!level || level.survivors.length === 0) return;
    const survivor = level.survivors[0];

    // Check if correct frequency
    // (Checked in the RadioChat component to match survivor frequency, but let's calculate active distance signal strength)
    const dx = player.x - survivor.x;
    const dy = player.y - survivor.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const strength = Math.max(0, Math.min(100, 100 - (dist / 16) * 100));

    if (strength <= 5) {
      addLog("*static crackle* ... Signals are too weak on this channel to transmit ...", "system");
      return;
    }

    addLog(`... Transmitting to ${survivor.name} over radio channel ...`, "system");

    try {
      const response = await fetch("/api/radio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userMessage,
          survivor,
          floorName: level.name,
          playerStats: {
            health: player.health,
            sanity: player.sanity,
            weaponName: weapons.find((w) => w.id === player.activeWeaponId)?.name || "fists",
          },
        }),
      });

      const data = await response.json();
      const replyText = data.text;

      // Log reply
      const msg: ChatMessage = {
        id: `msg_reply_${Date.now()}`,
        sender: `${survivor.name.toUpperCase()} (RADIO)`,
        text: replyText,
        frequency: survivor.frequency,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
        type: "survivor",
        signalStrength: strength,
      };

      setChatLogs((prev) => [...prev, msg]);

      // Synthesize audio
      sound.speakPhrase(replyText, survivor.voicePitch, strength);
    } catch (err) {
      console.warn("Failed to get response from server, using local response:", err);
      const fallback = `Alan Carter: "Static... Please keep *kzzt* moving forward. Something is clawing in the *shhh* vent overhead! Hurry!"`;
      const fallbackMsg: ChatMessage = {
        id: `msg_fallback_${Date.now()}`,
        sender: `${survivor.name.toUpperCase()} (RADIO)`,
        text: fallback,
        frequency: survivor.frequency,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
        type: "survivor",
        signalStrength: strength,
      };
      setChatLogs((prev) => [...prev, fallbackMsg]);
      sound.speakPhrase(fallback, survivor.voicePitch, strength);
    }
  };

  const handleStartGame = () => {
    sound.init();
    setPlayer({
      x: 3.5,
      y: 3.5,
      angle: 0,
      health: 100,
      maxHealth: 100,
      sanity: 100,
      maxSanity: 100,
      stamina: 100,
      maxStamina: 100,
      battery: 100,
      batteries: 1,
      scrap: 20,
      activeWeaponId: "fists",
      currentFloor: 0,
      isFlashlightOn: true,
      score: 0,
      kills: 0,
    });
    setWeapons(INITIAL_WEAPONS);
    setChatLogs([]);
    setGameState("playing");
  };

  const handleGameOver = () => {
    setGameState("gameover");
  };

  const activeWeapon = weapons.find((w) => w.id === player.activeWeaponId) || weapons[0];

  return (
    <div className="min-h-screen bg-[#0d0c0a] text-stone-200 flex flex-col justify-between select-none">
      {/* Top Banner / Navigation */}
      <header className="bg-stone-950 border-b border-stone-850 py-2 px-6 flex justify-between items-center shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-2.5 h-2.5 bg-amber-500 rounded-full animate-ping" />
          <h1 className="font-mono text-sm tracking-widest text-amber-500 font-bold uppercase">
            AS-99 Backrooms Exploration Suite
          </h1>
        </div>

        <div className="flex items-center gap-4">
          <div className="font-mono text-2xs text-stone-500 flex gap-4">
            <span>FLOOR: <strong className="text-stone-300">#{player.currentFloor}</strong></span>
            <span>SALVAGE: <strong className="text-stone-300">{player.scrap}🔩</strong></span>
            <span>KILLS: <strong className="text-stone-300">{player.kills}</strong></span>
            <span>SCORE: <strong className="text-stone-300">{player.score} PTS</strong></span>
          </div>

          <button
            onClick={toggleMute}
            className="text-stone-400 hover:text-white p-1 rounded hover:bg-stone-900 transition"
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-red-500" /> : <Volume2 className="w-4 h-4 text-cyan-400" />}
          </button>
        </div>
      </header>

      {/* Main Container Area */}
      <main className="flex-1 max-w-7xl mx-auto w-full p-4 flex items-center justify-center">
        {gameState === "menu" ? (
          <div className="max-w-xl w-full bg-stone-950/95 border-2 border-stone-850 p-6 rounded-lg font-mono flex flex-col text-center relative overflow-hidden shadow-2xl">
            {/* Retro green phosphor CRT scanning line */}
            <div className="absolute inset-x-0 top-0 h-0.5 bg-green-500/20 shadow-[0_0_10px_#4CAF50] animate-scanline pointer-events-none" />

            <div className="mb-4">
              <span className="text-3xs text-stone-500 border border-stone-850 px-2 py-0.5 rounded tracking-widest uppercase">
                AISTUDIO RETRO SIMULATION v2.10
              </span>
              <h2 className="text-2xl font-black text-amber-500 mt-2 tracking-tighter uppercase">
                Backrooms: Strategic Survival
              </h2>
              <p className="text-4xs text-stone-400 mt-1">
                A highly dangerous deep-floor exploration game with dynamic shadows & synthetic proximity radios.
              </p>
            </div>

            {/* Instruction Panel */}
            <div className="text-left bg-stone-900/50 p-3.5 rounded border border-stone-800 space-y-2 mb-4 text-3xs">
              <div className="font-bold text-amber-400 uppercase tracking-wider mb-1 flex items-center gap-1">
                <Info className="w-3.5 h-3.5" /> Exploration Guide Guidelines:
              </div>
              <ul className="list-disc pl-4 space-y-1 text-stone-300 leading-relaxed">
                <li>
                  <strong className="text-white">Procedural Floors:</strong> Explore creepy corridors. Search drawers and lockers for materials. Find the rusty Elevator to descend.
                </li>
                <li>
                  <strong className="text-white">10 Weapons Arsenal:</strong> Equippable tools like Lead Pipes, High-Voltage Tasers, DB Shotguns, SMGs, and Liquid Almond Launchers.
                </li>
                <li>
                  <strong className="text-white">SCARCE RESOURCES:</strong> Flashlight battery drains dynamically. Use lithium batteries to recharge. Brew Almond Water to restore Sanity.
                </li>
                <li>
                  <strong className="text-white">PROXIMITY RADIO CHAT:</strong> Toggle your real microphone or type messages. Talking loudly can alert nearby entities! Scan frequencies to contact lost squad survivors.
                </li>
              </ul>
            </div>

            {/* Controls Guide */}
            <div className="grid grid-cols-2 gap-3 mb-4 text-left border-t border-b border-stone-850 py-3 text-4xs text-stone-400 leading-normal">
              <div>
                <strong className="text-stone-300 uppercase block mb-1">Movement Controls:</strong>
                ⌨️ <span className="text-stone-200">W/S/A/D</span>: Move & Strafe<br />
                🖱️ <span className="text-stone-200">Drag Mouse/Trackpad</span>: Turn Camera<br />
                🏃 <span className="text-stone-200">SHIFT</span>: Sprint (Consumes Stamina)<br />
                🔦 <span className="text-stone-200">F</span>: Flashlight ON/OFF
              </div>
              <div>
                <strong className="text-stone-300 uppercase block mb-1">Action & Combat:</strong>
                ⚔️ <span className="text-stone-200">SPACEBAR</span>: Use / Attack Weapon<br />
                🔄 <span className="text-stone-200">R</span>: Reload Weapon Clip<br />
                📦 <span className="text-stone-200">E</span>: Open Locker / Ride Lift
              </div>
            </div>

            <button
              onClick={handleStartGame}
              className="bg-amber-600 text-stone-950 font-extrabold text-sm uppercase py-2.5 px-6 rounded hover:bg-amber-500 transition duration-150 tracking-widest shadow-[0_0_15px_rgba(245,158,11,0.25)] flex items-center justify-center gap-2"
            >
              <Eye className="w-4 h-4" /> Initialize Cognitive Shield & Play
            </button>
          </div>
        ) : gameState === "playing" && level ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full items-stretch">
            {/* Viewport viewport */}
            <div className="lg:col-span-8 flex flex-col justify-between">
              <GameCanvas
                player={player}
                setPlayer={setPlayer}
                level={level}
                setLevel={setLevel}
                activeWeapon={activeWeapon}
                weapons={weapons}
                setWeapons={setWeapons}
                addLog={addLog}
                micActive={micActive}
                micVolume={micVolume}
                triggerSurvivorResponse={triggerSurvivorResponse}
                onGameOver={handleGameOver}
              />
            </div>

            {/* Squad radio panel */}
            <div className="lg:col-span-4 flex flex-col justify-between h-full">
              <RadioChat
                player={player}
                level={level}
                chatLogs={chatLogs}
                setChatLogs={setChatLogs}
                addLog={addLog}
                micActive={micActive}
                setMicActive={setMicActive}
                micVolume={micVolume}
                setMicVolume={setMicVolume}
                triggerSurvivorResponse={triggerSurvivorResponse}
              />
            </div>

            {/* Survival Specs and Inventory Footer panel */}
            <div className="lg:col-span-12">
              <SurvivalPanel
                player={player}
                setPlayer={setPlayer}
                weapons={weapons}
                setWeapons={setWeapons}
                activeWeapon={activeWeapon}
                addLog={addLog}
              />
            </div>
          </div>
        ) : (
          /* Game Over Screen */
          <div className="max-w-sm w-full bg-stone-950 border-2 border-red-900 p-6 rounded-lg font-mono flex flex-col text-center relative overflow-hidden shadow-2xl">
            <span className="text-3xs text-red-500 border border-red-900 px-2 py-0.5 rounded tracking-widest uppercase mb-4 animate-pulse">
              SIGNAL CORRUPTED - COGNITIVE CRITICAL FAILURE
            </span>

            <h2 className="text-3xl font-black text-red-600 tracking-tighter uppercase mb-2">
              YOU NOCLIPED INSANE
            </h2>

            <p className="text-4xs text-stone-400 mb-4 leading-relaxed">
              Your vital suit ruptured. The high humidity and moldy wallpaper took your cognitive focus. Your coordinates have been lost to the lobby.
            </p>

            <div className="bg-stone-900 border border-stone-850 p-3 rounded mb-4 text-3xs text-stone-300">
              <div className="font-bold text-amber-500 mb-1 font-mono">YOUR EXCURSION RECORD</div>
              <p>Floors explored: {player.currentFloor}</p>
              <p>Materials salvaged: {player.scrap}🔩</p>
              <p>Anomalies cleared: {player.kills}</p>
              <p>Total score: {player.score} PTS</p>
              <div className="mt-2.5 pt-2 border-t border-stone-800/80 text-left text-4xs leading-relaxed text-stone-400 font-mono" id="last-known-location-record">
                <span className="text-red-500 font-bold uppercase tracking-wider block mb-1">⚠️ LAST KNOWN LIFE SIGNALS</span>
                <p><span className="text-stone-500 font-semibold">LOC_FLOOR:</span> LEVEL {player.currentFloor}</p>
                <p><span className="text-stone-500 font-semibold">LOC_COORD:</span> X: {player.x.toFixed(2)} | Y: {player.y.toFixed(2)}</p>
              </div>
            </div>

            <button
              onClick={handleStartGame}
              className="bg-red-950/60 text-red-400 border border-red-500/50 font-bold text-xs uppercase py-2 px-4 rounded hover:bg-red-950 hover:text-white transition duration-150 tracking-wider flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Re-link Dispatch Terminal
            </button>
          </div>
        )}
      </main>

      {/* Decorative Status Footer */}
      <footer className="bg-stone-950 border-t border-stone-850 py-1.5 px-6 flex justify-between items-center text-5xs text-stone-600 font-mono">
        <span>STATUS: DISPATCH LINK ONLINE</span>
        <span className="flex items-center gap-1">
          <ShieldAlert className="w-3 h-3 text-amber-600" /> NOCLIP COORDINATE SHIELD LOCK: ARIS-099
        </span>
      </footer>
    </div>
  );
}
