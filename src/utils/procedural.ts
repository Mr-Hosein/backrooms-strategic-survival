import { Level, GridCell, GameItem, Entity, Survivor, AnomalySource, CellType, EntityType } from "../types";

// Seeded random number generator
export class SeededRandom {
  private seed: number;
  constructor(seed: number) {
    this.seed = seed;
  }
  next(): number {
    const x = Math.sin(this.seed++) * 10000;
    return x - Math.floor(x);
  }
  nextRange(min: number, max: number): number {
    return min + this.next() * (max - min);
  }
  nextIntRange(min: number, max: number): number {
    return Math.floor(this.nextRange(min, max));
  }
  pick<T>(arr: T[]): T {
    const idx = this.nextIntRange(0, arr.length);
    return arr[idx];
  }
}

const FLOOR_THEMES = [
  {
    name: "Floor 0: The Lobby",
    wall: "#D1C24D", // iconic Backrooms Level 0 yellow wallpaper
    floor: "#A69C38", // moldy mustard yellow carpet
    ceiling: "#E8E295", // pale drop ceiling panels
    fog: "#D1C24D", // matching dense yellow fog
    ambient: "#2C2911",
    humPitch: 60,
    flicker: 0.15,
    wallType: "lobby",
    baseLight: 0.58, // brightly lit by fluorescent grid
  },
  {
    name: "Floor 1: Concrete Zones",
    wall: "#C4B952", // warm yellow-concrete tone
    floor: "#9E9233", // rough yellow concrete tiles
    ceiling: "#E0D88F", // yellow industrial panels
    fog: "#C4B952",
    ambient: "#2A2710",
    humPitch: 75,
    flicker: 0.2,
    wallType: "lobby",
    baseLight: 0.45,
  },
  {
    name: "Floor 2: Pipe Dreams",
    wall: "#C4B644", // warm golden walls with rusted pipe details
    floor: "#8F8426", // textured yellow metallic floor grids
    ceiling: "#DBD285", // yellow pipes
    fog: "#C4B644",
    ambient: "#25210D",
    humPitch: 45,
    flicker: 0.25,
    wallType: "lobby",
    baseLight: 0.48,
  },
  {
    name: "Floor 3: Electrical & Lights Out",
    wall: "#7C732F", // dark muted yellow
    floor: "#4C461A", // dark yellow rubber floor
    ceiling: "#8B823A",
    fog: "#080702", // pitch black fog
    ambient: "#020201",
    humPitch: 90,
    flicker: 0.8, // high flickering
    wallType: "lobby",
    baseLight: 0.02, // very dark, requires flashlight
  },
  {
    name: "Floor 4: Terror Hotel",
    wall: "#D1C24D", // gold patterned wallpaper
    floor: "#A29731", // dirty ornate gold carpet
    ceiling: "#ECE6A0",
    fog: "#D1C24D",
    ambient: "#2C2911",
    humPitch: 50,
    flicker: 0.1,
    wallType: "lobby",
    baseLight: 0.5,
  },
];

const SURVIVOR_NAMES = [
  "Dr. Alan Carter",
  "Sgt. Jack Cooper",
  "Valerie Cruz",
  "Kev-049",
  "Sarah Lin",
  "Leo Brooks",
  "Elena Rostova",
  "Thomas Sterling",
];

const PERSONALITIES = [
  "terrified and panting, searching for an exit",
  "highly cautious, whispering tactical commands over radio",
  "delirious and singing creepy melodies",
  "scientific and analyzing the wall composition",
  "brave but severely injured, clutching a fire axe",
  "panicked, warning about a Smiler nearby",
];

export function generateFloor(floorIndex: number, seed: number): Level {
  const rand = new SeededRandom(seed + floorIndex * 133);
  const theme = FLOOR_THEMES[floorIndex % FLOOR_THEMES.length];

  const width = 24;
  const height = 24;

  // Initialize fully filled with walls
  const grid: GridCell[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => ({
      type: "wall",
      wallpaper: theme.wallType,
    }))
  );

  // Helper to carve corridors / rooms
  const setCell = (x: number, y: number, type: CellType) => {
    if (x >= 0 && x < width && y >= 0 && y < height) {
      grid[y][x].type = type;
    }
  };

  const getCellType = (x: number, y: number): CellType => {
    if (x >= 0 && x < width && y >= 0 && y < height) {
      return grid[y][x].type;
    }
    return "wall";
  };

  // 1. Carve rooms / offices
  const rooms: { x: number; y: number; w: number; h: number }[] = [];
  const roomCount = rand.nextIntRange(6, 10);

  for (let i = 0; i < roomCount; i++) {
    const rx = rand.nextIntRange(2, width - 6);
    const ry = rand.nextIntRange(2, height - 6);
    const rw = rand.nextIntRange(3, 5);
    const rh = rand.nextIntRange(3, 5);

    // Check overlap
    let overlap = false;
    for (const room of rooms) {
      if (
        rx < room.x + room.w + 1 &&
        rx + rw + 1 > room.x &&
        ry < room.y + room.h + 1 &&
        ry + rh + 1 > room.y
      ) {
        overlap = true;
        break;
      }
    }

    if (!overlap) {
      rooms.push({ x: rx, y: ry, w: rw, h: rh });
      const cx = rx + Math.floor(rw / 2);
      const cy = ry + Math.floor(rh / 2);
      for (let y = ry; y < ry + rh; y++) {
        for (let x = rx; x < rx + rw; x++) {
          if (x === cx && y === cy) {
            // Leave a wall cell in the exact center to form a majestic freestanding column (pillar)!
            continue;
          }
          setCell(x, y, "empty");
        }
      }
    }
  }

  // 2. Connect rooms with hallways using simple random walks or grid connections
  for (let i = 0; i < rooms.length; i++) {
    const start = rooms[i];
    const end = rooms[(i + 1) % rooms.length];

    let cx = start.x + Math.floor(start.w / 2);
    let cy = start.y + Math.floor(start.h / 2);
    const targetX = end.x + Math.floor(end.w / 2);
    const targetY = end.y + Math.floor(end.h / 2);

    // Carve horizontal then vertical
    while (cx !== targetX) {
      setCell(cx, cy, "empty");
      cx += cx < targetX ? 1 : -1;
    }
    while (cy !== targetY) {
      setCell(cx, cy, "empty");
      cy += cy < targetY ? 1 : -1;
    }
  }

  // Add some maze-like branch hallways to ensure "Backrooms lost" feeling
  for (let b = 0; b < 10; b++) {
    if (rooms.length === 0) break;
    const room = rand.pick(rooms);
    let hx = room.x + rand.nextIntRange(0, room.w);
    let hy = room.y + rand.nextIntRange(0, room.h);
    const length = rand.nextIntRange(4, 8);
    const dir = rand.pick([
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
    ]);

    for (let l = 0; l < length; l++) {
      hx += dir[0];
      hy += dir[1];
      if (hx > 0 && hx < width - 1 && hy > 0 && hy < height - 1) {
        setCell(hx, hy, "empty");
      } else {
        break;
      }
    }
  }

  // 3. Place elevator/stairs (Exit) at a dead end or room center
  let elevatorPlaced = false;
  // Try to find a nice empty slot on the far edges
  for (let attempt = 0; attempt < 50; attempt++) {
    const ex = rand.nextIntRange(width - 8, width - 2);
    const ey = rand.nextIntRange(height - 8, height - 2);
    if (getCellType(ex, ey) === "empty") {
      setCell(ex, ey, "elevator");
      elevatorPlaced = true;
      break;
    }
  }
  if (!elevatorPlaced && rooms.length > 0) {
    const lastRoom = rooms[rooms.length - 1];
    setCell(lastRoom.x + 1, lastRoom.y + 1, "elevator");
  }

  // 4. Place interactive elements (chests/crates)
  const items: GameItem[] = [];
  const entities: Entity[] = [];
  const survivors: Survivor[] = [];
  const anomalies: AnomalySource[] = [];

  // Generate Items and Loot
  // Each floor has scrap, batteries, almond water, and ammo
  const scrapCount = rand.nextIntRange(4, 7);
  const batteryCount = rand.nextIntRange(3, 5);
  const almondWaterCount = rand.nextIntRange(3, 6);
  const ammoCount = rand.nextIntRange(4, 8);

  const getEmptyLocation = (): { x: number; y: number } => {
    for (let attempt = 0; attempt < 100; attempt++) {
      const x = rand.nextIntRange(1, width - 1);
      const y = rand.nextIntRange(1, height - 1);
      if (
        grid[y][x].type === "empty" &&
        !items.some((i) => Math.floor(i.x) === x && Math.floor(i.y) === y) &&
        !entities.some((e) => Math.floor(e.x) === x && Math.floor(e.y) === y)
      ) {
        return { x: x + 0.5, y: y + 0.5 };
      }
    }
    return { x: 3.5, y: 3.5 }; // Fallback
  };

  // Scrap
  for (let i = 0; i < scrapCount; i++) {
    const loc = getEmptyLocation();
    items.push({
      id: `scrap_${floorIndex}_${i}`,
      type: "scrap",
      name: "Metal Scrap",
      x: loc.x,
      y: loc.y,
      value: rand.nextIntRange(5, 15),
      color: "#9E9E9E",
    });
  }

  // Batteries
  for (let i = 0; i < batteryCount; i++) {
    const loc = getEmptyLocation();
    items.push({
      id: `battery_${floorIndex}_${i}`,
      type: "battery",
      name: "Lithium Battery",
      x: loc.x,
      y: loc.y,
      value: rand.nextIntRange(30, 60),
      color: "#4CAF50",
    });
  }

  // Almond Water
  for (let i = 0; i < almondWaterCount; i++) {
    const loc = getEmptyLocation();
    items.push({
      id: `almond_${floorIndex}_${i}`,
      type: "almond_water",
      name: "Almond Water",
      x: loc.x,
      y: loc.y,
      value: rand.nextIntRange(25, 45), // heals health and sanity
      color: "#03A9F4",
    });
  }

  // Ammo (depends on ammo types)
  const ammoTypes: Array<"ammo_9mm" | "ammo_shell" | "ammo_almond" | "ammo_flare"> = [
    "ammo_9mm",
    "ammo_shell",
    "ammo_almond",
    "ammo_flare",
  ];
  for (let i = 0; i < ammoCount; i++) {
    const loc = getEmptyLocation();
    const type = rand.pick(ammoTypes);
    let name = "9mm Ammunition";
    let value = 12;
    let color = "#FF9800";

    if (type === "ammo_shell") {
      name = "Shotgun Shells";
      value = 4;
      color = "#E91E63";
    } else if (type === "ammo_almond") {
      name = "Liquid Almond Cylinder";
      value = 50;
      color = "#00BCD4";
    } else if (type === "ammo_flare") {
      name = "Signal Flare";
      value = 2;
      color = "#FF5722";
    }

    items.push({
      id: `ammo_${floorIndex}_${i}`,
      type,
      name,
      x: loc.x,
      y: loc.y,
      value,
      color,
    });
  }

  // 10 Weapons distributed across floors (Guaranteed weapon pickups!)
  // Floor 0: screwdrivers, pipes, taser
  // Floor 1: fire axes, pistols
  // Floor 2: smg, shotgun
  // Floor 3: assault rifle, almond launcher
  // Floor 4: flare gun, and random weapon crates
  const weaponsToSpawn: string[] = [];
  if (floorIndex === 0) {
    weaponsToSpawn.push("screwdriver", "pipe", "taser");
  } else if (floorIndex === 1) {
    weaponsToSpawn.push("axe", "pistol");
  } else if (floorIndex === 2) {
    weaponsToSpawn.push("smg", "shotgun");
  } else if (floorIndex === 3) {
    weaponsToSpawn.push("m4a1", "almond_launcher");
  } else {
    weaponsToSpawn.push("flare_gun", rand.pick(["shotgun", "smg", "m4a1", "axe"]));
  }

  weaponsToSpawn.forEach((wId, idx) => {
    const loc = getEmptyLocation();
    let name = "Weapon Pickup";
    if (wId === "screwdriver") name = "Hardened Screwdriver";
    else if (wId === "pipe") name = "Improvised Lead Pipe";
    else if (wId === "taser") name = "High-Voltage Taser";
    else if (wId === "axe") name = "Emergency Fire Axe";
    else if (wId === "pistol") name = "Colt M1911 Pistol";
    else if (wId === "shotgun") name = "Double-Barrel Shotgun";
    else if (wId === "smg") name = "Compact Submachine Gun";
    else if (wId === "m4a1") name = "Tactical Rifle M4A1";
    else if (wId === "almond_launcher") name = "Liquid Almond Cannon";
    else if (wId === "flare_gun") name = "Military Flare Gun";

    items.push({
      id: `weapon_pickup_${floorIndex}_${wId}_${idx}`,
      type: "weapon",
      name,
      x: loc.x,
      y: loc.y,
      value: 1,
      weaponId: wId,
      color: "#9C27B0",
    });
  });

  // Chest / Lockers
  const chestCount = rand.nextIntRange(2, 4);
  for (let c = 0; c < chestCount; c++) {
    const loc = getEmptyLocation();
    setCell(Math.floor(loc.x), Math.floor(loc.y), "chest");
  }

  // 5. Hostile Entities
  // Scale quantity and danger with floor index
  const entityCount = rand.nextIntRange(3 + floorIndex, 5 + floorIndex * 2);
  const possibleEntities: EntityType[] = ["smiler", "skin_stealer"];
  if (floorIndex >= 1) possibleEntities.push("hound");
  if (floorIndex >= 2) possibleEntities.push("wretch");
  if (floorIndex >= 3) possibleEntities.push("clump");

  for (let e = 0; e < entityCount; e++) {
    const loc = getEmptyLocation();
    const type = rand.pick(possibleEntities);
    let name = "Smiler";
    let hp = 40;
    let speed = 0.035;
    let size = 0.35;
    let color = "#FFFFFF"; // glowing teeth
    let pitch = 0.8;

    if (type === "skin_stealer") {
      name = "Skin-Stealer";
      hp = 90;
      speed = 0.024;
      size = 0.45;
      color = "#E57373"; // human-like pale red
      pitch = 0.6;
    } else if (type === "hound") {
      name = "Hound";
      hp = 50;
      speed = 0.045; // very fast!
      size = 0.32;
      color = "#A1887F"; // hairy grey/brown
      pitch = 1.1;
    } else if (type === "wretch") {
      name = "Wretch";
      hp = 70;
      speed = 0.038;
      size = 0.4;
      color = "#8D6E63";
      pitch = 0.7;
    } else if (type === "clump") {
      name = "Clump";
      hp = 130;
      speed = 0.015; // slow but massive tank
      size = 0.6;
      color = "#424242"; // bundle of limbs
      pitch = 0.4;
    }

    entities.push({
      id: `entity_${floorIndex}_${e}`,
      type,
      name,
      x: loc.x,
      y: loc.y,
      health: hp,
      maxHealth: hp,
      speed,
      state: "patrol",
      targetX: loc.x,
      targetY: loc.y,
      angle: rand.nextRange(0, Math.PI * 2),
      stunTimer: 0,
      panicTimer: 0,
      lastAttackTime: 0,
      size,
      color,
      soundPitch: pitch,
    });
  }

  // 6. Spawn Friendly Survivors
  // 1 survivor per floor, broadcasting on a unique frequency
  const survLoc = getEmptyLocation();
  const survName = rand.pick(SURVIVOR_NAMES);
  const survFreq = 140.0 + rand.nextIntRange(1, 99) * 0.1; // e.g. 143.9
  const survPersonality = rand.pick(PERSONALITIES);

  survivors.push({
    id: `survivor_${floorIndex}`,
    name: survName,
    frequency: parseFloat(survFreq.toFixed(1)),
    status: "alive",
    x: survLoc.x,
    y: survLoc.y,
    voicePitch: rand.nextRange(0.7, 1.4),
    personality: survPersonality,
  });

  // 7. Ambient Anomalies (vents, steam, glowing grids)
  const anomalyCount = rand.nextIntRange(2, 5);
  for (let a = 0; a < anomalyCount; a++) {
    const loc = getEmptyLocation();
    const type = rand.pick(["vent", "buzz_light", "glitch"] as const);
    anomalies.push({
      x: loc.x,
      y: loc.y,
      type,
      intensity: rand.nextRange(0.5, 1.5),
      pulseSpeed: rand.nextRange(0.02, 0.08),
    });

    if (type === "vent") {
      setCell(Math.floor(loc.x), Math.floor(loc.y), "anomaly_vent");
    }
  }

  return {
    floorIndex,
    name: theme.name,
    grid,
    width,
    height,
    items,
    entities,
    survivors,
    anomalies,
    flickerIntensity: theme.flicker,
    ambientHumPitch: theme.humPitch,
    colorTheme: {
      wall: theme.wall,
      floor: theme.floor,
      ceiling: theme.ceiling,
      fog: theme.fog,
      ambient: theme.ambient,
      baseLight: theme.baseLight,
    },
  };
}
