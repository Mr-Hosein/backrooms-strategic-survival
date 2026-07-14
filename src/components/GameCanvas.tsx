import React, { useRef, useEffect, useState } from "react";
import { Player, Level, Entity, GameItem, Particle, Weapon, GridCell, CellType } from "../types";
import { sound } from "../utils/audio";

interface GameCanvasProps {
  player: Player;
  setPlayer: React.Dispatch<React.SetStateAction<Player>>;
  level: Level;
  setLevel: React.Dispatch<React.SetStateAction<Level>>;
  activeWeapon: Weapon;
  weapons: Weapon[];
  setWeapons: React.Dispatch<React.SetStateAction<Weapon[]>>;
  addLog: (text: string, type: "system" | "survivor" | "player" | "anomaly") => void;
  micActive: boolean;
  micVolume: number;
  triggerSurvivorResponse: (userMessage: string) => void;
  onGameOver: () => void;
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  player,
  setPlayer,
  level,
  setLevel,
  activeWeapon,
  weapons,
  setWeapons,
  addLog,
  micActive,
  micVolume,
  triggerSurvivorResponse,
  onGameOver,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Keyboard controls state
  const keysPressed = useRef<{ [key: string]: boolean }>({});
  const particles = useRef<Particle[]>([]);
  const lastTimeRef = useRef<number>(0);
  const animationFrameId = useRef<number | null>(null);
  const lastFlickerSoundTime = useRef<number>(0);
  const exploredTiles = useRef<Set<string>>(new Set());

  // Reset explored tiles when floor changes
  useEffect(() => {
    exploredTiles.current.clear();
  }, [player.currentFloor]);

  // Smooth humanoid movement animation physics state
  const animWeight = useRef<number>(0);       // 0 (idle) to 1 (full walk)
  const animLeanForward = useRef<number>(0);  // leaning forward/backward based on keys
  const animLeanSide = useRef<number>(0);     // body tilt side-to-side on turns/strafe
  const animWalkTime = useRef<number>(0);     // continuous accumulated phase for walk-cycle

  // Mouse/Touch rotation drag states
  const isDragging = useRef<boolean>(false);
  const lastMouseX = useRef<number>(0);
  const lastMouseY = useRef<number>(0);
  const pitchRef = useRef<number>(0); // vertical look pitch (-1.0 to 1.0)

  // Interactive interaction targets
  const [interactPrompt, setInteractPrompt] = useState<string | null>(null);
  const [shakeIntensity, setShakeIntensity] = useState<number>(0);
  const [hitFlash, setHitFlash] = useState<number>(0); // 0 to 1
  const [sanityStatic, setSanityStatic] = useState<number>(0);

  // Set up input listeners
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keysPressed.current[k] = true;

      // Single triggers
      if (k === "f") {
        sound.playFlashlightClick();
        setPlayer((prev) => ({ ...prev, isFlashlightOn: !prev.isFlashlightOn }));
        addLog(`Flashlight toggled ${!player.isFlashlightOn ? "ON" : "OFF"}.`, "system");
      }

      if (k === "r") {
        handleReload();
      }

      if (k === "e") {
        handleInteract();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysPressed.current[e.key.toLowerCase()] = false;
    };

    // Mouse & Touch dragging to rotate camera (GTA V / 3D feel)
    const handleMouseDown = (e: MouseEvent) => {
      isDragging.current = true;
      lastMouseX.current = e.clientX;
      lastMouseY.current = e.clientY;
      sound.init(); // Initialize audio context on click
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging.current) return;
      const dx = e.clientX - lastMouseX.current;
      const dy = e.clientY - lastMouseY.current;
      lastMouseX.current = e.clientX;
      lastMouseY.current = e.clientY;
      
      // Horizontal rotation (yaw)
      setPlayer((prev) => ({ ...prev, angle: prev.angle + dx * 0.0075 }));

      // Vertical look pitch (look up/down)
      const pitchSpeed = 0.005;
      pitchRef.current = Math.max(-0.8, Math.min(0.8, pitchRef.current - dy * pitchSpeed));
    };

    const handleMouseUp = () => {
      isDragging.current = false;
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        isDragging.current = true;
        lastMouseX.current = e.touches[0].clientX;
        lastMouseY.current = e.touches[0].clientY;
        sound.init();
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!isDragging.current || e.touches.length === 0) return;
      const dx = e.touches[0].clientX - lastMouseX.current;
      const dy = e.touches[0].clientY - lastMouseY.current;
      lastMouseX.current = e.touches[0].clientX;
      lastMouseY.current = e.touches[0].clientY;
      
      setPlayer((prev) => ({ ...prev, angle: prev.angle + dx * 0.009 }));

      // Vertical look pitch on touch
      const pitchSpeed = 0.006;
      pitchRef.current = Math.max(-0.8, Math.min(0.8, pitchRef.current - dy * pitchSpeed));
    };

    const handleTouchEnd = () => {
      isDragging.current = false;
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    const canvas = canvasRef.current;
    if (canvas) {
      canvas.addEventListener("mousedown", handleMouseDown);
      canvas.addEventListener("touchstart", handleTouchStart);
    }
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    window.addEventListener("touchmove", handleTouchMove);
    window.addEventListener("touchend", handleTouchEnd);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      if (canvas) {
        canvas.removeEventListener("mousedown", handleMouseDown);
        canvas.removeEventListener("touchstart", handleTouchStart);
      }
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", handleTouchEnd);
    };
  }, [player, level, activeWeapon]);

  // Handle player reloads
  const handleReload = () => {
    if (activeWeapon.type === "melee") return;
    if (activeWeapon.ammoInClip === activeWeapon.clipSize) {
      addLog("Clip is already full.", "system");
      return;
    }

    let ammoAvailable = 0;
    if (activeWeapon.ammoType === "9mm") ammoAvailable = player.scrap; // We can use scrap as ammunition resource for simple tactical, or custom types
    // Let's use proper player reserves based on weapon type
    // We can map activeWeapon.ammoType to player's weapon reserves inside our state
    const ammoKey = activeWeapon.ammoType;
    if (ammoKey === "none") return;

    // Standardize reserve ammo:
    const needed = activeWeapon.clipSize - activeWeapon.ammoInClip;
    if (activeWeapon.reserveAmmo <= 0) {
      addLog("No spare ammunition available. Craft some in the survival deck!", "system");
      sound.playClick();
      return;
    }

    const toLoad = Math.min(needed, activeWeapon.reserveAmmo);
    
    addLog(`Reloading ${activeWeapon.name}...`, "system");
    sound.playClick();

    setTimeout(() => {
      setWeapons((prev) =>
        prev.map((w) => {
          if (w.id === activeWeapon.id) {
            return {
              ...w,
              ammoInClip: w.ammoInClip + toLoad,
              reserveAmmo: w.reserveAmmo - toLoad,
            };
          }
          return w;
        })
      );
      addLog(`Reloaded. (+${toLoad} ammo)`, "system");
    }, 1000);
  };

  // Interact with world objects (Chests, elevator)
  const handleInteract = () => {
    // Find closest interactive cell within 1.5 units
    const px = player.x;
    const py = player.y;

    const cellsToCheck = [
      { x: Math.floor(px), y: Math.floor(py) },
      { x: Math.floor(px) + 1, y: Math.floor(py) },
      { x: Math.floor(px) - 1, y: Math.floor(py) },
      { x: Math.floor(px), y: Math.floor(py) + 1 },
      { x: Math.floor(px), y: Math.floor(py) - 1 },
    ];

    for (const cell of cellsToCheck) {
      if (cell.x < 0 || cell.x >= level.width || cell.y < 0 || cell.y >= level.height) continue;
      const gridCell = level.grid[cell.y][cell.x];

      if (gridCell.type === "chest") {
        // Open the container!
        sound.playPickup();
        gridCell.type = "empty"; // transform to empty
        
        // Spawn loot items at this location
        const lootTypes: Array<"almond_water" | "battery" | "ammo_9mm" | "ammo_shell" | "scrap"> = [
          "almond_water", "battery", "ammo_9mm", "ammo_shell", "scrap"
        ];
        
        const r1 = lootTypes[Math.floor(Math.random() * lootTypes.length)];
        const r2 = lootTypes[Math.floor(Math.random() * lootTypes.length)];
        
        const newItems: GameItem[] = [
          {
            id: `loot_${Date.now()}_1`,
            type: r1,
            name: r1 === "battery" ? "Lithium Battery" : r1.replace("_", " ").toUpperCase(),
            x: cell.x + 0.3,
            y: cell.y + 0.5,
            value: r1 === "battery" ? 40 : r1 === "almond_water" ? 30 : 15,
            color: r1 === "battery" ? "#4CAF50" : r1 === "almond_water" ? "#03A9F4" : "#FF9800"
          },
          {
            id: `loot_${Date.now()}_2`,
            type: r2,
            name: r2 === "battery" ? "Lithium Battery" : r2.replace("_", " ").toUpperCase(),
            x: cell.x + 0.7,
            y: cell.y + 0.5,
            value: r2 === "battery" ? 40 : r2 === "almond_water" ? 30 : 15,
            color: r2 === "battery" ? "#4CAF50" : r2 === "almond_water" ? "#03A9F4" : "#FF9800"
          }
        ];

        setLevel((prev) => ({
          ...prev,
          items: [...prev.items, ...newItems]
        }));

        // create wood sparks
        for (let i = 0; i < 15; i++) {
          createParticle(cell.x + 0.5, cell.y + 0.5, 0.2, (Math.random() - 0.5) * 0.05, (Math.random() - 0.5) * 0.05, 0.05 + Math.random() * 0.05, "#8B5A2B", 3, "dust");
        }

        addLog("Broke open an emergency crate! Found items inside.", "system");
        return;
      }

      if (gridCell.type === "elevator") {
        addLog("Nocliping down to the next floor...", "system");
        sound.playHeal();
        
        // Advance floor
        setPlayer(prev => ({
          ...prev,
          currentFloor: prev.currentFloor + 1,
          score: prev.score + 500,
        }));
        return;
      }
    }
  };

  // Spawn particle
  const createParticle = (
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    color: string,
    size: number,
    type: "spark" | "blood" | "dust" | "flare" | "steam" | "taser"
  ) => {
    particles.current.push({
      id: `${Date.now()}_${Math.random()}`,
      x,
      y,
      z,
      vx,
      vy,
      vz,
      color,
      size,
      alpha: 1.0,
      life: 100,
      maxLife: 100,
      type,
    });
  };

  const fireActiveWeapon = () => {
    const now = Date.now();
    if (now - activeWeapon.lastFireTime < activeWeapon.fireRate) return;

    // Check stamina (melee) or ammo (ranged)
    if (activeWeapon.type === "melee") {
      if (player.stamina < activeWeapon.staminaCost) {
        addLog("Too exhausted to swing! Rest a moment.", "system");
        return;
      }

      // Spend stamina
      setPlayer((prev) => ({
        ...prev,
        stamina: Math.max(0, prev.stamina - activeWeapon.staminaCost),
      }));

      // Attack melee arc
      sound.playWeaponSound(activeWeapon.soundType);
      
      // Perform hit detection in front of player
      const attackRange = activeWeapon.range;
      const hitX = player.x + Math.cos(player.angle) * attackRange;
      const hitY = player.y + Math.sin(player.angle) * attackRange;

      let hitAnything = false;
      let killsEarned = 0;
      const hitEntitiesInfo: { ent: Entity; newHp: number; stunDur: number }[] = [];

      level.entities.forEach((ent) => {
        const dx = ent.x - player.x;
        const dy = ent.y - player.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        // Check angle alignment
        const angleToEnt = Math.atan2(dy, dx);
        let diffAngle = Math.abs(player.angle - angleToEnt);
        if (diffAngle > Math.PI) diffAngle = Math.PI * 2 - diffAngle;

        if (dist <= attackRange && diffAngle < 1.0 && ent.health > 0) {
          hitAnything = true;
          const newHp = Math.max(0, ent.health - activeWeapon.damage);
          const stunDur = activeWeapon.id === "taser" ? 3000 : 400;

          hitEntitiesInfo.push({ ent, newHp, stunDur });

          // Blood splatters
          for (let i = 0; i < 8; i++) {
            createParticle(
              ent.x,
              ent.y,
              0.3,
              (Math.random() - 0.5) * 0.08,
              (Math.random() - 0.5) * 0.08,
              0.02 + Math.random() * 0.05,
              ent.type === "smiler" ? "#FFFFFF" : "#8A0303",
              4,
              "blood"
            );
          }

          sound.playEnemyScream(ent.type, dist / 8);

          if (newHp <= 0) {
            killsEarned++;
            addLog(`Eliminated Entity: ${ent.name}!`, "system");
          } else {
            addLog(`Hit ${ent.name} with ${activeWeapon.name} for ${activeWeapon.damage} damage!`, "system");
          }
        }
      });

      if (hitAnything) {
        if (killsEarned > 0) {
          setPlayer(p => ({ ...p, kills: p.kills + killsEarned, score: p.score + 200 * killsEarned }));
        }

        setLevel((prevLevel) => {
          const nextEntities = prevLevel.entities.map((ent) => {
            const hitInfo = hitEntitiesInfo.find(info => info.ent.id === ent.id);
            if (hitInfo) {
              return {
                ...ent,
                health: hitInfo.newHp,
                stunTimer: hitInfo.stunDur,
                state: "chase" as const, // Force chase
                targetX: player.x,
                targetY: player.y,
              };
            }
            return ent;
          });

          return {
            ...prevLevel,
            entities: nextEntities.filter((e) => e.health > 0),
          };
        });
      }

      // Update fire time
      setWeapons((prev) =>
        prev.map((w) => (w.id === activeWeapon.id ? { ...w, lastFireTime: now } : w))
      );

      // Swing visual spark
      if (!hitAnything) {
        createParticle(hitX, hitY, 0.3, 0, 0, 0.01, "#A0A0A0", 2, "dust");
      }
    } else {
      // Ranged Weapon
      if (activeWeapon.ammoInClip <= 0) {
        sound.playClick();
        addLog("OUT OF AMMO! Press 'R' to reload reserve.", "system");
        return;
      }

      // Spend ammo
      setWeapons((prev) =>
        prev.map((w) =>
          w.id === activeWeapon.id ? { ...w, ammoInClip: w.ammoInClip - 1, lastFireTime: now } : w
        )
      );

      // Sound
      sound.playWeaponSound(activeWeapon.soundType);
      setShakeIntensity(5);

      // Raycast forward from player
      let rx = player.x;
      let ry = player.y;
      const step = 0.1;
      const maxDist = activeWeapon.range;
      let traveled = 0;
      let hit = false;
      let hitWall = false;

      const cos = Math.cos(player.angle);
      const sin = Math.sin(player.angle);

      // Spark/muzzle flash at barrel
      createParticle(
        player.x + cos * 0.4,
        player.y + sin * 0.4,
        0.35,
        cos * 0.04 + (Math.random() - 0.5) * 0.02,
        sin * 0.04 + (Math.random() - 0.5) * 0.02,
        0.01,
        activeWeapon.id === "flare_gun" ? "#FF5722" : "#FFEB3B",
        4,
        "spark"
      );

      // Custom bullet raycast
      let hitEnt: Entity | null = null;
      while (traveled < maxDist && !hit && !hitWall) {
        rx += cos * step;
        ry += sin * step;
        traveled += step;

        const cellX = Math.floor(rx);
        const cellY = Math.floor(ry);

        // Check bounds
        if (cellX < 0 || cellX >= level.width || cellY < 0 || cellY >= level.height) {
          hitWall = true;
          break;
        }

        // Check walls
        if (level.grid[cellY][cellX].type === "wall") {
          hitWall = true;
          // Wall sparks
          for (let i = 0; i < 5; i++) {
            createParticle(
              rx,
              ry,
              0.3,
              -cos * 0.03 + (Math.random() - 0.5) * 0.02,
              -sin * 0.03 + (Math.random() - 0.5) * 0.02,
              0.02 + Math.random() * 0.03,
              activeWeapon.id === "almond_launcher" ? "#E0F7FA" : "#FFC107",
              3,
              "spark"
            );
          }
          break;
        }

        // Check entities
        for (const ent of level.entities) {
          const dx = ent.x - rx;
          const dy = ent.y - ry;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist <= ent.size + 0.1 && ent.health > 0) {
            hit = true;
            hitEnt = ent;
            break;
          }
        }
      }

      if (hitEnt) {
        const ent = hitEnt;
        const isPurifyingAlmond = activeWeapon.id === "almond_launcher";
        const dmg = activeWeapon.damage;
        const newHp = Math.max(0, ent.health - dmg);

        // particles
        const pColor = isPurifyingAlmond ? "#E0F7FA" : ent.type === "smiler" ? "#FFFFFF" : "#8A0303";
        for (let i = 0; i < 12; i++) {
          createParticle(
            ent.x,
            ent.y,
            0.3,
            (Math.random() - 0.5) * 0.08,
            (Math.random() - 0.5) * 0.08,
            0.02 + Math.random() * 0.05,
            pColor,
            4,
            "blood"
          );
        }

        const dx = ent.x - rx;
        const dy = ent.y - ry;
        const dist = Math.sqrt(dx * dx + dy * dy);
        sound.playEnemyScream(ent.type, dist / 8);

        if (newHp <= 0) {
          setPlayer(p => ({ ...p, kills: p.kills + 1, score: p.score + 200 }));
          addLog(`Eliminated Entity: ${ent.name}!`, "system");
        } else {
          addLog(`Shot ${ent.name} with ${activeWeapon.name} for ${dmg} damage!`, "system");
        }

        const stunDur = activeWeapon.id === "taser" ? 4000 : 150;

        setLevel((prevLevel) => {
          const nextEntities = prevLevel.entities.map((e) => {
            if (e.id === ent.id) {
              return {
                ...e,
                health: newHp,
                stunTimer: stunDur,
                state: "chase" as const,
                targetX: player.x,
                targetY: player.y,
              };
            }
            return e;
          });

          return {
            ...prevLevel,
            entities: nextEntities.filter((e) => e.health > 0),
          };
        });
      }

      // If it is a flare gun, spawn a glowing flare particle at impact point
      if (activeWeapon.id === "flare_gun") {
        createParticle(
          rx - cos * 0.15,
          ry - sin * 0.15,
          0.1,
          -cos * 0.01,
          -sin * 0.01,
          0.04,
          "#FF5722",
          6,
          "flare"
        );
      }
    }
  };

  // Main Loop
  useEffect(() => {
    const loop = (timestamp: number) => {
      if (!lastTimeRef.current) lastTimeRef.current = timestamp;
      const dt = timestamp - lastTimeRef.current;
      lastTimeRef.current = timestamp;

      updateGame(dt);
      renderGame();

      animationFrameId.current = requestAnimationFrame(loop);
    };

    animationFrameId.current = requestAnimationFrame(loop);

    return () => {
      if (animationFrameId.current) cancelAnimationFrame(animationFrameId.current);
    };
  }, [player, level, activeWeapon]);

  // Update Game Logic
  const updateGame = (dt: number) => {
    // Dynamic screen shake decay
    if (shakeIntensity > 0) setShakeIntensity((prev) => Math.max(0, prev - 0.25));
    if (hitFlash > 0) setHitFlash((prev) => Math.max(0, prev - 0.02));

    // Calculate Sanity Static level (higher floor and low battery = higher static!)
    const targetStatic = (1 - player.sanity / 100) * 0.4 + (player.isFlashlightOn ? 0 : 0.25);
    setSanityStatic((prev) => prev + (targetStatic - prev) * 0.05);

    // 1. Process player input movement
    let moveSpeed = 0.04;
    let turnSpeed = 0.04;

    // Stamina & Sprinting
    const isMoving = !!(
      keysPressed.current["w"] || keysPressed.current["arrowup"] ||
      keysPressed.current["s"] || keysPressed.current["arrowdown"] ||
      keysPressed.current["a"] || keysPressed.current["d"]
    );
    const isSprinting = keysPressed.current["shift"] && player.stamina > 5 && isMoving;
    if (isSprinting) {
      moveSpeed = 0.075;
      setPlayer((prev) => ({
        ...prev,
        stamina: Math.max(0, prev.stamina - 0.6),
      }));
    } else {
      // Recharge stamina
      setPlayer((prev) => ({
        ...prev,
        stamina: Math.min(prev.maxStamina, prev.stamina + 0.25),
      }));
    }

    let dx = 0;
    let dy = 0;

    // Forward & Backward movement
    if (keysPressed.current["w"] || keysPressed.current["arrowup"]) {
      dx += Math.cos(player.angle) * moveSpeed;
      dy += Math.sin(player.angle) * moveSpeed;
    }
    if (keysPressed.current["s"] || keysPressed.current["arrowdown"]) {
      dx -= Math.cos(player.angle) * moveSpeed;
      dy -= Math.sin(player.angle) * moveSpeed;
    }

    // Strafe Left & Right (A/D keys)
    if (keysPressed.current["a"]) {
      dx += Math.cos(player.angle - Math.PI / 2) * moveSpeed;
      dy += Math.sin(player.angle - Math.PI / 2) * moveSpeed;
    }
    if (keysPressed.current["d"]) {
      dx += Math.cos(player.angle + Math.PI / 2) * moveSpeed;
      dy += Math.sin(player.angle + Math.PI / 2) * moveSpeed;
    }

    // Rotation / Turning (Arrow keys)
    if (keysPressed.current["arrowleft"]) {
      setPlayer((prev) => ({ ...prev, angle: prev.angle - turnSpeed }));
    }
    if (keysPressed.current["arrowright"]) {
      setPlayer((prev) => ({ ...prev, angle: prev.angle + turnSpeed }));
    }

    if (keysPressed.current[" "]) {
      fireActiveWeapon();
    }

    // Process physical walk animation parameters with inertial damping (realistic momentum)
    const isMovingNow = dx !== 0 || dy !== 0;
    const targetWeight = isMovingNow ? 1.0 : 0.0;
    
    // Smooth blending of movement weight (acceleration/deceleration inertia)
    const lerpSpeed = isMovingNow ? 0.01 * dt : 0.015 * dt; // slightly faster deceleration for heavy feel
    animWeight.current += (targetWeight - animWeight.current) * Math.min(1, lerpSpeed);
    
    // Target forward/backward lean based on movement direction
    let targetLeanForward = 0;
    if (keysPressed.current["w"] || keysPressed.current["arrowup"]) {
      targetLeanForward = isSprinting ? 0.22 : 0.12; // lean forward more when running
    } else if (keysPressed.current["s"] || keysPressed.current["arrowdown"]) {
      targetLeanForward = -0.08; // lean backward slightly when back-pedaling
    }
    animLeanForward.current += (targetLeanForward - animLeanForward.current) * Math.min(1, 0.01 * dt);

    // Target side lean (roll) when turning or sliding sideways
    let targetLeanSide = 0;
    if (keysPressed.current["a"] || keysPressed.current["arrowleft"]) {
      targetLeanSide = -0.12; // tilt left
    } else if (keysPressed.current["d"] || keysPressed.current["arrowright"]) {
      targetLeanSide = 0.12; // tilt right
    }
    animLeanSide.current += (targetLeanSide - animLeanSide.current) * Math.min(1, 0.01 * dt);

    // Continuous smooth accumulator for walk-cycle phase
    const cycleFreq = isSprinting ? 0.016 : 0.009;
    if (isMovingNow) {
      animWalkTime.current += dt * cycleFreq;
    } else {
      // Slow breathing cycle when standing idle
      animWalkTime.current += dt * 0.002;
    }

    // Apply movement with wall sliding collisions
    if (dx !== 0 || dy !== 0) {
      const newX = player.x + dx;
      const newY = player.y + dy;

      let finalX = player.x;
      let finalY = player.y;

      // Check collision on X axis (with buffer padding)
      const buffer = 0.22;
      const checkXCell = Math.floor(newX + (dx > 0 ? buffer : -buffer));
      const currentYCell = Math.floor(player.y);

      if (
        checkXCell >= 0 &&
        checkXCell < level.width &&
        level.grid[currentYCell][checkXCell].type !== "wall"
      ) {
        finalX = newX;
      }

      // Check collision on Y axis
      const checkYCell = Math.floor(newY + (dy > 0 ? buffer : -buffer));
      const currentXCell = Math.floor(finalX);

      if (
        checkYCell >= 0 &&
        checkYCell < level.height &&
        level.grid[checkYCell][currentXCell].type !== "wall"
      ) {
        finalY = newY;
      }

      setPlayer((prev) => ({ ...prev, x: finalX, y: finalY }));

      // Create occasional dust particle when running
      if (Math.random() < (isSprinting ? 0.15 : 0.05)) {
        createParticle(player.x, player.y, 0, -dx * 0.2, -dy * 0.2, 0.02, "#C2B280", 2, "dust");
      }
    }

    // 2. Battery drain
    if (player.isFlashlightOn) {
      setPlayer((prev) => {
        const nextBat = Math.max(0, prev.battery - 0.025);
        // Flicker sound and turn off if dead
        if (nextBat <= 0 && prev.battery > 0) {
          addLog("Your flashlight battery died! Craft or find a battery.", "system");
          sound.playFlashlightClick();
          return { ...prev, battery: 0, isFlashlightOn: false };
        }
        return { ...prev, battery: nextBat };
      });
    }

    // 3. Proximity check for interactable objects (chest / elevator prompt)
    let closestInteract: string | null = null;
    const px = Math.floor(player.x);
    const py = Math.floor(player.y);
    const cellsAround = [
      { x: px, y: py },
      { x: px + 1, y: py },
      { x: px - 1, y: py },
      { x: px, y: py + 1 },
      { x: px, y: py - 1 },
    ];

    for (const cell of cellsAround) {
      if (cell.x >= 0 && cell.x < level.width && cell.y >= 0 && cell.y < level.height) {
        const c = level.grid[cell.y][cell.x];
        if (c.type === "chest") {
          closestInteract = "[E] Break Locker Open";
          break;
        } else if (c.type === "elevator") {
          closestInteract = "[E] Noclip to Next Floor";
          break;
        }
      }
    }
    setInteractPrompt(closestInteract);

    // 4. Update items and collection
    const collectedItems: GameItem[] = [];
    level.items.forEach((item) => {
      const dx = item.x - player.x;
      const dy = item.y - player.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < 0.4) {
        collectedItems.push(item);
      }
    });

    if (collectedItems.length > 0) {
      collectedItems.forEach((item) => {
        sound.playPickup();
        applyCollectedItem(item);
        addLog(`Picked up: ${item.name}`, "system");
      });
      setLevel((prevLevel) => ({
        ...prevLevel,
        items: prevLevel.items.filter((item) => !collectedItems.some((ci) => ci.id === item.id)),
      }));
    }

    // 5. Update Entity AI and attacks
    const attackingEntities: Entity[] = [];
    const now = Date.now();
    const attackCooldown = 1500;

    level.entities.forEach((ent) => {
      const dx = player.x - ent.x;
      const dy = player.y - ent.y;
      const distToPlayer = Math.sqrt(dx * dx + dy * dy);
      if (ent.stunTimer <= 0 && ent.panicTimer <= 0 && ent.health > 0) {
        if (distToPlayer < 0.45 && now - ent.lastAttackTime > attackCooldown) {
          attackingEntities.push(ent);
        }
      }
    });

    // Trigger player damage for attacking entities outside the state updater
    attackingEntities.forEach((ent) => {
      handlePlayerTakeDamage(ent);
    });

    setLevel((prevLevel) => {
      const updatedEntities = prevLevel.entities.map((ent) => {
        let entX = ent.x;
        let entY = ent.y;
        let state = ent.state;
        let stunTimer = Math.max(0, ent.stunTimer - dt);
        let panicTimer = Math.max(0, ent.panicTimer - dt);

        const dx = player.x - entX;
        const dy = player.y - entY;
        const distToPlayer = Math.sqrt(dx * dx + dy * dy);

        let targetAngle = ent.angle;
        let lastAttackTime = ent.lastAttackTime;

        if (stunTimer <= 0 && panicTimer <= 0) {
          const didAttack = attackingEntities.some((ae) => ae.id === ent.id);
          if (didAttack) {
            lastAttackTime = now;
          }

          // AI States
          const hearsMicVolume = micActive && micVolume > 0.15 && distToPlayer < (micVolume * 15);
          const flashlightAlert = player.isFlashlightOn && distToPlayer < 7 && Math.abs(Math.atan2(dy, dx) - player.angle) < 0.5;
          const normalSight = distToPlayer < 5;

          if (hearsMicVolume || flashlightAlert || normalSight || state === "chasing" || ent.health < ent.maxHealth) {
            state = "chase";
            ent.targetX = player.x;
            ent.targetY = player.y;

            // Screech sound occasionally
            if (Math.random() < 0.005) {
              sound.playEnemyScream(ent.type, distToPlayer / 10);
            }
          } else {
            // Patrol random walking
            const distToTarget = Math.sqrt((ent.targetX - entX) ** 2 + (ent.targetY - entY) ** 2);
            if (distToTarget < 0.3 || Math.random() < 0.01) {
              state = "patrol";
              // Pick random adjacent floor spot
              const randDir = Math.random() * Math.PI * 2;
              ent.targetX = entX + Math.cos(randDir) * 3;
              ent.targetY = entY + Math.sin(randDir) * 3;
            }
          }

          // Move towards target
          const tdx = ent.targetX - entX;
          const tdy = ent.targetY - entY;
          const tdist = Math.sqrt(tdx * tdx + tdy * tdy);

          if (tdist > 0.1) {
            const speedScale = state === "chase" ? ent.speed * 1.3 : ent.speed * 0.7;
            const stepX = (tdx / tdist) * speedScale;
            const stepY = (tdy / tdist) * speedScale;

            // Simple wall slide
            const cellX = Math.floor(entX + stepX + (stepX > 0 ? 0.15 : -0.15));
            const cellY = Math.floor(entY + stepY + (stepY > 0 ? 0.15 : -0.15));

            if (
              cellX >= 0 &&
              cellX < prevLevel.width &&
              prevLevel.grid[Math.floor(entY)][cellX].type !== "wall"
            ) {
              entX += stepX;
            }
            if (
              cellY >= 0 &&
              cellY < prevLevel.height &&
              prevLevel.grid[cellY][Math.floor(entX)].type !== "wall"
            ) {
              entY += stepY;
            }

            targetAngle = Math.atan2(tdy, tdx);
          }
        }

        // Angle interpolation
        let angleDiff = targetAngle - ent.angle;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        const interpolatedAngle = ent.angle + angleDiff * 0.1;

        return {
          ...ent,
          x: entX,
          y: entY,
          state,
          angle: interpolatedAngle,
          stunTimer,
          panicTimer,
          lastAttackTime,
        };
      });

      return {
        ...prevLevel,
        entities: updatedEntities,
      };
    });

    // 6. Update Steam Anomaly source vents
    level.anomalies.forEach((anom) => {
      if (anom.type === "vent" && Math.random() < 0.04) {
        // Emit hot steam
        createParticle(anom.x, anom.y, 0, (Math.random() - 0.5) * 0.02, (Math.random() - 0.5) * 0.02, 0.04, "#E0F7FA", 5, "steam");
        // Steam burn damage
        const dist = Math.sqrt((anom.x - player.x) ** 2 + (anom.y - player.y) ** 2);
        if (dist < 0.6) {
          setPlayer((prev) => {
            const nextHp = Math.max(0, prev.health - 5);
            if (nextHp <= 0) setTimeout(onGameOver, 10);
            return { ...prev, health: nextHp };
          });
          setHitFlash(0.3);
          sound.playHurt();
          addLog("Burned by venting environmental steam!", "anomaly");
        }
      }
    });

    // 7. Passive sanity drain in dark levels
    if (Math.random() < 0.015) {
      setPlayer((prev) => {
        const darkDrain = prev.isFlashlightOn ? 0.2 : 0.8;
        const nextSan = Math.max(0, prev.sanity - darkDrain);
        
        // Random scary static whisper when sanity is low
        if (nextSan < 30 && Math.random() < 0.08) {
          sound.playSanityDrop();
          sound.playCreepyWhisper();
          addLog("You hear a phantom scratching whisper in the ceiling vents...", "anomaly");
        }

        return { ...prev, sanity: nextSan };
      });
    }

    // 8. Update Particles
    particles.current = particles.current
      .map((p) => {
        const nextAlpha = p.alpha - 0.015;
        // Gravity for heavy particles
        let vz = p.vz;
        if (p.type === "spark" || p.type === "blood" || p.type === "dust") {
          vz -= 0.005; // gravity pulls z down
        }
        let nz = Math.max(0, p.z + vz);

        return {
          ...p,
          x: p.x + p.vx,
          y: p.y + p.vy,
          z: nz,
          vz,
          alpha: nextAlpha,
          life: p.life - 1.5,
        };
      })
      .filter((p) => p.life > 0 && p.alpha > 0);
  };

  // Give item stats to player
  const applyCollectedItem = (item: GameItem) => {
    setPlayer((prev) => {
      let health = prev.health;
      let sanity = prev.sanity;
      let battery = prev.battery;
      let batteries = prev.batteries;
      let scrap = prev.scrap;

      if (item.type === "almond_water") {
        health = Math.min(prev.maxHealth, prev.health + item.value);
        sanity = Math.min(prev.maxSanity, prev.sanity + item.value * 0.8);
        sound.playHeal();
      } else if (item.type === "battery") {
        batteries = prev.batteries + 1;
      } else if (item.type === "scrap") {
        scrap = prev.scrap + item.value;
      }

      return {
        ...prev,
        health,
        sanity,
        battery,
        batteries,
        scrap,
        score: prev.score + 50,
      };
    });

    // Handle weapon pick directly
    if (item.type === "weapon" && item.weaponId) {
      const wId = item.weaponId;
      setWeapons((prev) =>
        prev.map((w) => {
          if (w.id === wId) {
            addLog(`Acquired weapon: ${w.name}`, "system");
            // Set as active
            setPlayer((p) => ({ ...p, activeWeaponId: wId }));
            return { ...w, reserveAmmo: w.reserveAmmo + w.clipSize };
          }
          return w;
        })
      );
    } else if (item.type.startsWith("ammo_")) {
      // Add spare ammunition to matching weapons
      const aType = item.type.split("_")[1]; // "9mm" etc
      setWeapons((prev) =>
        prev.map((w) => {
          if (w.ammoType === aType) {
            return { ...w, reserveAmmo: Math.min(w.maxReserve, w.reserveAmmo + item.value) };
          }
          return w;
        })
      );
    }
  };

  // Take attack damage from creepy entities
  const handlePlayerTakeDamage = (ent: Entity) => {
    let dmg = 12;
    let sanityDmg = 15;

    if (ent.type === "skin_stealer") {
      dmg = 24;
      sanityDmg = 10;
    } else if (ent.type === "hound") {
      dmg = 15;
      sanityDmg = 20;
    } else if (ent.type === "clump") {
      dmg = 35;
      sanityDmg = 25;
    }

    setPlayer((prev) => {
      const nextHp = Math.max(0, prev.health - dmg);
      const nextSan = Math.max(0, prev.sanity - sanityDmg);

      if (nextHp <= 0) {
        setTimeout(onGameOver, 10);
      }

      return {
        ...prev,
        health: nextHp,
        sanity: nextSan,
      };
    });

    setHitFlash(0.5);
    setShakeIntensity(8);
    sound.playHurt();
    addLog(`ATTACKED! ${ent.name} mauled you for ${dmg} damage!`, "anomaly");
  };

  // Custom retro 3D software rendering algorithm in 2D canvas
  const renderGame = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Calculate flashlight flicker and dim factor once per frame when battery is low (< 20%)
    const frameTime = Date.now();
    let flashlightFlickerMult = 1.0;
    if (player.isFlashlightOn && player.battery < 20) {
      const batteryRatio = player.battery / 20; // range 0 to 1
      // Dim the flashlight proportionally to battery
      const baseDim = 0.35 + 0.65 * batteryRatio; // dims down to 0.35 at 0%
      
      const timeSec = frameTime / 1000;
      
      // 1. High frequency rapid buzz/flicker (micro-fluctuations)
      const microNoise = Math.sin(timeSec * 85) * 0.15 * (1 - batteryRatio);
      
      // 2. Occasional deep flickers (sharp dropouts)
      let deepFlicker = 1.0;
      
      // Multiple overlapping frequencies to create pseudo-random organic looking dropouts
      const f1 = Math.sin(timeSec * 5.1);
      const f2 = Math.sin(timeSec * 22.7);
      const f3 = Math.sin(timeSec * 58.3);
      
      const combined = f1 * 0.4 + f2 * 0.4 + f3 * 0.2;
      
      // As battery decreases, flickerThreshold moves closer to 0 (making it easier to trigger deep flickers)
      const flickerThreshold = -0.35 - (0.45 * batteryRatio);
      if (combined < flickerThreshold) {
        const timeSeed = Math.floor(frameTime / 60); // stable for ~60ms
        const frameRandom = (timeSeed % 13) / 13;
        deepFlicker = 0.04 + 0.26 * frameRandom;
        
        // Play click / static buzz sounds when deep flicker starts
        if (frameTime - lastFlickerSoundTime.current > 600) {
          lastFlickerSoundTime.current = frameTime;
          sound.playFlashlightClick();
        }
      }
      
      flashlightFlickerMult = Math.max(0.01, (baseDim + microNoise) * deepFlicker);
    }

    // Clear with ambient fog color
    ctx.fillStyle = level.colorTheme.fog;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;

    // Apply screen shake
    if (shakeIntensity > 0) {
      const sx = (Math.random() - 0.5) * shakeIntensity;
      const sy = (Math.random() - 0.5) * shakeIntensity;
      ctx.translate(sx, sy);
    }

    // 3D camera transforms (follows smoothly)
    const camX = player.x;
    const camY = player.y;
    const camAngle = player.angle;

    // Visual distance limits
    const renderDist = 8.5;

    // Gather wall faces and project them
    interface ProjectedFace {
      points: { x: number; y: number }[];
      avgDepth: number;
      color: string;
      faceType: "wall" | "ceiling" | "floor" | "chest" | "vent" | "elevator";
      gridX: number;
      gridY: number;
    }

    const projectedFaces: ProjectedFace[] = [];

    // Helper to project 3D point to 2D Screen
    // World is rotated relative to player angle so forward is always up/receding
    const projectPoint = (wx: number, wy: number, wz: number) => {
      const dx = wx - camX;
      const dy = wy - camY;

      // Rotate camera coordinate system (so player faces forward)
      // We subtract PI/2 because canvas angles face East but our receding depth is North (aligned with screen vertical)
      const rotAngle = -camAngle - Math.PI / 2;
      const rx = dx * Math.cos(rotAngle) - dy * Math.sin(rotAngle);
      const ry = dx * Math.sin(rotAngle) + dy * Math.cos(rotAngle);

      // Depth check (only draw in front of camera)
      if (ry <= 0.1) return null;

      // Perspective projection
      const cameraHeight = 1.3; // camera height off floor
      const focalLength = 260;
      
      const projScale = focalLength / ry;
      const sx = centerX + rx * projScale;
      const sy = centerY + (cameraHeight - wz) * projScale + (pitchRef.current * focalLength);

      return { x: sx, y: sy, depth: ry };
    };

    // Gather and build wall cube faces around the player
    const radius = Math.ceil(renderDist);
    const px = Math.floor(player.x);
    const py = Math.floor(player.y);

    for (let y = py - radius; y <= py + radius; y++) {
      for (let x = px - radius; x <= px + radius; x++) {
        if (x < 0 || x >= level.width || y < 0 || y >= level.height) continue;

        const cell = level.grid[y][x];
        const distToPlayer = Math.sqrt((x + 0.5 - player.x) ** 2 + (y + 0.5 - player.y) ** 2);
        if (distToPlayer > renderDist) continue;

        // Draw flat floor and ceiling if grid cell is empty/elevator/chest/vent
        const isWall = cell.type === "wall";

        // Calculate dynamic light multiplier for this block coordinates
        const getLightLevel = (wx: number, wy: number, wz: number) => {
          // Flashlight spotlight lightcone
          let intensity = level.colorTheme.baseLight; // Use dynamic base light brightness from the theme!

          if (player.isFlashlightOn) {
            const dx = wx - player.x;
            const dy = wy - player.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            
            if (dist < 6.5) {
              const angToPoint = Math.atan2(dy, dx);
              let diffAng = Math.abs(player.angle - angToPoint);
              while (diffAng > Math.PI * 2) diffAng -= Math.PI * 2;
              if (diffAng > Math.PI) diffAng = Math.PI * 2 - diffAng;

              if (diffAng < 0.42) { // Spotlight cone angle (~24 degrees)
                const falloff = 1 - dist / 6.5;
                intensity += falloff * 0.88 * (1 - diffAng * 1.5) * flashlightFlickerMult;
              }
            }
          }

          // Fluorescent flickering ceiling lights and vents
          level.anomalies.forEach((anom) => {
            const distToAnom = Math.sqrt((wx - anom.x) ** 2 + (wy - anom.y) ** 2);
            if (distToAnom < 3.0) {
              const pulse = Math.sin(Date.now() * anom.pulseSpeed) * 0.3 + 0.7;
              intensity += (1 - distToAnom / 3.0) * anom.intensity * pulse * 0.45;
            }
          });

          // Add random hum flickering to keep horror feel
          if (level.flickerIntensity > 0) {
            const flicker = Math.random() < 0.05 ? Math.random() * level.flickerIntensity : 0;
            intensity = Math.max(0.01, intensity - flicker);
          }

          return Math.min(1.0, intensity);
        };

        const corners = [
          { x: x, y: y }, // NW 0
          { x: x + 1, y: y }, // NE 1
          { x: x + 1, y: y + 1 }, // SE 2
          { x: x, y: y + 1 }, // SW 3
        ];

        // If it's a wall, build 4 outer vertical faces and the top ceiling cap
        if (isWall) {
          const wallHeight = 2.2; // ceiling height

          // Build North wall face
          const n0 = projectPoint(corners[0].x, corners[0].y, 0);
          const n1 = projectPoint(corners[1].x, corners[1].y, 0);
          const n2 = projectPoint(corners[1].x, corners[1].y, wallHeight);
          const n3 = projectPoint(corners[0].x, corners[0].y, wallHeight);

          if (n0 && n1 && n2 && n3) {
            const avgDepth = (n0.depth + n1.depth) / 2;
            const l = getLightLevel(x + 0.5, y, wallHeight / 2);
            // wallpaper colors depending on theme
            const color = blendColors(level.colorTheme.wall, "#000000", l);
            projectedFaces.push({
              points: [n0, n1, n2, n3],
              avgDepth,
              color,
              faceType: "wall",
              gridX: x,
              gridY: y,
            });
          }

          // Build South wall face
          const s0 = projectPoint(corners[3].x, corners[3].y, 0);
          const s1 = projectPoint(corners[2].x, corners[2].y, 0);
          const s2 = projectPoint(corners[2].x, corners[2].y, wallHeight);
          const s3 = projectPoint(corners[3].x, corners[3].y, wallHeight);

          if (s0 && s1 && s2 && s3) {
            const avgDepth = (s0.depth + s1.depth) / 2;
            const l = getLightLevel(x + 0.5, y + 1, wallHeight / 2);
            const color = blendColors(level.colorTheme.wall, "#000000", l);
            projectedFaces.push({
              points: [s0, s1, s2, s3],
              avgDepth,
              color,
              faceType: "wall",
              gridX: x,
              gridY: y,
            });
          }

          // Build West wall face
          const w0 = projectPoint(corners[0].x, corners[0].y, 0);
          const w1 = projectPoint(corners[3].x, corners[3].y, 0);
          const w2 = projectPoint(corners[3].x, corners[3].y, wallHeight);
          const w3 = projectPoint(corners[0].x, corners[0].y, wallHeight);

          if (w0 && w1 && w2 && w3) {
            const avgDepth = (w0.depth + w1.depth) / 2;
            const l = getLightLevel(x, y + 0.5, wallHeight / 2);
            const color = blendColors(level.colorTheme.wall, "#000000", l * 0.95); // minor shadow
            projectedFaces.push({
              points: [w0, w1, w2, w3],
              avgDepth,
              color,
              faceType: "wall",
              gridX: x,
              gridY: y,
            });
          }

          // Build East wall face
          const e0 = projectPoint(corners[1].x, corners[1].y, 0);
          const e1 = projectPoint(corners[2].x, corners[2].y, 0);
          const e2 = projectPoint(corners[2].x, corners[2].y, wallHeight);
          const e3 = projectPoint(corners[1].x, corners[1].y, wallHeight);

          if (e0 && e1 && e2 && e3) {
            const avgDepth = (e0.depth + e1.depth) / 2;
            const l = getLightLevel(x + 1, y + 0.5, wallHeight / 2);
            const color = blendColors(level.colorTheme.wall, "#000000", l * 0.95);
            projectedFaces.push({
              points: [e0, e1, e2, e3],
              avgDepth,
              color,
              faceType: "wall",
              gridX: x,
              gridY: y,
            });
          }
        } else {
          // Render Floors and Ceilings
          const f0 = projectPoint(corners[0].x, corners[0].y, 0);
          const f1 = projectPoint(corners[1].x, corners[1].y, 0);
          const f2 = projectPoint(corners[2].x, corners[2].y, 0);
          const f3 = projectPoint(corners[3].x, corners[3].y, 0);

          if (f0 && f1 && f2 && f3) {
            const l = getLightLevel(x + 0.5, y + 0.5, 0);
            
            let floorColor = level.colorTheme.floor;
            let fType: "floor" | "elevator" | "chest" | "vent" = "floor";

            if (cell.type === "elevator") {
              floorColor = "#1B5E20"; // green exit tiles
              fType = "elevator";
            } else if (cell.type === "chest") {
              floorColor = "#5D4037"; // dark wood locker bottom
              fType = "chest";
            } else if (cell.type === "anomaly_vent") {
              floorColor = "#3E2723"; // rusted iron grate
              fType = "vent";
            }

            const color = blendColors(floorColor, "#000000", l);
            projectedFaces.push({
              points: [f0, f1, f2, f3],
              avgDepth: (f0.depth + f1.depth + f2.depth + f3.depth) / 4,
              color,
              faceType: fType,
              gridX: x,
              gridY: y,
            });
          }

          // Ceilings (Height wz = 2.2)
          const c0 = projectPoint(corners[0].x, corners[0].y, 2.2);
          const c1 = projectPoint(corners[1].x, corners[1].y, 2.2);
          const c2 = projectPoint(corners[2].x, corners[2].y, 2.2);
          const c3 = projectPoint(corners[3].x, corners[3].y, 2.2);

          if (c0 && c1 && c2 && c3) {
            const l = getLightLevel(x + 0.5, y + 0.5, 2.2);
            const color = blendColors(level.colorTheme.ceiling, "#000000", l * 0.85); // shadow overhead
            projectedFaces.push({
              points: [c0, c1, c2, c3],
              avgDepth: (c0.depth + c1.depth + c2.depth + c3.depth) / 4,
              color,
              faceType: "ceiling",
              gridX: x,
              gridY: y,
            });
          }
        }
      }
    }

    // Helper to calculate inset points inside a face polygon
    const getInsetPoints = (pts: { x: number; y: number }[], r: number) => {
      const cx = (pts[0].x + pts[1].x + pts[2].x + pts[3].x) / 4;
      const cy = (pts[0].y + pts[1].y + pts[2].y + pts[3].y) / 4;
      return pts.map((p) => ({
        x: cx + (p.x - cx) * r,
        y: cy + (p.y - cy) * r,
      }));
    };

    // Sort projected solid polygons by depth from back to front (Painter's Algorithm)
    projectedFaces.sort((a, b) => b.avgDepth - a.avgDepth);

    // Draw all floor/ceiling/wall tiles
    projectedFaces.forEach((face) => {
      ctx.beginPath();
      ctx.moveTo(face.points[0].x, face.points[0].y);
      for (let i = 1; i < face.points.length; i++) {
        ctx.lineTo(face.points[i].x, face.points[i].y);
      }
      ctx.closePath();
      ctx.fillStyle = face.color;
      ctx.fill();

      // Draw custom Backrooms Level 0 patterns using a clipping mask
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(face.points[0].x, face.points[0].y);
      for (let i = 1; i < face.points.length; i++) {
        ctx.lineTo(face.points[i].x, face.points[i].y);
      }
      ctx.closePath();
      ctx.clip();

      if (face.faceType === "wall") {
        // Draw wallpaper vertical strip panel lines
        for (let i = 1; i < 3; i++) {
          const u = i / 3;
          const bx = face.points[0].x * (1 - u) + face.points[1].x * u;
          const by = face.points[0].y * (1 - u) + face.points[1].y * u;
          const tx = face.points[3].x * (1 - u) + face.points[2].x * u;
          const ty = face.points[3].y * (1 - u) + face.points[2].y * u;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(tx, ty);
          ctx.strokeStyle = "rgba(110, 100, 30, 0.18)"; // wallpaper seam lines
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        // Draw column chevron strip shapes (nested chevrons pointing UP!)
        for (let s = 0; s < 3; s++) {
          const u = (s + 0.5) / 3;
          const bx = face.points[0].x * (1 - u) + face.points[1].x * u;
          const by = face.points[0].y * (1 - u) + face.points[1].y * u;
          const tx = face.points[3].x * (1 - u) + face.points[2].x * u;
          const ty = face.points[3].y * (1 - u) + face.points[2].y * u;

          const bw = Math.abs(face.points[1].x - face.points[0].x) / 3;
          const tw = Math.abs(face.points[2].x - face.points[3].x) / 3;

          for (let j = 1; j < 8; j++) {
            const v = j / 8;
            const px = bx * (1 - v) + tx * v;
            const py = by * (1 - v) + ty * v;
            const w = bw * (1 - v) + tw * v;
            const cw = w * 0.35;
            const ch = cw * 0.4;

            // First chevron
            ctx.beginPath();
            ctx.moveTo(px - cw / 2, py + ch / 2);
            ctx.lineTo(px, py - ch / 2);
            ctx.lineTo(px + cw / 2, py + ch / 2);
            
            // Nested second chevron slightly below
            ctx.moveTo(px - cw / 2, py + ch * 1.1);
            ctx.lineTo(px, py + ch * 0.1);
            ctx.lineTo(px + cw / 2, py + ch * 1.1);

            ctx.strokeStyle = "rgba(105, 95, 30, 0.22)"; // brownish-yellow chevron color matching the picture
            ctx.lineWidth = 1.6;
            ctx.stroke();
          }
        }

        // Draw the white molding baseboard trim at the bottom of the walls and pillars! (From the picture!)
        const b0 = face.points[0];
        const b1 = face.points[1];
        const b2 = {
          x: face.points[1].x * 0.93 + face.points[2].x * 0.07,
          y: face.points[1].y * 0.93 + face.points[2].y * 0.07,
        };
        const b3 = {
          x: face.points[0].x * 0.93 + face.points[3].x * 0.07,
          y: face.points[0].y * 0.93 + face.points[3].y * 0.07,
        };
        ctx.beginPath();
        ctx.moveTo(b0.x, b0.y);
        ctx.lineTo(b1.x, b1.y);
        ctx.lineTo(b2.x, b2.y);
        ctx.lineTo(b3.x, b3.y);
        ctx.closePath();
        ctx.fillStyle = "#E8E4D3"; // beautiful off-white baseboard trim
        ctx.fill();

        // Baseboard top shadow line for extreme 3D depth
        ctx.beginPath();
        ctx.moveTo(b3.x, b3.y);
        ctx.lineTo(b2.x, b2.y);
        ctx.strokeStyle = "rgba(0, 0, 0, 0.18)";
        ctx.lineWidth = 1;
        ctx.stroke();

        // Draw white crown molding trim at the top of the walls/pillars (From the picture!)
        const t0 = {
          x: face.points[3].x * 0.96 + face.points[0].x * 0.04,
          y: face.points[3].y * 0.96 + face.points[0].y * 0.04,
        };
        const t1 = {
          x: face.points[2].x * 0.96 + face.points[1].x * 0.04,
          y: face.points[2].y * 0.96 + face.points[1].y * 0.04,
        };
        const t2 = face.points[2];
        const t3 = face.points[3];
        ctx.beginPath();
        ctx.moveTo(t0.x, t0.y);
        ctx.lineTo(t1.x, t1.y);
        ctx.lineTo(t2.x, t2.y);
        ctx.lineTo(t3.x, t3.y);
        ctx.closePath();
        ctx.fillStyle = "#E8E4D3"; // off-white crown molding
        ctx.fill();

      } else if (face.faceType === "floor") {
        // Coarse carpet fibers textured cross-hatching in a warm color matching the picture
        ctx.strokeStyle = "rgba(100, 85, 30, 0.09)";
        ctx.lineWidth = 1.2;
        for (let i = 1; i < 9; i++) {
          const u = i / 9;
          const x1 = face.points[0].x * (1 - u) + face.points[1].x * u;
          const y1 = face.points[0].y * (1 - u) + face.points[1].y * u;
          const x2 = face.points[3].x * (1 - u) + face.points[2].x * u;
          const y2 = face.points[3].y * (1 - u) + face.points[2].y * u;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();

          const x3 = face.points[0].x * (1 - u) + face.points[3].x * u;
          const y3 = face.points[0].y * (1 - u) + face.points[3].y * u;
          const x4 = face.points[1].x * (1 - u) + face.points[2].x * u;
          const y4 = face.points[1].y * (1 - u) + face.points[2].y * u;
          ctx.beginPath();
          ctx.moveTo(x3, y3);
          ctx.lineTo(x4, y4);
          ctx.stroke();
        }
      } else if (face.faceType === "ceiling") {
        // Draw acoustic ceiling tiles grid
        ctx.strokeStyle = "rgba(45, 40, 20, 0.22)";
        ctx.lineWidth = 1.2;
        for (let i = 1; i < 4; i++) {
          const u = i / 4;
          const x1 = face.points[0].x * (1 - u) + face.points[1].x * u;
          const y1 = face.points[0].y * (1 - u) + face.points[1].y * u;
          const x2 = face.points[3].x * (1 - u) + face.points[2].x * u;
          const y2 = face.points[3].y * (1 - u) + face.points[2].y * u;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();

          const x3 = face.points[0].x * (1 - u) + face.points[3].x * u;
          const y3 = face.points[0].y * (1 - u) + face.points[3].y * u;
          const x4 = face.points[1].x * (1 - u) + face.points[2].x * u;
          const y4 = face.points[1].y * (1 - u) + face.points[2].y * u;
          ctx.beginPath();
          ctx.moveTo(x3, y3);
          ctx.lineTo(x4, y4);
          ctx.stroke();
        }

        // Render glowing rectangular fluorescent lights
        if ((face.gridX + face.gridY) % 3 === 0 && face.gridX % 2 === 0) {
          // Dark bronze-metallic frame housing
          const framePoints = getInsetPoints(face.points, 0.8);
          ctx.beginPath();
          ctx.moveTo(framePoints[0].x, framePoints[0].y);
          for (let i = 1; i < 4; i++) ctx.lineTo(framePoints[i].x, framePoints[i].y);
          ctx.closePath();
          ctx.fillStyle = "#545030";
          ctx.fill();

          // Luminous bright-yellow ambient glow halo
          const haloPoints = getInsetPoints(face.points, 0.9);
          ctx.beginPath();
          ctx.moveTo(haloPoints[0].x, haloPoints[0].y);
          for (let i = 1; i < 4; i++) ctx.lineTo(haloPoints[i].x, haloPoints[i].y);
          ctx.closePath();
          ctx.fillStyle = "rgba(255, 255, 210, 0.16)";
          ctx.fill();

          // Super bright-white tubes area inside the casing with blur shadow
          const tubePoints = getInsetPoints(face.points, 0.7);
          ctx.beginPath();
          ctx.moveTo(tubePoints[0].x, tubePoints[0].y);
          for (let i = 1; i < 4; i++) ctx.lineTo(tubePoints[i].x, tubePoints[i].y);
          ctx.closePath();
          ctx.fillStyle = "#FFFFFC";
          ctx.shadowColor = "rgba(255, 255, 225, 0.75)";
          ctx.shadowBlur = 12;
          ctx.fill();
          ctx.shadowBlur = 0; // Reset shadow blur immediately!

          // Draw real parallel grille line louvers across the light (matches the picture perfectly!)
          ctx.strokeStyle = "rgba(60, 50, 20, 0.38)";
          ctx.lineWidth = 1;
          for (let k = 1; k < 4; k++) {
            const ku = k / 4;
            const lx1 = tubePoints[0].x * (1 - ku) + tubePoints[1].x * ku;
            const ly1 = tubePoints[0].y * (1 - ku) + tubePoints[1].y * ku;
            const lx2 = tubePoints[3].x * (1 - ku) + tubePoints[2].x * ku;
            const ly2 = tubePoints[3].y * (1 - ku) + tubePoints[2].y * ku;
            ctx.beginPath();
            ctx.moveTo(lx1, ly1);
            ctx.lineTo(lx2, ly2);
            ctx.stroke();
          }
        }
      }
      ctx.restore();

      // Draw subtle grid lines on floors/ceilings
      if (face.faceType === "floor") {
        ctx.strokeStyle = "rgba(0,0,0,0.12)";
        ctx.stroke();
      } else if (face.faceType === "wall") {
        ctx.strokeStyle = "rgba(0,0,0,0.08)";
        ctx.stroke();
      } else if (face.faceType === "chest") {
        // Draw wood plank details on container
        ctx.strokeStyle = "#4E342E";
        ctx.stroke();
      } else if (face.faceType === "elevator") {
        // glowing green stripes
        ctx.strokeStyle = "#4CAF50";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.lineWidth = 1;
      }
    });

    // Draw Loot Items on floor
    level.items.forEach((item) => {
      const p = projectPoint(item.x, item.y, 0.1);
      if (!p) return;

      const size = (12 / p.depth) * 1.5; // perspective size
      if (size <= 0) return;

      // draw small floating item capsule
      ctx.beginPath();
      // oscillate hover floating heights
      const bounce = Math.sin(Date.now() * 0.005 + item.x) * 4;
      ctx.arc(p.x, p.y + bounce, size, 0, Math.PI * 2);
      ctx.fillStyle = item.color;
      ctx.fill();

      // Shadow on floor
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 8, size * 1.2, size * 0.4, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(0,0,0,0.25)";
      ctx.fill();

      // Name tag if very close
      if (p.depth < 2.5) {
        ctx.font = "10px monospace";
        ctx.fillStyle = "#FFFFFF";
        ctx.textAlign = "center";
        ctx.fillText(item.name, p.x, p.y + bounce - size - 4);
      }
    });

    // Draw Entities (Scary Monsters as billboard cards!)
    level.entities.forEach((ent) => {
      const p = projectPoint(ent.x, ent.y, 0.45); // chest level
      if (!p) return;

      const scale = 55 / p.depth;
      const w = scale * ent.size * 2.2;
      const h = scale * ent.size * 3.5;

      // Draw shadow
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + h / 2, w * 0.8, w * 0.3, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.fill();

      // Monster Graphics depending on type
      if (ent.type === "smiler") {
        // Pitch black glowing card
        ctx.fillStyle = "rgba(10,10,10,0.92)";
        ctx.fillRect(p.x - w / 2, p.y - h / 2, w, h);

        // Smiler face: huge white glowing mouth and round white eyes
        const pL = 1 - p.depth / 8; // fade eyes in dark
        ctx.fillStyle = `rgba(255,255,255,${Math.max(0.4, pL)})`;
        // eyes
        ctx.beginPath();
        ctx.arc(p.x - w * 0.2, p.y - h * 0.15, w * 0.08, 0, Math.PI * 2);
        ctx.arc(p.x + w * 0.2, p.y - h * 0.15, w * 0.08, 0, Math.PI * 2);
        ctx.fill();

        // grinning mouth with teeth lines
        ctx.beginPath();
        ctx.arc(p.x, p.y + h * 0.1, w * 0.35, 0, Math.PI, false);
        ctx.strokeStyle = `rgba(255,255,255,${Math.max(0.4, pL)})`;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.lineWidth = 1;
      } else if (ent.type === "hound") {
        // Dog-like creeping beast billboard
        ctx.fillStyle = "rgba(40,32,25,0.95)";
        ctx.beginPath();
        ctx.moveTo(p.x - w / 2, p.y + h / 2);
        ctx.lineTo(p.x - w * 0.25, p.y - h * 0.2);
        ctx.lineTo(p.x + w * 0.25, p.y - h * 0.2);
        ctx.lineTo(p.x + w / 2, p.y + h / 2);
        ctx.closePath();
        ctx.fill();

        // Glowing red eyes
        ctx.fillStyle = "#FF1744";
        ctx.beginPath();
        ctx.arc(p.x - w * 0.1, p.y - h * 0.05, 3, 0, Math.PI * 2);
        ctx.arc(p.x + w * 0.1, p.y - h * 0.05, 3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Default terrifying pale humanoid shadow card
        ctx.fillStyle = "rgba(22,18,15,0.95)";
        // torso
        ctx.fillRect(p.x - w * 0.3, p.y - h * 0.1, w * 0.6, h * 0.6);
        // head
        ctx.beginPath();
        ctx.arc(p.x, p.y - h * 0.25, w * 0.22, 0, Math.PI * 2);
        ctx.fill();

        // Glowing pupils
        ctx.fillStyle = "#FFD700";
        ctx.beginPath();
        ctx.arc(p.x - w * 0.07, p.y - h * 0.24, 2, 0, Math.PI * 2);
        ctx.arc(p.x + w * 0.07, p.y - h * 0.24, 2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw stun indicator
      if (ent.stunTimer > 0) {
        ctx.font = "11px monospace";
        ctx.fillStyle = "#00E5FF";
        ctx.textAlign = "center";
        ctx.fillText("⚡ STUNNED", p.x, p.y - h * 0.45);
      }

      // Draw enemy health bar
      const hpPercent = ent.health / ent.maxHealth;
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(p.x - w * 0.4, p.y - h * 0.4, w * 0.8, 4);
      ctx.fillStyle = "#F44336";
      ctx.fillRect(p.x - w * 0.4, p.y - h * 0.4, w * 0.8 * hpPercent, 4);
    });

    // Draw Particles
    particles.current.forEach((part) => {
      const p = projectPoint(part.x, part.y, part.z);
      if (!p) return;

      const size = (part.size * 10) / p.depth;
      if (size <= 0) return;

      ctx.beginPath();
      ctx.arc(p.x, p.y, size, 0, Math.PI * 2);
      ctx.fillStyle = part.color;
      ctx.globalAlpha = part.alpha;
      ctx.fill();
      ctx.globalAlpha = 1.0;
    });

    // Draw the 3D Player Character sprite (at camera position bottom center)
    // High-fidelity 3D human character skeleton and dynamic locomotion animation system!
    const pHeight = 90;
    const pWidth = 65;
    const pxPos = centerX;
    const pyPos = canvas.height - 75;

    // 1. Process physics-based walk cycle and blend parameters
    const weight = animWeight.current; // 0 for idle, 1 for full locomotion
    const leanF = animLeanForward.current; // Forward/backward lean angle
    const leanS = animLeanSide.current; // Side-to-side roll/tilt angle
    const walkT = animWalkTime.current; // Continuous smooth phase
    const keys = keysPressed.current;
    const isSprinting = !!(keys["shift"] && player.stamina > 5 && (keys["w"] || keys["arrowup"] || keys["s"] || keys["arrowdown"]));

    // 2. Multi-joint skeletal coordinate solver
    // Hips: Vertical bobbing + horizontal sway + idle breathing wave
    const bob = Math.sin(walkT * 2) * (isSprinting ? 4.5 : 3.0) * weight;
    const sway = Math.sin(walkT) * (isSprinting ? 3.5 : 2.2) * weight;
    const breath = Math.sin(Date.now() * 0.0022) * 1.0 * (1 - weight);
    
    const hipX = pxPos + sway;
    const hipY = pyPos - 32 + bob + breath;

    // Legs: Compute foot target positions (Lift and Stride paths)
    const phaseL = walkT;
    const phaseR = walkT + Math.PI;
    const strideLength = (isSprinting ? 12.0 : 8.5) * weight;
    const liftHeight = (isSprinting ? 9.0 : 5.5) * weight;

    // Left foot coordinates
    const lFootX = pxPos - 8.5 + sway + Math.sin(phaseL) * strideLength;
    const lFootY = pyPos + 2 - Math.max(0, -Math.cos(phaseL)) * liftHeight;

    // Right foot coordinates
    const rFootX = pxPos + 8.5 + sway + Math.sin(phaseR) * strideLength;
    const rFootY = pyPos + 2 - Math.max(0, -Math.cos(phaseR)) * liftHeight;

    // Knees: Flexible joint Solver (flexes organically towards foot/hip axis)
    const lKneeX = (lFootX + (hipX - 6.5)) / 2 - 2.5 - (weight * 2.5);
    const lKneeY = (lFootY + hipY) / 2 + 1.5;

    const rKneeX = (rFootX + (hipX + 6.5)) / 2 + 2.5 + (weight * 2.5);
    const rKneeY = (rFootY + hipY) / 2 + 1.5;

    // Spine & Neck: Rotated and tilted relative to Hips based on velocity/turns
    const spineLength = 26;
    const neckX = hipX + leanS * 14.5;
    const neckY = hipY - spineLength + Math.abs(leanF) * 4.0;

    // Shoulders: Rigid collar line connected to Neck with side roll
    const shoulderOffset = 16.5;
    const lShoulderX = neckX - shoulderOffset + leanS * 1.5;
    const lShoulderY = neckY + 1.5 - leanS * 3.0;

    const rShoulderX = neckX + shoulderOffset + leanS * 1.5;
    const rShoulderY = neckY + 1.5 + leanS * 3.0;

    // Head: Resting on Neck with dynamic bobbing, lean offsets, and vertical camera pitch!
    const headBobAmt = Math.cos(walkT * 2) * (isSprinting ? 2.0 : 1.2) * weight + Math.sin(Date.now() * 0.0022) * 0.4 * (1 - weight);
    const headX = neckX + leanS * 4.0;
    const headY = neckY - 14.0 + headBobAmt + (pitchRef.current * 4.5);

    // Arms: Swing opposite to legs (Left arm swings with Left leg's cycle)
    const swingL = Math.cos(phaseL) * (isSprinting ? 7.5 : 5.0) * weight;
    const lElbowX = lShoulderX - 4.5 + swingL * 0.5;
    const lElbowY = lShoulderY + 11.5 + (Math.sin(phaseL) * 2.0 * weight);
    const lHandX = lElbowX + 2.5 + swingL * 0.8;
    const lHandY = lElbowY + 8.5;

    // Right arm firmly holds weapon but inherits chest bobbing and recoil vibration
    const recoilKick = keysPressed.current[" "] ? (Math.random() - 0.5) * 3.0 : 0;
    const swingR = Math.sin(phaseR) * 1.8 * weight;
    const rElbowX = rShoulderX + 3.5 - weight;
    const rElbowY = rShoulderY + 11.5 + swingR;
    const rHandX = rElbowX - 4.5 + recoilKick;
    const rHandY = rElbowY + 6.5 + recoilKick;

    // 3. Render Ground Contact Shadow
    // Shadow stretches and centers under the active feet weight distribution
    const shadowCenter = pxPos + sway;
    ctx.beginPath();
    ctx.ellipse(shadowCenter, pyPos + pHeight * 0.1, pWidth * (0.65 + weight * 0.08), pWidth * 0.22, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.fill();

    // 4. Render Leg Pants (Thick hazmat suit segments)
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Left leg thigh
    ctx.beginPath();
    ctx.moveTo(hipX - 6.5, hipY);
    ctx.lineTo(lKneeX, lKneeY);
    ctx.strokeStyle = "#9E8402"; // shadow deep yellow
    ctx.lineWidth = 11.5;
    ctx.stroke();

    // Left leg calf
    ctx.beginPath();
    ctx.moveTo(lKneeX, lKneeY);
    ctx.lineTo(lFootX, lFootY);
    ctx.strokeStyle = "#FADB14"; // bright suit yellow
    ctx.stroke();

    // Right leg thigh
    ctx.beginPath();
    ctx.moveTo(hipX + 6.5, hipY);
    ctx.lineTo(rKneeX, rKneeY);
    ctx.strokeStyle = "#806B00"; // dark shadow yellow
    ctx.stroke();

    // Right leg calf
    ctx.beginPath();
    ctx.moveTo(rKneeX, rKneeY);
    ctx.lineTo(rFootX, rFootY);
    ctx.strokeStyle = "#9E8402";
    ctx.stroke();

    // 5. Heavy Black Protective Combat Boots
    ctx.fillStyle = "#121212";
    ctx.strokeStyle = "#050505";
    ctx.lineWidth = 1.6;

    // Left boot
    ctx.beginPath();
    ctx.roundRect(lFootX - 6, lFootY - 4, 12, 6, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(lFootX - 7, lFootY + 1.5, 14, 2.2); // thick heel sole

    // Right boot
    ctx.fillStyle = "#1B1B1B";
    ctx.beginPath();
    ctx.roundRect(rFootX - 6, rFootY - 4, 12, 6, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(rFootX - 7, rFootY + 1.5, 14, 2.2);

    // 6. Oxygen Life Support Backpack Canister
    // Brackets
    ctx.fillStyle = "#222222";
    ctx.fillRect(hipX - 12, hipY - 24, 24, 3.2);
    ctx.fillRect(hipX - 12, hipY - 11, 24, 3.2);

    // Canister metal tank gradient
    const tankGrad = ctx.createLinearGradient(hipX - 8, 0, hipX + 8, 0);
    tankGrad.addColorStop(0, "#9E8402");
    tankGrad.addColorStop(0.35, "#FFE12B");
    tankGrad.addColorStop(1, "#705E00");
    ctx.fillStyle = tankGrad;
    ctx.beginPath();
    ctx.roundRect(hipX - 8, hipY - 28, 16, 23, 4.5);
    ctx.fill();

    // Brass pressure valve
    ctx.fillStyle = "#CFD8DC";
    ctx.fillRect(hipX - 3, hipY - 32, 6, 4.2);
    ctx.fillStyle = "#B0BEC5";
    ctx.fillRect(hipX - 4, hipY - 31, 8, 1.8);

    // Corrugated flexible respirator hose feeding from tank to gas mask
    ctx.beginPath();
    ctx.moveTo(hipX, hipY - 32);
    ctx.bezierCurveTo(
      hipX - 14, hipY - 32,
      headX - 13, headY - 1.0,
      headX - 4.5, headY - 2.0
    );
    ctx.strokeStyle = "#161616";
    ctx.lineWidth = 3.6;
    ctx.stroke();

    // 7. Torso Suit Jacket
    const torsoGrad = ctx.createLinearGradient(neckX - 17.5, 0, neckX + 17.5, 0);
    torsoGrad.addColorStop(0, "#9E8402");
    torsoGrad.addColorStop(0.25, "#FADB14");
    torsoGrad.addColorStop(0.72, "#FFE12B");
    torsoGrad.addColorStop(1, "#806B00");
    ctx.fillStyle = torsoGrad;

    ctx.beginPath();
    ctx.roundRect(neckX - 17, neckY, 34, 30, 5.5);
    ctx.fill();

    // High-fidelity harness web strapping
    ctx.strokeStyle = "#121212";
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(lShoulderX + 2, lShoulderY);
    ctx.lineTo(hipX + 9, hipY);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(rShoulderX - 2, rShoulderY);
    ctx.lineTo(hipX - 9, hipY);
    ctx.stroke();

    // 8. Dynamic Biohazard Symbol on Suit Back
    const bioX = neckX;
    const bioY = neckY + 16.0;
    ctx.save();
    ctx.translate(bioX, bioY);
    ctx.scale(1.15, 1.15);
    
    ctx.fillStyle = "#121212";
    ctx.strokeStyle = "#121212";
    ctx.lineWidth = 1.2;

    // 3 interlocking rings
    for (let i = 0; i < 3; i++) {
      const angle = (i * Math.PI * 2) / 3 - Math.PI / 2;
      const rx = Math.cos(angle) * 3.1;
      const ry = Math.sin(angle) * 3.1;
      ctx.beginPath();
      ctx.arc(rx, ry, 3.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Outer center lock block
    ctx.beginPath();
    ctx.arc(0, 0, 1.85, 0, Math.PI * 2);
    ctx.fill();

    // Center yellow matching core hub
    ctx.beginPath();
    ctx.arc(0, 0, 1.0, 0, Math.PI * 2);
    ctx.fillStyle = "#FADB14";
    ctx.fill();

    // Slits
    for (let i = 0; i < 3; i++) {
      const angle = (i * Math.PI * 2) / 3 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(angle) * 4.2, Math.sin(angle) * 4.2);
      ctx.strokeStyle = "#FADB14";
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
    ctx.restore();

    // 9. Arms and Heavy Protective Rubber Gloves
    // Left arm
    ctx.strokeStyle = torsoGrad;
    ctx.lineWidth = 8.2;
    ctx.beginPath();
    ctx.moveTo(lShoulderX, lShoulderY);
    ctx.lineTo(lElbowX, lElbowY);
    ctx.lineTo(lHandX, lHandY);
    ctx.stroke();

    // Right arm holding weapon
    ctx.beginPath();
    ctx.moveTo(rShoulderX, rShoulderY);
    ctx.lineTo(rElbowX, rElbowY);
    ctx.lineTo(rHandX, rHandY);
    ctx.stroke();

    // Gloves (Matte black protective rubber)
    ctx.fillStyle = "#121212";
    ctx.strokeStyle = "#050505";
    ctx.lineWidth = 1.5;

    // Left glove
    ctx.beginPath();
    ctx.arc(lHandX, lHandY, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Right glove
    ctx.beginPath();
    ctx.arc(rHandX, rHandY, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 10. Protective Helmet Hood & Gas Mask (Rear-Profile view)
    const headGrad = ctx.createLinearGradient(headX - 14, 0, headX + 14, 0);
    headGrad.addColorStop(0, "#9E8402");
    headGrad.addColorStop(0.3, "#FADB14");
    headGrad.addColorStop(1, "#806B00");
    ctx.fillStyle = headGrad;
    
    ctx.beginPath();
    ctx.arc(headX, headY, 12.2, 0, Math.PI * 2);
    ctx.fill();

    // Black heavy straps crossing behind the helmet hood
    ctx.strokeStyle = "#0A0A0A";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(headX - 11, headY - 2.5);
    ctx.lineTo(headX + 11, headY - 2.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(headX - 10, headY - 7.5);
    ctx.lineTo(headX + 10, headY + 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(headX - 10, headY + 1.5);
    ctx.lineTo(headX + 10, headY - 7.5);
    ctx.stroke();

    // Twin side cylindrical respirator filters
    ctx.fillStyle = "#111111";
    ctx.strokeStyle = "#1A1A1A";
    ctx.lineWidth = 1.0;
    
    ctx.beginPath();
    ctx.roundRect(headX - 15.5, headY - 2.0, 5.2, 8.5, 1.2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(headX + 10.3, headY - 2.0, 5.2, 8.5, 1.2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#1E1E1E";
    ctx.fillRect(headX - 14.5, headY - 8.5, 2.8, 5.0);
    ctx.fillRect(headX + 11.5, headY - 8.5, 2.8, 5.0);

    // 11. Dynamic Active Weapon (Drawn in hands) - Tilting dynamically based on pitch!
    ctx.fillStyle = "#3A3A3A";
    ctx.strokeStyle = "#1A1A1A";
    ctx.lineWidth = 2.0;

    const weapX = rHandX;
    const weapY = rHandY - 2.0;

    // Calculate vertical aim offset
    const aimOffset = pitchRef.current * 14.0;
    const aimOffsetH = pitchRef.current * 4.0;

    if (activeWeapon.type === "melee") {
      // Shiny red crowbar weapon
      ctx.strokeStyle = "#900000";
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(weapX, weapY);
      ctx.lineTo(weapX + 11 + aimOffsetH, weapY - 24 - aimOffset);
      ctx.arc(weapX + 9 + aimOffsetH, weapY - 24 - aimOffset, 3, Math.PI, 0, false);
      ctx.stroke();
    } else {
      // Weapon gun barrel pointing forward and tilting matching the eye gaze pitch
      ctx.strokeStyle = "#161616";
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(weapX, weapY);
      ctx.lineTo(weapX + 3.0 + aimOffsetH, weapY - 25.5 - aimOffset);
      ctx.stroke();
      
      // Weapon specific auxiliary chamber / taser electrodes
      if (activeWeapon.id === "taser") {
        ctx.strokeStyle = "#00E5FF";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(weapX + 3.0 + aimOffsetH, weapY - 25.5 - aimOffset);
        ctx.lineTo(weapX + 4.2 + aimOffsetH, weapY - 29.5 - aimOffset);
        ctx.stroke();
      } else if (activeWeapon.id === "almond_launcher") {
        ctx.fillStyle = "#00E5FF";
        ctx.beginPath();
        ctx.arc(weapX + 1.0 + aimOffsetH * 0.4, weapY - 11.0 - aimOffset * 0.4, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.lineWidth = 1;

    // Reset translation matrix
    if (shakeIntensity > 0) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }

    // VHS overlay and retro filters
    // Low sanity static lines
    if (sanityStatic > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${Math.random() * sanityStatic * 0.12})`;
      for (let i = 0; i < canvas.height; i += 4) {
        if (Math.random() < 0.15) {
          ctx.fillRect(0, i + Math.floor(Math.random() * 4), canvas.width, 1);
        }
      }
    }

    // Hit Damage Flash
    if (hitFlash > 0) {
      ctx.fillStyle = `rgba(138, 3, 3, ${hitFlash})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    // Proximity mic volume vibration on HUD borders
    if (micActive && micVolume > 0.05) {
      ctx.strokeStyle = `rgba(0, 229, 255, ${micVolume * 1.5})`;
      ctx.lineWidth = 4;
      ctx.strokeRect(0, 0, canvas.width, canvas.height);
      ctx.lineWidth = 1;
    }

    // --- 2D RADAR HUD MINIMAP WITH FOG OF WAR ---
    // 1. Reveal tiles in immediate vicinity
    const revealRadius = 3.6;
    const pTileX = Math.floor(player.x);
    const pTileY = Math.floor(player.y);
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const tx = pTileX + dx;
        const ty = pTileY + dy;
        if (tx >= 0 && tx < level.width && ty >= 0 && ty < level.height) {
          const dist = Math.sqrt((tx + 0.5 - player.x) ** 2 + (ty + 0.5 - player.y) ** 2);
          if (dist <= revealRadius) {
            exploredTiles.current.add(`${tx},${ty}`);
          }
        }
      }
    }

    // 2. Render background container circle (top-left)
    const rxCenter = 60;
    const ryCenter = 60;
    const radarRadius = 45;

    ctx.save();
    ctx.beginPath();
    ctx.arc(rxCenter, ryCenter, radarRadius, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(10, 10, 10, 0.85)"; // solid slate black background
    ctx.fill();
    ctx.strokeStyle = "rgba(180, 140, 40, 0.75)"; // amber bronze retro framing
    ctx.lineWidth = 2;
    ctx.stroke();

    // 3. Clip path to contain all tiles within circular radar frame
    ctx.beginPath();
    ctx.arc(rxCenter, ryCenter, radarRadius - 1, 0, Math.PI * 2);
    ctx.clip();

    // 4. Draw explored grid tiles
    const tileSize = 11; // scale of tiles on the radar
    for (let ty = pTileY - 5; ty <= pTileY + 5; ty++) {
      for (let tx = pTileX - 5; tx <= pTileX + 5; tx++) {
        if (tx >= 0 && tx < level.width && ty >= 0 && ty < level.height) {
          const isExplored = exploredTiles.current.has(`${tx},${ty}`);
          const cell = level.grid[ty][tx];

          // Target drawing coordinates relative to player center
          const drawX = rxCenter + (tx + 0.5 - player.x) * tileSize - tileSize / 2;
          const drawY = ryCenter + (ty + 0.5 - player.y) * tileSize - tileSize / 2;

          if (isExplored) {
            // Draw explored tile based on cell type
            if (cell.type === "wall") {
              ctx.fillStyle = "#3E2723"; // rich dark mahogany
            } else if (cell.type === "elevator") {
              // pulsing green elevator
              const pulse = 0.5 + 0.5 * Math.sin(Date.now() * 0.007);
              ctx.fillStyle = `rgba(76, 175, 80, ${pulse})`;
            } else if (cell.type === "chest") {
              ctx.fillStyle = "#FFB300"; // gold amber
            } else {
              ctx.fillStyle = "#4E3D30"; // dusty tan floor
            }
            ctx.fillRect(drawX, drawY, tileSize - 0.5, tileSize - 0.5);
          } else {
            // Unexplored (Fog of War)
            ctx.fillStyle = "#0A0A0A"; // deep obsidian void
            ctx.fillRect(drawX, drawY, tileSize - 0.5, tileSize - 0.5);
          }
        }
      }
    }

    // 5. Draw survivors and entities on minimap (if they are within explored tiles)
    level.items.forEach((item) => {
      const itx = Math.floor(item.x);
      const ity = Math.floor(item.y);
      if (exploredTiles.current.has(`${itx},${ity}`)) {
        const drawX = rxCenter + (item.x - player.x) * tileSize;
        const drawY = ryCenter + (item.y - player.y) * tileSize;
        ctx.beginPath();
        ctx.arc(drawX, drawY, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = item.color || "#00E5FF";
        ctx.fill();
      }
    });

    level.entities.forEach((ent) => {
      if (ent.health > 0) {
        const etx = Math.floor(ent.x);
        const ety = Math.floor(ent.y);
        // Entity is only shown on radar if player has explored that tile
        if (exploredTiles.current.has(`${etx},${ety}`)) {
          const drawX = rxCenter + (ent.x - player.x) * tileSize;
          const drawY = ryCenter + (ent.y - player.y) * tileSize;
          
          // Blinking scary anomaly dot
          const blink = Date.now() % 400 < 200;
          ctx.beginPath();
          ctx.arc(drawX, drawY, 3.2, 0, Math.PI * 2);
          ctx.fillStyle = blink ? "#FF1744" : "#880E4F";
          ctx.fill();
        }
      }
    });

    ctx.restore(); // end clipping region

    // 6. Draw player heading indicator triangle at the absolute center of radar
    ctx.save();
    ctx.translate(rxCenter, ryCenter);
    ctx.rotate(player.angle);
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-5, -4);
    ctx.lineTo(-5, 4);
    ctx.closePath();
    ctx.fillStyle = "#FFC107"; // signature glowing suit amber
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = 1;
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 7. Mini text banner overlay
    ctx.font = "bold 7px monospace";
    ctx.fillStyle = "rgba(180, 140, 40, 0.9)";
    ctx.textAlign = "center";
    ctx.fillText("RADAR LINK", rxCenter, ryCenter + radarRadius + 9);
  };

  // Helper color blender
  const blendColors = (color1: string, color2: string, weight: number): string => {
    const c1 = hexToRgb(color1);
    const c2 = hexToRgb(color2);
    if (!c1 || !c2) return color1;

    const r = Math.floor(c1.r * weight + c2.r * (1 - weight));
    const g = Math.floor(c1.g * weight + c2.g * (1 - weight));
    const b = Math.floor(c1.b * weight + c2.b * (1 - weight));

    return `rgb(${r},${g},${b})`;
  };

  const hexToRgb = (hex: string) => {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result
      ? {
          r: parseInt(result[1], 16),
          g: parseInt(result[2], 16),
          b: parseInt(result[3], 16),
        }
      : null;
  };

  return (
    <div ref={containerRef} className="relative w-full h-full bg-black rounded-lg overflow-hidden border-2 border-stone-800 shadow-2xl">
      {/* 3D Viewport Canvas */}
      <canvas
        ref={canvasRef}
        width={560}
        height={380}
        className="w-full h-full object-cover cursor-grab active:cursor-grabbing"
        onClick={() => sound.init()}
      />

      {/* Screen scanlines retro filter */}
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle,rgba(0,0,0,0)_60%,rgba(0,0,0,0.4)_100%)] opacity-85" />
      <div className="absolute inset-0 pointer-events-none bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.12)_50%),linear-gradient(90deg,rgba(255,0,0,0.03),rgba(0,255,0,0.01),rgba(0,0,255,0.03))] bg-[length:100%_4px,6px_100%]" />

      {/* Interact Prompt Overlay */}
      {interactPrompt && (
        <div className="absolute bottom-24 left-1/2 transform -translate-x-1/2 bg-black/85 border border-amber-500/60 px-4 py-2 rounded text-amber-400 font-mono text-xs tracking-wider animate-pulse uppercase">
          {interactPrompt}
        </div>
      )}

      {/* Flashlight Battery HUD warning */}
      {!player.isFlashlightOn && (
        <div className="absolute top-4 right-4 bg-red-950/80 border border-red-500 text-red-500 px-3 py-1 text-2xs font-mono rounded tracking-wider animate-pulse">
          ⚠️ FLASHLIGHT OFF [F]
        </div>
      )}

      {player.isFlashlightOn && player.battery < 20 && (
        <div className="absolute top-4 right-4 bg-amber-950/80 border border-amber-500 text-amber-500 px-3 py-1 text-2xs font-mono rounded tracking-wider animate-pulse">
          ⚠️ LOW BATTERY ({Math.round(player.battery)}%)
        </div>
      )}
    </div>
  );
};
