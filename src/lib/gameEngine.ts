import * as THREE from 'three';
import { WeaponType, OpponentState, BotState } from '../types';
import { soundEffects } from './soundEffects';

export class GameEngine {
  private container: HTMLDivElement;
  private canvas: HTMLCanvasElement;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private clock!: THREE.Clock;
  
  // Sun & Lighting elements
  private sunGroup!: THREE.Group;
  private sunRing1!: THREE.Mesh;
  private sunRing2!: THREE.Mesh;
  
  // Game elements
  private gunPivot!: THREE.Group;
  private muzzleFlash!: THREE.PointLight;
  private opponentMesh: THREE.Group | null = null;
  private bots: BotState[] = [];
  private botMeshes = new Map<string, THREE.Group>();
  private mountains: Array<{ x: number, z: number, radius: number }> = [];
  private visualizerTowers: THREE.Mesh[] = [];
  
  // Player state
  private velocity = new THREE.Vector3();
  private localPlayer = {
    x: 0,
    y: 1.7,
    z: 0,
    rx: 0,
    ry: 0,
    hp: 100,
    kills: 0,
    weapon: 'AR' as WeaponType,
    isDead: false
  };

  private spawnProtectionEndTime = 0;

  // Keyboard & joystick tracking
  private keys = new Map<string, boolean>();
  public joystickValues = { dx: 0, dy: 0 };
  public invertJoystick = false; // invert UP=BACK

  // Animation frame
  private animationFrameId: number | null = null;
  private isDestroyed = false;

  // Callbacks
  private onKillsUpdate: (kills: number) => void;
  private onHealthUpdate: (hp: number) => void;
  private onBotCountUpdate: (count: number) => void;
  private onNetworkUpdate?: (data: { x: number; y: number; z: number; rx: number; ry: number; hp: number; weapon: WeaponType }) => void;
  private onShootEvent?: (data: { tx: number; ty: number; tz: number }) => void;
  private onHitOpponent?: (damage: number) => void;

  constructor(
    container: HTMLDivElement,
    canvas: HTMLCanvasElement,
    callbacks: {
      onKillsUpdate: (kills: number) => void;
      onHealthUpdate: (hp: number) => void;
      onBotCountUpdate: (count: number) => void;
      onNetworkUpdate?: (data: any) => void;
      onShootEvent?: (data: any) => void;
      onHitOpponent?: (damage: number) => void;
    }
  ) {
    this.container = container;
    this.canvas = canvas;
    this.onKillsUpdate = callbacks.onKillsUpdate;
    this.onHealthUpdate = callbacks.onHealthUpdate;
    this.onBotCountUpdate = callbacks.onBotCountUpdate;
    this.onNetworkUpdate = callbacks.onNetworkUpdate;
    this.onShootEvent = callbacks.onShootEvent;
    this.onHitOpponent = callbacks.onHitOpponent;

    this.init();
  }

  private init() {
    this.clock = new THREE.Clock();
    this.scene = new THREE.Scene();
    
    // Epic sci-fi dark twilight look (Neon Hazard Lore!) with gorgeous golden sunset fog
    this.scene.background = new THREE.Color(0x0e0a1e);
    this.scene.fog = new THREE.FogExp2(0x19112a, 0.0035);

    this.camera = new THREE.PerspectiveCamera(
      70,
      this.container.clientWidth / this.container.clientHeight,
      0.1,
      2000
    );
    this.camera.position.set(0, 1.7, 0);

    // Warm, majestic & beautiful sunset lighting aligning perfectly with the giant sun
    const sunLight = new THREE.DirectionalLight(0xffedd5, 3.2);
    sunLight.position.set(400, 320, -500);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 0.5;
    sunLight.shadow.camera.far = 1500;
    const d = 300;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0003;
    this.scene.add(sunLight);

    // Dynamic sky glow sky-ground gradient (Atmospheric Hemisphere Light)
    const hemiLight = new THREE.HemisphereLight(0xffb58d, 0x16132b, 1.5);
    this.scene.add(hemiLight);

    const ambientLight = new THREE.AmbientLight(0x271f3a, 0.3);
    this.scene.add(ambientLight);

    // Dynamic gun flash light
    this.muzzleFlash = new THREE.PointLight(0xffaa00, 0, 5);
    this.muzzleFlash.position.set(0.4, -0.3, -0.8);
    this.camera.add(this.muzzleFlash);

    // Create World Map (Terrain, Trees, Mountains)
    this.createWorld();

    // Create Local Gun
    this.gunPivot = new THREE.Group();
    this.createGunWidget(this.localPlayer.weapon);
    this.camera.add(this.gunPivot);
    this.scene.add(this.camera);

    // Create WebGL Renderer
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
    });
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.setupControlListeners();
    this.animate();

    // Set starting info in UI
    this.onKillsUpdate(0);
    this.onHealthUpdate(100);
    this.onBotCountUpdate(0);
  }

  // --- MAP BUILDERS ---
  private createWorld() {
    // Beautiful stylized dark obsidian/moss grid terrain plane
    const floorGeo = new THREE.PlaneGeometry(2500, 2500);
    const floorMat = new THREE.MeshPhongMaterial({
      color: 0x111312,
      specular: 0x223322,
      shininess: 12,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // 1. GORGEOUS STARFIELD SYSTEM
    const starCount = 1200;
    const starGeo = new THREE.BufferGeometry();
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos((Math.random() * 2) - 1);
      const dist = 750 + Math.random() * 600;
      
      starPositions[i * 3] = dist * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = Math.abs(dist * Math.sin(phi) * Math.sin(theta)) + 40; // keep in above sky half
      starPositions[i * 3 + 2] = dist * Math.cos(phi);
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 1.6,
      transparent: true,
      opacity: 0.8,
    });
    const stars = new THREE.Points(starGeo, starMat);
    this.scene.add(stars);

    // 2. DETAILED GLOWING SUN ORB Rig
    this.sunGroup = new THREE.Group();
    // Inner vibrant extra-large golden-yellow core
    const sunCore = new THREE.Mesh(
      new THREE.SphereGeometry(65, 32, 32),
      new THREE.MeshBasicMaterial({ color: 0xfffbea })
    );
    this.sunGroup.add(sunCore);

    // Middle glowing neon orange aura
    const coronaA = new THREE.Mesh(
      new THREE.SphereGeometry(95, 24, 24),
      new THREE.MeshBasicMaterial({
        color: 0xffaa00,
        transparent: true,
        opacity: 0.35,
        side: THREE.BackSide
      })
    );
    this.sunGroup.add(coronaA);

    // Outer ultra-atmosphere flare glow
    const coronaB = new THREE.Mesh(
      new THREE.SphereGeometry(135, 24, 24),
      new THREE.MeshBasicMaterial({
        color: 0xff5500,
        transparent: true,
        opacity: 0.15,
        side: THREE.BackSide
      })
    );
    this.sunGroup.add(coronaB);

    // Extreme atmosphere soft bloom
    const coronaC = new THREE.Mesh(
      new THREE.SphereGeometry(200, 24, 24),
      new THREE.MeshBasicMaterial({
        color: 0xff2200,
        transparent: true,
        opacity: 0.05,
        side: THREE.BackSide
      })
    );
    this.sunGroup.add(coronaC);

    // high-tech orbital ring 1 (inner glowing disc)
    const ringGeo1 = new THREE.RingGeometry(145, 149, 64);
    const ringMat1 = new THREE.MeshBasicMaterial({
      color: 0xffd044,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.55
    });
    this.sunRing1 = new THREE.Mesh(ringGeo1, ringMat1);
    this.sunRing1.rotation.x = Math.PI / 3;
    this.sunRing1.rotation.y = Math.PI / 4;
    this.sunGroup.add(this.sunRing1);

    // high-tech orbital ring 2 (outer glowing counter-disc)
    const ringGeo2 = new THREE.RingGeometry(165, 168, 64);
    const ringMat2 = new THREE.MeshBasicMaterial({
      color: 0xff3300,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.35
    });
    this.sunRing2 = new THREE.Mesh(ringGeo2, ringMat2);
    this.sunRing2.rotation.x = -Math.PI / 4;
    this.sunRing2.rotation.y = -Math.PI / 3;
    this.sunGroup.add(this.sunRing2);

    this.sunGroup.position.set(400, 320, -500);
    this.scene.add(this.sunGroup);

    // Spawning 16 Glowing Neon Audio Visualizer Horizon Towers (referencing webaudio_visualizer)
    const numTowers = 16;
    const towerGeo = new THREE.BoxGeometry(6.5, 1, 6.5);
    towerGeo.translate(0, 0.5, 0); // shift origin to base so scaling goes upward
    const colors = [0xff00bb, 0x00efff, 0x00ffaa, 0xffaa00, 0x9900ff, 0xff0033];
    for (let i = 0; i < numTowers; i++) {
      const color = colors[i % colors.length];
      const towerMat = new THREE.MeshPhongMaterial({
        color: color,
        emissive: color,
        emissiveIntensity: 0.75,
        shininess: 100,
        flatShading: true,
        transparent: true,
        opacity: 0.8
      });
      const tower = new THREE.Mesh(towerGeo, towerMat);
      const angle = (i / numTowers) * Math.PI * 2;
      const radius = 290 + Math.random() * 60; // majestic outer perimeter
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      tower.position.set(x, 0, z);
      tower.castShadow = true;
      tower.receiveShadow = true;

      // Bright crowning beacon on top of each pillar
      const beacon = new THREE.Mesh(
        new THREE.DodecahedronGeometry(3.6, 1),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      beacon.position.y = 1.0;
      tower.add(beacon);

      this.scene.add(tower);
      this.visualizerTowers.push(tower);
    }

    // 3. SPAWN 220 BEAUTIFUL DETAILED PROCEDURAL TREES (3 Diverse Species!)
    for (let i = 0; i < 220; i++) {
      const tree = new THREE.Group();
      const treeType = Math.floor(Math.random() * 3);

      if (treeType === 0) {
        // Variant A: Futuristic Layered Pine Forest Tree
        const trunkGeo = new THREE.CylinderGeometry(0.24, 0.38, 4.2, 6);
        const trunkMat = new THREE.MeshPhongMaterial({ color: 0x482d1c, flatShading: true });
        const trunk = new THREE.Mesh(trunkGeo, trunkMat);
        trunk.position.y = 2.1;
        tree.add(trunk);

        const leafColor = 0x1d4722 + (Math.floor(Math.random() * 3) * 0x051306);
        const leafMat = new THREE.MeshPhongMaterial({ color: leafColor, flatShading: true });
        
        for (let j = 0; j < 3; j++) {
          const coneH = 3.2 - j * 0.45;
          const coneR = 2.4 - j * 0.5;
          const cone = new THREE.Mesh(new THREE.ConeGeometry(coneR, coneH, 6), leafMat);
          cone.position.y = 3.4 + j * 1.45;
          cone.rotation.y = j * 0.4 + Math.random() * 0.1;
          tree.add(cone);
        }
      } else if (treeType === 1) {
        // Variant B: Cyber Bloom (Blossom) Tree with glowing clusters
        const trunkGeo = new THREE.CylinderGeometry(0.32, 0.48, 4.6, 5);
        const trunkMat = new THREE.MeshPhongMaterial({ color: 0x221a17, flatShading: true });
        const trunk = new THREE.Mesh(trunkGeo, trunkMat);
        trunk.position.y = 2.3;
        tree.add(trunk);

        const leavesColor = Math.random() > 0.5 ? 0xff3bb3 : 0xab42ff;
        const leafMat = new THREE.MeshPhongMaterial({ 
          color: leavesColor, 
          flatShading: true,
          emissive: leavesColor,
          emissiveIntensity: 0.16
        });

        const clusters = [
          { r: 1.7, ox: 0, oy: 4.6, oz: 0 },
          { r: 1.3, ox: -0.9, oy: 4.1, oz: 0.5 },
          { r: 1.2, ox: 0.8, oy: 4.3, oz: -0.8 },
          { r: 1.0, ox: 0.4, oy: 5.2, oz: 0.6 }
        ];

        clusters.forEach(c => {
          const m = new THREE.Mesh(new THREE.DodecahedronGeometry(c.r), leafMat);
          m.position.set(c.ox, c.oy, c.oz);
          tree.add(m);
        });
      } else {
        // Variant C: Cyberpalm / Tech Needle Spike Tree
        const trunkGeo = new THREE.CylinderGeometry(0.14, 0.32, 5.8, 4);
        const trunkMat = new THREE.MeshPhongMaterial({ color: 0x3d3844, flatShading: true });
        const trunk = new THREE.Mesh(trunkGeo, trunkMat);
        trunk.position.y = 2.9;
        trunk.rotation.z = (Math.random() - 0.5) * 0.12;
        tree.add(trunk);

        const leafMat = new THREE.MeshPhongMaterial({ color: 0x00ff99, flatShading: true, shininess: 40 });
        for (let j = 0; j < 8; j++) {
          const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.6, 4), leafMat);
          const angle = (j / 8) * Math.PI * 2;
          leaf.position.set(Math.cos(angle) * 0.9, 5.2, Math.sin(angle) * 0.9);
          leaf.rotation.z = Math.cos(angle) * 0.8 - Math.PI / 3;
          leaf.rotation.x = Math.sin(angle) * 0.8;
          leaf.rotation.y = -angle;
          tree.add(leaf);
        }
      }

      const x = (Math.random() - 0.5) * 850;
      const z = (Math.random() - 0.5) * 850;
      
      if (Math.abs(x) > 12 && Math.abs(z) > 12) {
        const scaleVal = 0.85 + Math.random() * 0.5;
        tree.scale.set(scaleVal, scaleVal, scaleVal);
        tree.position.set(x, 0, z);
        this.scene.add(tree);
      }
    }

    // 4. SPAWN 18 DETAILED MOUNTAINS WITH GLOWING NEON RINGS & SNOW CAPS
    const mtColors = [0x2f2a36, 0x3b3348, 0x1d1b23];
    for (let i = 0; i < 18; i++) {
      const mountainGroup = new THREE.Group();
      const w = 45 + Math.random() * 35;
      const h = 80 + Math.random() * 45;

      // Rocky core body
      const geo = new THREE.ConeGeometry(w, h, 6);
      const mat = new THREE.MeshPhongMaterial({
        color: mtColors[Math.floor(Math.random() * mtColors.length)],
        flatShading: true,
      });
      const cone = new THREE.Mesh(geo, mat);
      cone.position.y = h / 2;
      cone.castShadow = true;
      cone.receiveShadow = true;
      mountainGroup.add(cone);

      // White realistic snow peak cap
      const capH = h * 0.35;
      const capR = w * 0.35;
      const snowCap = new THREE.Mesh(
        new THREE.ConeGeometry(capR, capH, 6),
        new THREE.MeshPhongMaterial({ color: 0xffffff, flatShading: true, shininess: 30 })
      );
      snowCap.position.y = h - capH / 2 - 0.05;
      mountainGroup.add(snowCap);

      // Epic glowing Torus Hazard rings (Season 04: Neon Hazard!)
      const ringRadius = w * 0.54;
      const neonColor = Math.random() > 0.5 ? 0x00ffcc : 0xfbff00;
      const neonRing = new THREE.Mesh(
        new THREE.TorusGeometry(ringRadius, 1.3, 8, 24),
        new THREE.MeshBasicMaterial({ color: neonColor, toneMapped: false })
      );
      neonRing.rotation.x = Math.PI / 2;
      neonRing.position.y = h * 0.44;
      mountainGroup.add(neonRing);

      // Realistic Rocky base boulders nested on perimeter
      const numBoulders = 3 + Math.floor(Math.random() * 3);
      for (let b = 0; b < numBoulders; b++) {
        const bSize = 8 + Math.random() * 11;
        const boulder = new THREE.Mesh(
          new THREE.DodecahedronGeometry(bSize),
          new THREE.MeshPhongMaterial({ color: 0x211f26, flatShading: true })
        );
        const ang = (b / numBoulders) * Math.PI * 2 + Math.random() * 0.4;
        const dist = w * 0.85;
        boulder.position.set(Math.cos(ang) * dist, -2, Math.sin(ang) * dist);
        mountainGroup.add(boulder);
      }

      const x = (Math.random() - 0.5) * 850;
      const z = (Math.random() - 0.5) * 850;

      if (Math.abs(x) > 30 && Math.abs(z) > 30) {
        mountainGroup.position.set(x, -5, z);
        this.scene.add(mountainGroup);
        this.mountains.push({ x, z, radius: w - 5 });
      }
    }

    // 5. MAP GROUND PARTICULATES DECORATIONS (Rocks & Shards & Supply drops)
    // Low-poly stones
    for (let i = 0; i < 150; i++) {
      const stone = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.7 + Math.random() * 1.6),
        new THREE.MeshPhongMaterial({ color: 0x3d3a43, flatShading: true })
      );
      const x = (Math.random() - 0.5) * 850;
      const z = (Math.random() - 0.5) * 850;
      if (Math.abs(x) > 10 && Math.abs(z) > 10) {
        stone.position.set(x, 0.2, z);
        stone.rotation.set(Math.random() * 2, Math.random() * 2, 0);
        this.scene.add(stone);
      }
    }

    // Glowing energy hazard crystals protruding out of the obsidian ground
    for (let i = 0; i < 80; i++) {
      const crystal = new THREE.Mesh(
        new THREE.ConeGeometry(0.4 + Math.random() * 0.4, 3 + Math.random() * 2.2, 4),
        new THREE.MeshBasicMaterial({ color: Math.random() > 0.5 ? 0xff00bb : 0x00efff })
      );
      const x = (Math.random() - 0.5) * 850;
      const z = (Math.random() - 0.5) * 850;
      if (Math.abs(x) > 10 && Math.abs(z) > 10) {
        crystal.position.set(x, 0.4, z);
        crystal.rotation.set((Math.random() - 0.5) * 0.6, 0, (Math.random() - 0.5) * 0.6);
        this.scene.add(crystal);
      }
    }

    // Giant vertical glowing Battle Royale Supply Drop Crates
    for (let i = 0; i < 4; i++) {
      const dropGroup = new THREE.Group();
      
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(2.5, 2.5, 2.5),
        new THREE.MeshPhongMaterial({ color: 0x054b7c, flatShading: true })
      );
      box.position.y = 1.25;
      dropGroup.add(box);

      const stripe1 = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.35, 2.6),
        new THREE.MeshBasicMaterial({ color: 0xfbff00 })
      );
      stripe1.position.y = 1.25;
      dropGroup.add(stripe1);

      const balloon = new THREE.Mesh(
        new THREE.SphereGeometry(2, 8, 8),
        new THREE.MeshPhongMaterial({ color: 0xff4141, flatShading: true })
      );
      balloon.position.set(0, 7.5, 0);
      dropGroup.add(balloon);

      for (let r = 0; r < 4; r++) {
        const lineGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0, 7.5, 0),
          new THREE.Vector3(r%2 === 0 ? 1 : -1, 1.5, r < 2 ? 1 : -1)
        ]);
        dropGroup.add(new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xffffff })));
      }

      // Vertical Laser indicator beams pointing directly to the starry sky
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, 180, 8),
        new THREE.MeshBasicMaterial({ color: 0x00ffcc, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
      );
      beam.position.y = 90;
      dropGroup.add(beam);

      const dropCoords = [
        { x: -140, z: -80 },
        { x: 120, z: 150 },
        { x: -90, z: 180 },
        { x: 190, z: -100 }
      ];
      dropGroup.position.set(dropCoords[i].x, 0, dropCoords[i].z);
      this.scene.add(dropGroup);
    }
  }

  public createGunWidget(type: WeaponType) {
    // Empty existing gun components
    while (this.gunPivot.children.length > 0) {
      this.gunPivot.remove(this.gunPivot.children[0]);
    }

    const matColor = type === 'Gold' ? 0xffd700 : (type === 'Sniper' ? 0x22252a : 0x4f545c);
    const bodyMat = new THREE.MeshPhongMaterial({
      color: matColor,
      specular: 0x222222,
      shininess: type === 'Gold' ? 100 : 20
    });
    const blackMat = new THREE.MeshPhongMaterial({ color: 0x111111 });

    if (type === 'Sniper') {
      // Long sniper rifle body
      const mainBody = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 1.0), bodyMat);
      mainBody.position.set(0, 0, 0);
      this.gunPivot.add(mainBody);

      // Long structural barrel
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 8), blackMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.02, -0.85);
      this.gunPivot.add(barrel);

      // Big scope
      const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 8), blackMat);
      scope.rotation.x = Math.PI / 2;
      scope.position.set(0, 0.1, -0.1);
      this.gunPivot.add(scope);
    } else if (type === 'Gold') {
      // Elegant futuristic Gold Assault Rifle
      const mainGroup = new THREE.Group();
      
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.75), bodyMat);
      body.position.set(0, 0, 0);
      mainGroup.add(body);

      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 8), blackMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.02, -0.55);
      mainGroup.add(barrel);

      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.12), bodyMat);
      mag.position.set(0, -0.15, -0.15);
      mag.rotation.x = 0.25;
      mainGroup.add(mag);

      this.gunPivot.add(mainGroup);
    } else {
      // Standard dark grey Assault Rifle
      const mainGroup = new THREE.Group();
      
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.15, 0.7), bodyMat);
      body.position.set(0, 0, 0);
      mainGroup.add(body);

      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.45, 8), blackMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.02, -0.5);
      mainGroup.add(barrel);

      const magazine = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.1), blackMat);
      magazine.position.set(0, -0.14, -0.12);
      mainGroup.add(magazine);

      this.gunPivot.add(mainGroup);
    }

    // Frame offset positioning
    this.gunPivot.position.set(0.38, -0.32, -0.55);
    this.localPlayer.weapon = type;
  }

  // --- MATCH TYPE SPAWNS ---
  public spawnOfflineBots() {
    this.clearBots();
    
    // Spawn 35 random Bots around the massive map to keep it balanced and exciting
    for (let i = 0; i < 35; i++) {
      const id = `bot_${i}_${Date.now()}`;
      
      // Random spread [-600m to 600m] with comfortable spawn spacing
      const angle = Math.random() * Math.PI * 2;
      const radius = 120 + Math.random() * 480;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
 
      const bot: BotState & { 
        lastShootTime?: number;
        homeX?: number;
        homeZ?: number;
        patrolTargetX?: number;
        patrolTargetZ?: number;
        patrolTimer?: number;
      } = {
        id,
        x,
        y: 0,
        z,
        hp: 150, // More balanced bot health (150 HP instead of 200 HP)
        maxHp: 150,
        speed: 8.0 + Math.random() * 6.0, // Managed speed (8-14m/s)
        lastDamageTime: 0,
        lastShootTime: 0,
        homeX: x,
        homeZ: z,
        patrolTargetX: x,
        patrolTargetZ: z,
        patrolTimer: 0
      };
 
      const mesh = this.createBotMesh();
      mesh.position.set(x, 0, z);
      this.scene.add(mesh);
 
      this.bots.push(bot);
      this.botMeshes.set(id, mesh);
    }
 
    this.onBotCountUpdate(this.bots.length);
  }

  private createBotMesh(): THREE.Group {
    const group = new THREE.Group();
    group.name = "bot_root";

    const whiteMat = new THREE.MeshStandardMaterial({
      color: 0xfbfcff,
      roughness: 0.16,
      metalness: 0.14,
      flatShading: true
    });
    const silverMat = new THREE.MeshStandardMaterial({
      color: 0x90a2b0,
      roughness: 0.22,
      metalness: 0.85,
      flatShading: true
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x1f2124,
      roughness: 0.45,
      metalness: 0.75,
      flatShading: true
    });
    const cyanVisor = new THREE.MeshStandardMaterial({
      color: 0x00f7ff,
      emissive: 0x00d5ff,
      emissiveIntensity: 1.6,
      roughness: 0.1,
      metalness: 0.1
    });
    const orangeAccents = new THREE.MeshStandardMaterial({
      color: 0xff4f00,
      emissive: 0xff2f00,
      emissiveIntensity: 0.4,
      roughness: 0.2,
      metalness: 0.35,
      flatShading: true
    });

    // --- CORES & JOINT PIVOTS ---
    // 1. Torso Center Group (Pivot at base waist level)
    const torso = new THREE.Group();
    torso.name = "torso_core";
    torso.position.y = 1.83; // positioned so soles rest perfectly on planar floor (y=0)
    group.add(torso);

    // High fidelity segmented chest armor plate (RobotExpressive design style)
    const chestGroup = new THREE.Group();
    chestGroup.name = "chestGroup";
    torso.add(chestGroup);

    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.62, 0.48), whiteMat);
    chestPlate.castShadow = true;
    chestPlate.receiveShadow = true;
    chestGroup.add(chestPlate);

    // Glow ring display indicator center core (the trademark circular glowing screen from RobotExpressive!)
    const coreOut = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.06, 12), darkMat);
    coreOut.rotation.x = Math.PI / 2;
    coreOut.position.set(0, 0.05, 0.22);
    chestGroup.add(coreOut);

    const coreLight = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.07, 12), cyanVisor);
    coreLight.rotation.x = Math.PI / 2;
    coreLight.position.set(0, 0.05, 0.225);
    chestGroup.add(coreLight);

    // Side spinal hydraulics
    const spineLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 6), silverMat);
    spineLeft.position.set(-0.16, -0.4, 0.0);
    torso.add(spineLeft);

    const spineRight = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 6), silverMat);
    spineRight.position.set(0.16, -0.4, 0.0);
    torso.add(spineRight);

    // Central structural dark steel vertebrae spine
    const centerSpine = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.4, 6), darkMat);
    centerSpine.position.y = -0.4;
    torso.add(centerSpine);

    // Pelvis center casing with segmented hips
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.28, 0.42), whiteMat);
    pelvis.position.y = -0.56;
    pelvis.castShadow = true;
    torso.add(pelvis);

    // 2. Head & Helmet Rig on top of Chest
    const headGroup = new THREE.Group();
    headGroup.name = "headGroup";
    headGroup.position.y = 0.48;
    torso.add(headGroup);

    // Neck joint link
    const neckLink = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.16, 8), darkMat);
    neckLink.position.y = -0.06;
    headGroup.add(neckLink);

    const neckPiston = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), silverMat);
    neckPiston.position.y = 0.05;
    headGroup.add(neckPiston);

    // Rounded high-gloss helmet casing (Replicating RobotExpressive dome!)
    const helmetCasing = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 16), whiteMat);
    helmetCasing.position.y = 0.22;
    helmetCasing.scale.set(1.0, 1.1, 1.0);
    helmetCasing.castShadow = true;
    headGroup.add(helmetCasing);

    // Large pill-shaped horizontal black faceplate backing the visor
    const faceplateBacking = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.18, 0.26), darkMat);
    faceplateBacking.position.set(0, 0.22, -0.15);
    headGroup.add(faceplateBacking);

    // Glowing Neon Glass visor belt
    const glowingVisor = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.1, 0.28), cyanVisor);
    glowingVisor.position.set(0, 0.22, -0.16);
    headGroup.add(glowingVisor);

    // Cute pixelated expressive glowing electronic eye line indicator inside the faceplate
    const eyeDisplayLeft = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 0.02), whiteMat);
    eyeDisplayLeft.position.set(-0.1, 0.22, -0.31);
    headGroup.add(eyeDisplayLeft);

    const eyeDisplayRight = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 0.02), whiteMat);
    eyeDisplayRight.position.set(0.1, 0.22, -0.31);
    headGroup.add(eyeDisplayRight);

    // Circular rotating Side Ears discs (The classic ear rotation caps from the skinning blending demo!)
    const leftEarDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12), orangeAccents);
    leftEarDisc.rotation.z = Math.PI / 2;
    leftEarDisc.position.set(-0.31, 0.22, 0);
    headGroup.add(leftEarDisc);

    const rightEarDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12), orangeAccents);
    rightEarDisc.rotation.z = Math.PI / 2;
    rightEarDisc.position.set(0.31, 0.22, 0);
    headGroup.add(rightEarDisc);

    // Decorative top antennae representing communications telemetry
    const commsAntenna = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.32, 4), silverMat);
    commsAntenna.position.set(0.16, 0.44, 0.08);
    commsAntenna.rotation.z = -0.18;
    headGroup.add(commsAntenna);

    const commsFlashingTip = new THREE.Mesh(new THREE.SphereGeometry(0.05, 4, 4), cyanVisor);
    commsFlashingTip.position.set(0.21, 0.58, 0.08);
    headGroup.add(commsFlashingTip);

    // 3. Left Arm Pivot Group (Shoulder Pivot)
    const leftArmGroup = new THREE.Group();
    leftArmGroup.name = "leftArm";
    leftArmGroup.position.set(-0.52, 0.22, 0); // attached at shoulder side height
    torso.add(leftArmGroup);

    // Shiny metal spherical shoulder joint indicator
    const leftShoulderJoint = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), silverMat);
    leftArmGroup.add(leftShoulderJoint);

    // Segmented white high plate armor shoulder shield guard (curved aesthetic shell)
    const leftShoulderPad = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 0.30), orangeAccents);
    leftShoulderPad.position.set(-0.06, 0.08, 0);
    leftArmGroup.add(leftShoulderPad);

    // Dark grey inner structural carbon upper arm rod
    const leftUpperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.44, 6), darkMat);
    leftUpperArm.position.y = -0.24;
    leftArmGroup.add(leftUpperArm);

    // Shiny silver elbow articulation sphere joint
    const leftElbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), silverMat);
    leftElbowJoint.position.y = -0.46;
    leftArmGroup.add(leftElbowJoint);

    // Segmented white forearm casing
    const leftForearm = new THREE.Group();
    leftForearm.name = "leftForearm";
    leftForearm.position.y = -0.46; // forearm pivots at local elbow joint
    leftArmGroup.add(leftForearm);

    const leftForearmCasing = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.38, 6), whiteMat);
    leftForearmCasing.position.y = -0.20;
    leftForearm.add(leftForearmCasing);

    // Left hand glowing energy executioner photon dagger (sharp cyber sword weapon!)
    const leftDaggerGrip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.06), darkMat);
    leftDaggerGrip.position.y = -0.42;
    leftForearm.add(leftDaggerGrip);

    const leftDaggerBlade = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.44, 4), cyanVisor);
    leftDaggerBlade.rotation.x = -Math.PI / 2;
    leftDaggerBlade.position.set(0, -0.44, -0.18);
    leftForearm.add(leftDaggerBlade);

    // 4. Right Arm Pivot Group (Shoulder Pivot)
    const rightArmGroup = new THREE.Group();
    rightArmGroup.name = "rightArm";
    rightArmGroup.position.set(0.52, 0.22, 0); // attached at shoulder side height
    torso.add(rightArmGroup);

    // Shiny metal spherical shoulder joint indicator
    const rightShoulderJoint = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), silverMat);
    rightArmGroup.add(rightShoulderJoint);

    // Segmented white high plate armor shoulder shield guard
    const rightShoulderPad = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 0.30), orangeAccents);
    rightShoulderPad.position.set(0.06, 0.08, 0);
    rightArmGroup.add(rightShoulderPad);

    // Dark grey inner structural carbon upper arm rod
    const rightUpperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.44, 6), darkMat);
    rightUpperArm.position.y = -0.24;
    rightArmGroup.add(rightUpperArm);

    // Shiny silver elbow articulation sphere joint
    const rightElbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), silverMat);
    rightElbowJoint.position.y = -0.46;
    rightArmGroup.add(rightElbowJoint);

    // Segmented white forearm casing
    const rightForearm = new THREE.Group();
    rightForearm.name = "rightForearm";
    rightForearm.position.y = -0.46; // forearm pivots at local elbow joint
    rightArmGroup.add(rightForearm);

    const rightForearmCasing = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.38, 6), whiteMat);
    rightForearmCasing.position.y = -0.20;
    rightForearm.add(rightForearmCasing);

    // Right Hand integrated high-velocity tactical particle fusion turret core
    const rightRifleBody = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.48, 6), darkMat);
    rightRifleBody.rotation.x = -Math.PI / 2;
    rightRifleBody.position.set(0, -0.42, -0.16);
    rightForearm.add(rightRifleBody);

    const rightRifleMuzzleGlow = new THREE.Mesh(new THREE.SphereGeometry(0.06, 4, 4), cyanVisor);
    rightRifleMuzzleGlow.position.set(0, -0.42, -0.38);
    rightForearm.add(rightRifleMuzzleGlow);

    // 5. Left Leg Joint Group (Hip Pivot)
    const leftLegGroup = new THREE.Group();
    leftLegGroup.name = "leftLeg";
    leftLegGroup.position.set(-0.25, -0.66, 0); // attached to pelvic core bottom
    torso.add(leftLegGroup);

    // Highly polished hip articulation joint sphere
    const leftHipJointSphere = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), silverMat);
    leftLegGroup.add(leftHipJointSphere);

    // Segmented White thigh plate casing cover over silver hydraulic spine
    const leftThighCore = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.54, 6), silverMat);
    leftThighCore.position.y = -0.27;
    leftLegGroup.add(leftThighCore);

    const leftThighPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.44, 6), whiteMat);
    leftThighPlate.position.set(0, -0.25, 0.02);
    leftLegGroup.add(leftThighPlate);

    // Knee articulation sphere
    const leftKneeJointSphere = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 6), silverMat);
    leftKneeJointSphere.position.y = -0.54;
    leftLegGroup.add(leftKneeJointSphere);

    // Tibia shin bone casing group (pivots at local knee level)
    const leftShin = new THREE.Group();
    leftShin.name = "leftShin";
    leftShin.position.y = -0.54;
    leftLegGroup.add(leftShin);

    const leftShinCore = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.52, 6), darkMat);
    leftShinCore.position.y = -0.26;
    leftShin.add(leftShinCore);

    const leftShinPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.08, 0.44, 6), whiteMat);
    leftShinPlate.position.set(0, -0.23, -0.02); // off-balance muscle guard shape
    leftShin.add(leftShinPlate);

    // Segmented double layers ankle joint cylinder
    const leftAnkleJoint = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 6), darkMat);
    leftAnkleJoint.rotation.z = Math.PI / 2;
    leftAnkleJoint.position.y = -0.52;
    leftShin.add(leftAnkleJoint);

    // Solid robotic flat segmented boots plate sole
    const leftFootPlate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.32), whiteMat);
    leftFootPlate.position.set(0, -0.58, -0.05);
    leftShin.add(leftFootPlate);

    const leftSolePlate = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.03, 0.34), darkMat);
    leftSolePlate.position.set(0, -0.63, -0.05);
    leftShin.add(leftSolePlate);

    // 6. Right Leg Joint Group (Hip Pivot)
    const rightLegGroup = new THREE.Group();
    rightLegGroup.name = "rightLeg";
    rightLegGroup.position.set(0.25, -0.66, 0); // attached to pelvic core bottom
    torso.add(rightLegGroup);

    // Highly polished hip articulation joint sphere
    const rightHipJointSphere = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), silverMat);
    rightLegGroup.add(rightHipJointSphere);

    // Segmented White thigh plate casing cover over silver hydraulic spine
    const rightThighCore = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.54, 6), silverMat);
    rightThighCore.position.y = -0.27;
    rightLegGroup.add(rightThighCore);

    const rightThighPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.44, 6), whiteMat);
    rightThighPlate.position.set(0, -0.25, 0.02);
    rightLegGroup.add(rightThighPlate);

    // Knee articulation sphere
    const rightKneeJointSphere = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 6), silverMat);
    rightKneeJointSphere.position.y = -0.54;
    rightLegGroup.add(rightKneeJointSphere);

    // Tibia shin bone casing group (pivots at local knee level)
    const rightShin = new THREE.Group();
    rightShin.name = "rightShin";
    rightShin.position.y = -0.54;
    rightLegGroup.add(rightShin);

    const rightShinCore = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.52, 6), darkMat);
    rightShinCore.position.y = -0.26;
    rightShin.add(rightShinCore);

    const rightShinPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.08, 0.44, 6), whiteMat);
    rightShinPlate.position.set(0, -0.23, -0.02);
    rightShin.add(rightShinPlate);

    // Segmented double layers ankle joint cylinder
    const rightAnkleJoint = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 6), darkMat);
    rightAnkleJoint.rotation.z = Math.PI / 2;
    rightAnkleJoint.position.y = -0.52;
    rightShin.add(rightAnkleJoint);

    // Solid robotic flat segmented boots plate sole
    const rightFootPlate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.32), whiteMat);
    rightFootPlate.position.set(0, -0.58, -0.05);
    rightShin.add(rightFootPlate);

    const rightSolePlate = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.03, 0.34), darkMat);
    rightSolePlate.position.set(0, -0.63, -0.05);
    rightShin.add(rightSolePlate);

    // Calibrate overall group height alignment on floor so feet stand properly at y=0 (sole reaches floor)
    torso.position.y = 1.83; // Spine height offset so sole level sits exactly horizontal on floor!

    return group;
  }

  public clearBots() {
    this.botMeshes.forEach((mesh) => {
      this.scene.remove(mesh);
    });
    this.botMeshes.clear();
    this.bots = [];
    this.onBotCountUpdate(0);
  }

  // --- MULTIPLAYER OPPONENT SYNCS ---
  public updateOpponent(state: OpponentState) {
    if (this.isDestroyed) return;

    // Create the opponent's 3D mesh if they are new
    if (!this.opponentMesh) {
      this.opponentMesh = new THREE.Group();
      
      // Elite blue / cyan stylish suit details for online opponent
      const pBodyGeo = new THREE.CylinderGeometry(0.55, 0.55, 1.8, 8);
      const pBodyMat = new THREE.MeshPhongMaterial({ color: 0x0084ff, flatShading: true });
      const mainP = new THREE.Mesh(pBodyGeo, pBodyMat);
      mainP.position.y = 0.9;
      mainP.castShadow = true;
      this.opponentMesh.add(mainP);

      // Yellow/Gold helmet mask
      const helm = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.3, 0.6), new THREE.MeshPhongMaterial({ color: 0xffd700 }));
      helm.position.set(0, 1.4, -0.35);
      this.opponentMesh.add(helm);

      this.scene.add(this.opponentMesh);
    }

    if (state.isDead) {
      this.opponentMesh.visible = false;
    } else {
      this.opponentMesh.visible = true;
      // Interpolate or snap directly
      this.opponentMesh.position.set(state.x, state.y - 1.7, state.z);
      // Face towards their exact view angle on the horizontal plane
      this.opponentMesh.rotation.y = state.ry;
    }
  }

  public removeOpponent() {
    if (this.opponentMesh) {
      this.scene.remove(this.opponentMesh);
      this.opponentMesh = null;
    }
  }

  // Op opponent shooting effect
  public triggerOpponentShootVisual(data: { tx: number; ty: number; tz: number; id: string }) {
    if (!this.opponentMesh) return;
    
    // Shoot line starting from opponent position
    const origin = this.opponentMesh.position.clone().add(new THREE.Vector3(0, 1.3, 0));
    const target = new THREE.Vector3(data.tx, data.ty, data.tz);
    
    this.drawTracer(origin, target, 0x0084ff);
  }

  // Set spawn coordination
  public resetPlayerPosition(x: number, z: number) {
    this.localPlayer.x = x;
    this.localPlayer.y = 1.7;
    this.localPlayer.z = z;
    this.velocity.set(0, 0, 0);
    this.camera.position.set(x, 1.7, z);
    
    this.localPlayer.hp = 100;
    this.localPlayer.kills = 0;
    this.localPlayer.isDead = false;

    // Set 6 seconds of spawn protection shield
    this.spawnProtectionEndTime = Date.now() + 6000;

    this.onHealthUpdate(100);
    this.onKillsUpdate(0);
  }

  // --- CONTROLS SETUP ---
  private setupControlListeners() {
    // Keyboard Event Handlers
    const onKeydown = (e: KeyboardEvent) => {
      this.keys.set(e.code, true);
    };
    const onKeyup = (e: KeyboardEvent) => {
      this.keys.set(e.code, false);
    };

    window.addEventListener('keydown', onKeydown);
    window.addEventListener('keyup', onKeyup);

    // Desktop Mouse Lookout & pointer lock
    const onCanvasClick = () => {
      if (!this.localPlayer.isDead) {
        // Request pointer lock inside the standard safe way
        this.canvas.requestPointerLock?.();
      }
    };

    this.canvas.addEventListener('mousedown', onCanvasClick);

    const onMouseMove = (e: MouseEvent) => {
      if (document.pointerLockElement === this.canvas) {
        // Update local look values
        const sens = 0.0022;
        this.localPlayer.ry -= e.movementX * sens;
        this.localPlayer.rx -= e.movementY * sens;
        
        // Clamp vertical look to prevent full flips
        this.localPlayer.rx = Math.max(-Math.PI / 2.2, Math.min(Math.PI / 2.2, this.localPlayer.rx));
      }
    };

    document.addEventListener('mousemove', onMouseMove);

    // MOBILE SWIPE CAMERA (Right side of screen swipe)
    let touchStartX = 0;
    let touchStartY = 0;
    let isSwiping = false;

    const onTouchStart = (e: TouchEvent) => {
      const touch = Array.from(e.touches).find(t => t.clientX > window.innerWidth / 2);
      if (touch) {
        touchStartX = touch.clientX;
        touchStartY = touch.clientY;
        isSwiping = true;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!isSwiping) return;
      const touch = Array.from(e.touches).find(t => t.clientX > window.innerWidth / 2);
      if (touch) {
        e.preventDefault(); // prevents index scrolling bounce
        const dx = touch.clientX - touchStartX;
        const dy = touch.clientY - touchStartY;
        
        const touchSens = 0.0048;
        this.localPlayer.ry -= dx * touchSens;
        this.localPlayer.rx -= dy * touchSens;
        this.localPlayer.rx = Math.max(-Math.PI / 2.2, Math.min(Math.PI / 2.2, this.localPlayer.rx));

        touchStartX = touch.clientX;
        touchStartY = touch.clientY;
      }
    };

    const onTouchEnd = () => {
      isSwiping = false;
    };

    window.addEventListener('touchstart', onTouchStart, { passive: false });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd);

    // Auto cleanup references
    this.clearListeners = () => {
      window.removeEventListener('keydown', onKeydown);
      window.removeEventListener('keyup', onKeyup);
      this.canvas.removeEventListener('mousedown', onCanvasClick);
      document.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }

  private clearListeners: () => void = () => {};

  // --- SHOOTING PHYSICS & RAYCASTERS ---
  public shoot() {
    if (this.localPlayer.isDead) return;

    // Trigger gun audio sound effect
    soundEffects.playShootSound(true, this.localPlayer.weapon);

    // Trigger Gun Recoil Jump Effect
    this.gunPivot.position.z += 0.09;
    this.muzzleFlash.intensity = 2.5;

    setTimeout(() => {
      if (this.isDestroyed) return;
      this.gunPivot.position.z -= 0.09;
      this.muzzleFlash.intensity = 0;
    }, 60);

    // Raycast center crosshair target
    const raycaster = new THREE.Raycaster();
    const centerVector = new THREE.Vector2(0, 0); // precise screen center
    raycaster.setFromCamera(centerVector, this.camera);

    // Get weapon damage metrics
    let damage = 25;
    if (this.localPlayer.weapon === 'Gold') damage = 35;
    if (this.localPlayer.weapon === 'Sniper') damage = 75;

    let targetPoint = this.camera.position.clone().add(
      raycaster.ray.direction.clone().multiplyScalar(120)
    );

    // Check hit targets
    if (this.opponentMesh && this.opponentMesh.visible) {
      // Direct raycast hit test on the online player cylinder
      const hits = raycaster.intersectObject(this.opponentMesh, true);
      if (hits.length > 0) {
        targetPoint = hits[0].point;
        
        // Broadcast successful hit to server
        this.onHitOpponent?.(damage);
      }
    } else if (this.bots.length > 0) {
      // Raycast hitting bots list
      const meshes = Array.from(this.botMeshes.values());
      const hits = raycaster.intersectObjects(meshes, true);
      if (hits.length > 0) {
        targetPoint = hits[0].point;
        
        // Find which bot was targeted
        let matchedBotId: string | null = null;
        const targetObj = hits[0].object;
        
        // Traversal to match group
        let parent: THREE.Object3D | null = targetObj;
        while (parent && !this.botMeshes.has(parent.uuid)) {
          // Check custom name or registry
          for (const [id, m] of this.botMeshes.entries()) {
            if (m === parent) {
              matchedBotId = id;
              break;
            }
          }
          if (matchedBotId) break;
          parent = parent.parent;
        }

        if (matchedBotId) {
          const botIdx = this.bots.findIndex(b => b.id === matchedBotId);
          if (botIdx !== -1) {
            const bot = this.bots[botIdx];
            bot.hp -= damage;
            
            // Spawn damage popup values or small local blood particle effect
            this.drawParticleSpurt(targetPoint, 0xff3333);

            if (bot.hp <= 0) {
              // Bot killed! Play satisfying elimination headshot ding!
              soundEffects.playKillSound();

              const mesh = this.botMeshes.get(matchedBotId);
              if (mesh) this.scene.remove(mesh);
              this.botMeshes.delete(matchedBotId);
              this.bots.splice(botIdx, 1);
              
              // Increment player kills score
              this.localPlayer.kills++;
              this.onKillsUpdate(this.localPlayer.kills);
              this.onBotCountUpdate(this.bots.length);
            }
          }
        }
      }
    }

    // Direct tracer shoot vector calculations
    const startPoint = this.camera.position.clone();
    
    // Slight offset down to look like it exits the gun barrel
    startPoint.y -= 0.25;

    this.drawTracer(startPoint, targetPoint, 0xfff322);

    // Share shoot tracer event to server
    this.onShootEvent?.({
      tx: targetPoint.x,
      ty: targetPoint.y,
      tz: targetPoint.z
    });
  }

  private drawTracer(start: THREE.Vector3, end: THREE.Vector3, colorVal: number) {
    const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
    const mat = new THREE.LineBasicMaterial({
      color: colorVal,
      transparent: true,
      opacity: 0.8,
      linewidth: 2.0 // standard webgl constraints usually cap at 1.0 but nice wrapper feel
    });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);

    // Remove trace line after a quick 80ms delay
    setTimeout(() => {
      this.scene.remove(line);
      geo.dispose();
      mat.dispose();
    }, 80);
  }

  private drawParticleSpurt(pos: THREE.Vector3, color: number) {
    const count = 8;
    const geo = new THREE.SphereGeometry(0.06, 5, 5);
    const mat = new THREE.MeshBasicMaterial({ color });
    const group = new THREE.Group();

    for (let i = 0; i < count; i++) {
      const p = new THREE.Mesh(geo, mat);
      p.position.copy(pos);
      
      const v = new THREE.Vector3(
        (Math.random() - 0.5) * 1.5,
        (Math.random() - 0.5) * 1.5 + 1.2,
        (Math.random() - 0.5) * 1.5
      );
      p.userData = { vel: v };
      group.add(p);
    }
    this.scene.add(group);

    const clock = new THREE.Clock();
    let duration = 0;
    
    // Simple short particle update subloop
    const animPart = () => {
      if (this.isDestroyed) return;
      const dt = clock.getDelta() || 0.016;
      duration += dt;
      if (duration > 0.4) {
        this.scene.remove(group);
        geo.dispose();
        mat.dispose();
      } else {
        group.children.forEach(c => {
          const m = c as THREE.Mesh;
          const v = m.userData.vel as THREE.Vector3;
          m.position.addScaledVector(v, dt);
          v.y -= 3.0 * dt; // gravity drip
        });
        requestAnimationFrame(animPart);
      }
    };
    animPart();
  }

  // --- HEALTH REDUCTIONS ---
  public takeDamage(amount: number) {
    if (this.localPlayer.isDead) return;

    // Reject damage if player is currently under spawn protection immunity
    if (Date.now() < this.spawnProtectionEndTime) {
      return;
    }

    this.localPlayer.hp = Math.max(0, this.localPlayer.hp - amount);
    this.onHealthUpdate(this.localPlayer.hp);

    // Audio hit marker feedback
    if (this.localPlayer.hp > 0) {
      soundEffects.playDamageSound();
    }

    // Trigger visual screen shake or red splash
    if (this.localPlayer.hp <= 0) {
      this.localPlayer.isDead = true;
      document.exitPointerLock?.();
      
      // Play elimination shutdown sound effect
      soundEffects.playDeathSound();
    }
  }

  // --- ACTIONS ---
  public jump() {
    // Only jump if resting stably on the plain terrain
    if (this.camera.position.y <= 1.72 && !this.localPlayer.isDead) {
      this.velocity.y += 9.5;
      soundEffects.playJumpSound();
    }
  }

  // --- UPDATE FRAME ---
  private animate = () => {
    if (this.isDestroyed) return;

    this.animationFrameId = requestAnimationFrame(this.animate);

    const delta = Math.min(this.clock.getDelta(), 0.1); // prevent massive spikes on tab refocus

    // Update real-time 3D audio visualizer towers based on live music frequencies
    const freqs = soundEffects.getFrequencyData();
    if (this.visualizerTowers.length > 0) {
      this.visualizerTowers.forEach((tower, idx) => {
        const val = freqs[idx % freqs.length] || 8;
        // Transform frequency (0-255) to a majestic scaling value
        const targetScaleY = 2.0 + (val * 0.16);
        // Silky smooth interpolation bounce
        tower.scale.y += (targetScaleY - tower.scale.y) * 0.15;

        // Pulse emissive material brightness in exact sync with rhythm beats
        const mat = tower.material as THREE.MeshPhongMaterial;
        if (mat) {
          mat.emissiveIntensity = 0.3 + (val / 100.0) * 0.95;
        }
      });
    }

    // Real-time animation of planetary sun rings and soft pulse breathing
    if (this.sunGroup) {
      const elapsed = this.clock.getElapsedTime();
      
      // Counter-rotating the two gorgeous high-tech containment rings
      if (this.sunRing1) {
        this.sunRing1.rotation.z += 0.008;
      }
      if (this.sunRing2) {
        this.sunRing2.rotation.z -= 0.013;
      }
      
      // Light breathing scale pulsation that makes the star feel alive
      const pulse = 1.0 + Math.sin(elapsed * 1.6) * 0.03;
      this.sunGroup.scale.set(pulse, pulse, pulse);
    }

    // 1. Core local player controls movement calculations
    this.updateMovement(delta);

    // 2. Offline Mode AI Bot Updates
    this.updateBots(delta);

    // 3. Network Sync periodic intervals (approx 60 ticks per sec)
    this.syncNetworkPeriodic();

    // 4. Render
    this.renderer.render(this.scene, this.camera);
  };

  private updateMovement(delta: number) {
    // Friction coefficients
    this.velocity.x -= this.velocity.x * 9.8 * delta;
    this.velocity.z -= this.velocity.z * 9.8 * delta;
    this.velocity.y -= 9.8 * 2.8 * delta; // strong heavy Fortnite gravity

    // 1. WASD + arrow keys
    const moveLocal = new THREE.Vector3();
    const fKey = this.keys.get('KeyW') || this.keys.get('ArrowUp');
    const bKey = this.keys.get('KeyS') || this.keys.get('ArrowDown');
    const lKey = this.keys.get('KeyA') || this.keys.get('ArrowLeft');
    const rKey = this.keys.get('KeyD') || this.keys.get('ArrowRight');

    let moveXValue = 0;
    let moveZValue = 0;

    if (fKey) moveZValue -= 1.0;
    if (bKey) moveZValue += 1.0;
    if (lKey) moveXValue -= 1.0;
    if (rKey) moveXValue += 1.0;

    // 2. Intercept on-screen Joystick displacement inputs
    if (this.joystickValues.dx !== 0 || this.joystickValues.dy !== 0) {
      moveXValue = this.joystickValues.dx;
      // Option to invert joystick
      moveZValue = this.invertJoystick ? -this.joystickValues.dy : this.joystickValues.dy;
    }

    if (!this.localPlayer.isDead) {
      moveLocal.set(moveXValue, 0, moveZValue);
      // Adjust with camera facing direction
      moveLocal.applyQuaternion(this.camera.quaternion);
      moveLocal.y = 0; // maintain planar speed constraints
      moveLocal.normalize();

      const speedFactor = 280.0;
      this.velocity.x += moveLocal.x * speedFactor * delta;
      this.velocity.z += moveLocal.z * speedFactor * delta;
    }

    // Apply velocities
    this.camera.position.x += this.velocity.x * delta;
    this.camera.position.z += this.velocity.z * delta;
    this.camera.position.y += this.velocity.y * delta;

    // Rigid Obstacle collision limits against mountains
    this.mountains.forEach(mt => {
      const dx = this.camera.position.x - mt.x;
      const dz = this.camera.position.z - mt.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      
      if (dist < mt.radius) {
        const angle = Math.atan2(dz, dx);
        this.camera.position.x = mt.x + Math.cos(angle) * mt.radius;
        this.camera.position.z = mt.z + Math.sin(angle) * mt.radius;
      }
    });

    // Rigid boundaries bounds checking
    const mapBorderMax = 1100;
    const curX = this.camera.position.x;
    const curZ = this.camera.position.z;
    const mapCenterDist = Math.sqrt(curX * curX + curZ * curZ);
    if (mapCenterDist > mapBorderMax) {
      const ang = Math.atan2(curZ, curX);
      this.camera.position.x = Math.cos(ang) * mapBorderMax;
      this.camera.position.z = Math.sin(ang) * mapBorderMax;
    }

    // Ground plane bounds checking
    if (this.camera.position.y < 1.7) {
      this.velocity.y = 0;
      this.camera.position.y = 1.7;
    }

    // Update gun weapon sway/bobbing motions to look organic
    if (!this.localPlayer.isDead) {
      const speedMagnitude = Math.sqrt(this.velocity.x * this.velocity.x + this.velocity.z * this.velocity.z);
      const bobbingSpeed = 0.0075;
      const sway = Math.sin(Date.now() * bobbingSpeed) * 0.007 * Math.min(speedMagnitude, 5.0);
      const verticalBob = Math.cos(Date.now() * bobbingSpeed * 2.0) * 0.005 * Math.min(speedMagnitude, 5.0);

      this.gunPivot.position.y = -0.32 + verticalBob;
      this.gunPivot.position.x = 0.38 + sway;
    }

    // Apply look yaw and pitch
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.localPlayer.ry;
    this.camera.rotation.x = this.localPlayer.rx;

    // Store absolute coordinate variables for syncing
    this.localPlayer.x = this.camera.position.x;
    this.localPlayer.y = this.camera.position.y;
    this.localPlayer.z = this.camera.position.z;
  }

  private updateBots(delta: number) {
    if (this.bots.length === 0 || this.localPlayer.isDead) return;

    const playerPos = new THREE.Vector3(this.localPlayer.x, 0, this.localPlayer.z);

    this.bots.forEach(bot => {
      const mesh = this.botMeshes.get(bot.id);
      if (!mesh) return;

      const botPos = mesh.position.clone();
      botPos.y = 0; // check planar distances only

      const toPlayer = playerPos.clone().sub(botPos);
      const distance = toPlayer.length();

      // Perpendicular vector for smart evasion zig-zag side-strafing
      const perp = new THREE.Vector3(-toPlayer.z, 0, toPlayer.x).normalize();
      
      const steerDir = toPlayer.clone().normalize();
      
      // Constant super-rapid erratic zig-zag evasion sway! (Makes them ultra hard to shoot!)
      const swayFrequency = 0.016; // Even faster zig-zag weaves
      const swayAmplitude = 1.65;  // Severe layout shift
      const sway = Math.sin(Date.now() * swayFrequency + (bot.speed * 100)) * swayAmplitude;
      steerDir.addScaledVector(perp, sway).normalize();

      // Rotate model smoothly to face player
      mesh.lookAt(playerPos.x, mesh.position.y, playerPos.z);

      // --- SKELETAL SKINNING / BLENDING ANIMATION SIMULATION (referencing webgl_animation_skinning_blending) ---
      // Dynamically rotate arm and leg limb meshes over time using a high-frequency sine wave based on speed
      const runCycleTime = Date.now() * 0.016 + (bot.speed * 10);
      
      const lLeg = mesh.getObjectByName("leftLeg");
      const rLeg = mesh.getObjectByName("rightLeg");
      const lArm = mesh.getObjectByName("leftArm");
      const rArm = mesh.getObjectByName("rightArm");
      const headGroup = mesh.getObjectByName("headGroup");
      const torsoCore = mesh.getObjectByName("torso_core");

      // Dynamic Torso running bounce & leaning stride
      if (torsoCore) {
        torsoCore.position.y = 1.83 + Math.sin(runCycleTime * 2.0) * 0.05;
        torsoCore.rotation.y = Math.sin(runCycleTime) * 0.08;
        torsoCore.rotation.x = 0.12; // sleek forward military run lean
      }

      if (lLeg && rLeg) {
        // Swing Thighs in opposite phases
        lLeg.rotation.x = Math.sin(runCycleTime) * 0.82;
        rLeg.rotation.x = -Math.sin(runCycleTime) * 0.82;

        // Bending knee joints backwards
        const lShin = lLeg.getObjectByName("leftShin");
        const rShin = rLeg.getObjectByName("rightShin");
        if (lShin) {
          lShin.rotation.x = (Math.sin(runCycleTime + Math.PI / 2) * 0.45) + 0.45;
        }
        if (rShin) {
          rShin.rotation.x = (Math.sin(runCycleTime - Math.PI / 2) * 0.45) + 0.45;
        }
      }
      if (lArm && rArm) {
        // Swing shoulder joints in opposite phases to thighs (natural jogging posture)
        lArm.rotation.x = -Math.sin(runCycleTime) * 0.65;
        rArm.rotation.x = Math.sin(runCycleTime) * 0.65;

        // Bend elbow joints dynamically to keep tactical weapons ready
        const lForearm = lArm.getObjectByName("leftForearm");
        const rForearm = rArm.getObjectByName("rightForearm");
        if (lForearm) {
          lForearm.rotation.x = -0.6 + Math.sin(runCycleTime) * 0.3;
        }
        if (rForearm) {
          rForearm.rotation.x = -0.6 - Math.sin(runCycleTime) * 0.3;
        }
      }
      if (headGroup) {
        // Slightly look side to side tracking player target
        headGroup.rotation.y = Math.cos(Date.now() * 0.004) * 0.18;
        headGroup.rotation.x = -0.10; // keep face upright while torso leans forward
      }

      // Localized detection system: Bots only sprint and target player within 65m and when player is not spawning
      const detectionRange = 65.0;
      const isPlayerSpawning = Date.now() < this.spawnProtectionEndTime;

      if (distance > 2.2) {
        if (distance > detectionRange || isPlayerSpawning) {
          // Patrol Scout walk posture: move randomly around home location helper variables
          const b = bot as any;
          if (b.homeX === undefined) b.homeX = bot.x;
          if (b.homeZ === undefined) b.homeZ = bot.z;
          if (b.patrolTargetX === undefined) b.patrolTargetX = bot.x;
          if (b.patrolTargetZ === undefined) b.patrolTargetZ = bot.z;
          if (b.patrolTimer === undefined) b.patrolTimer = 0;

          if (b.patrolTimer <= 0) {
            // Select a localized destination within 50m of its home base
            const patrolAngle = Math.random() * Math.PI * 2;
            const patrolRadius = 15 + Math.random() * 35;
            b.patrolTargetX = b.homeX + Math.cos(patrolAngle) * patrolRadius;
            b.patrolTargetZ = b.homeZ + Math.sin(patrolAngle) * patrolRadius;
            b.patrolTimer = 5.0 + Math.random() * 5.0; // Stay in this patrol objective for 5-10s
          } else {
            b.patrolTimer -= delta;
          }

          // Steer gently towards patrol target
          const targetPos = new THREE.Vector3(b.patrolTargetX, 0, b.patrolTargetZ);
          const currentPos = mesh.position.clone();
          currentPos.y = 0;
          const toTarget = targetPos.sub(currentPos);
          if (toTarget.length() > 0.8) {
            const patrolDir = toTarget.normalize();
            const patrolSpeed = 2.2;
            mesh.position.addScaledVector(patrolDir, patrolSpeed * delta);
            mesh.lookAt(b.patrolTargetX, mesh.position.y, b.patrolTargetZ);
          }
        } else {
          // Full tactical sprint lock-on
          mesh.position.addScaledVector(steerDir, bot.speed * delta);
          mesh.lookAt(playerPos.x, mesh.position.y, playerPos.z);

          // Ranged attack if player is inside the detection range and not invincible
          if (distance < 55.0) {
            const now = Date.now();
            const typingBot = bot as BotState & { lastShootTime?: number };
            if (!typingBot.lastShootTime) {
              typingBot.lastShootTime = 0;
            }

            // Bots fire every 900ms to 2400ms (balanced to allow reactive shooter play)
            if (now - typingBot.lastShootTime > 900 + Math.random() * 1500) {
              typingBot.lastShootTime = now;

              // Play bot shoot laser beam audio
              soundEffects.playShootSound(false);

              // Render glowing red bot laser trace
              const muzzleOut = mesh.position.clone().add(new THREE.Vector3(0, 1.45, 0));
              
              // Add slight deflection spread based on distance
              const spreadRadius = distance * 0.03 + 0.4;
              const trgPoint = new THREE.Vector3(
                this.localPlayer.x + (Math.random() - 0.5) * spreadRadius,
                this.localPlayer.y - 0.4 + (Math.random() - 0.5) * 0.5,
                this.localPlayer.z + (Math.random() - 0.5) * spreadRadius
              );
              this.drawTracer(muzzleOut, trgPoint, 0xff0044);

              // Adjusted hit probability (reasonable, balanced, and fun!)
              const rollChance = Math.random();
              if (distance > 45.0) {
                // Long-medium range sniper chip damage
                if (rollChance < 0.22) {
                  this.takeDamage(6); // long range chip
                }
              } else {
                // Close pressure: medium accuracy, balanced damage
                if (rollChance < 0.35) {
                  this.takeDamage(10); // close hit
                }
              }
            }
          }
        }
      } else {
        // CLOSE-QUARTERS MELEE ATTACK
        if (!isPlayerSpawning) {
          const now = Date.now();
          if (now - bot.lastDamageTime > 900) {
            bot.lastDamageTime = now;
            this.takeDamage(15); // Melee slash (15 damage instead of 25)

            // Spark particle splatters on impact
            const hitLoc = new THREE.Vector3(this.localPlayer.x, this.localPlayer.y - 0.35, this.localPlayer.z);
            this.drawParticleSpurt(hitLoc, 0xff1111);
          }
        }
      }
    });
  }

  private syncTimer = 0;
  private syncNetworkPeriodic() {
    this.syncTimer += 0.016; // approximate delta addition
    if (this.syncTimer >= 0.05) { // 20 times per second
      this.syncTimer = 0;

      if (this.onNetworkUpdate && !this.localPlayer.isDead) {
        this.onNetworkUpdate({
          x: this.localPlayer.x,
          y: this.localPlayer.y,
          z: this.localPlayer.z,
          rx: this.localPlayer.rx,
          ry: this.localPlayer.ry,
          hp: this.localPlayer.hp,
          weapon: this.localPlayer.weapon
        });
      }
    }
  }

  // --- GENERAL RESIZE HANDLE ---
  public handleResize() {
    if (this.isDestroyed) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  // --- CLEANUP DESTRUCTION ---
  public destroy() {
    this.isDestroyed = true;
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
    }

    this.clearListeners();
    this.clearBots();
    this.removeOpponent();

    // Dispose Three widgets
    this.scene.clear();
    this.renderer.dispose();
  }
}
