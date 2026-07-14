export interface Position {
  x: number;
  y: number;
  z: number;
}

export type WeaponType = "melee" | "ranged" | "utility" | "launcher" | "flare";

export interface Weapon {
  id: string;
  name: string;
  type: WeaponType;
  damage: number;
  range: number;
  staminaCost: number;
  ammoType: "none" | "9mm" | "shell" | "almond" | "flare" | "battery";
  ammoInClip: number;
  clipSize: number;
  maxReserve: number;
  reserveAmmo: number;
  fireRate: number; // in ms
  lastFireTime: number;
  desc: string;
  icon: string;
  soundType: "punch" | "swing" | "pistol" | "shotgun" | "smg" | "taser" | "splash" | "flare";
  damageLevel?: number;
  fireRateLevel?: number;
}

export interface Player {
  x: number;
  y: number;
  angle: number; // in radians
  health: number;
  maxHealth: number;
  sanity: number;
  maxSanity: number;
  stamina: number;
  maxStamina: number;
  battery: number; // 0 to 100
  batteries: number; // spare lithium battery items in inventory
  scrap: number; // crafting material
  activeWeaponId: string;
  currentFloor: number;
  isFlashlightOn: boolean;
  score: number;
  kills: number;
}

export type CellType = "empty" | "wall" | "elevator" | "chest" | "anomaly_vent";

export interface GridCell {
  type: CellType;
  wallpaper: string; // color or texture index
  isDestructible?: boolean;
  health?: number;
}

export type EntityType = "smiler" | "skin_stealer" | "hound" | "clump" | "wretch";

export interface Entity {
  id: string;
  type: EntityType;
  name: string;
  x: number;
  y: number;
  health: number;
  maxHealth: number;
  speed: number;
  state: "idle" | "patrol" | "chase" | "stunned" | "panic";
  targetX: number;
  targetY: number;
  angle: number;
  stunTimer: number; // ms
  panicTimer: number; // ms
  lastAttackTime: number;
  size: number;
  color: string;
  soundPitch: number;
}

export interface Survivor {
  id: string;
  name: string;
  frequency: number; // e.g. 143.9
  status: "alive" | "dead" | "distressed" | "safe";
  x: number;
  y: number;
  voicePitch: number;
  personality: string;
}

export interface ChatMessage {
  id: string;
  sender: string;
  text: string;
  frequency: number;
  timestamp: string;
  type: "system" | "survivor" | "player" | "anomaly";
  signalStrength: number; // percentage based on player distance to survivor
}

export interface GameItem {
  id: string;
  type: "almond_water" | "battery" | "ammo_9mm" | "ammo_shell" | "ammo_almond" | "ammo_flare" | "scrap" | "weapon";
  name: string;
  x: number;
  y: number;
  value: number; // amount of ammo, healing points, battery % etc
  weaponId?: string; // if type === "weapon"
  color: string;
}

export interface Particle {
  id: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  color: string;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  type: "spark" | "blood" | "dust" | "flare" | "steam" | "taser";
}

export interface AnomalySource {
  x: number;
  y: number;
  type: "vent" | "buzz_light" | "glitch";
  intensity: number;
  pulseSpeed: number;
}

export interface Level {
  floorIndex: number;
  name: string;
  grid: GridCell[][];
  width: number;
  height: number;
  items: GameItem[];
  entities: Entity[];
  survivors: Survivor[];
  anomalies: AnomalySource[];
  flickerIntensity: number;
  ambientHumPitch: number;
  colorTheme: {
    wall: string;
    floor: string;
    ceiling: string;
    fog: string;
    ambient: string;
    baseLight: number;
  };
}
