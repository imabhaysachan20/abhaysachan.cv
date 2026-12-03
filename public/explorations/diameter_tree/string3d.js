(() => {
  'use strict';

  const FIXED_DT = 1 / 120;
  const SUB_SEGS = 3; // 3 physical segments (2 interior particles) per edge
  const CURVE_STEPS = 12; // 13 rings along each curved tube
  const RADIAL_SEGS = 8;
  const MAX_PULSE_ORBS = 18;

  function easeSmoothLift(t) {
    const a = 0.16;
    const v = 1 / (1 - a);
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    if (t < a) return (v / (2 * a)) * t * t;
    if (t <= 1 - a) return v * (t - a * 0.5);
    const r = 1 - t;
    return 1 - (v / (2 * a)) * r * r;
  }

  function dampFactor(rate, dt) {
    return 1 - Math.exp(-rate * dt);
  }

  function setTextureSRGB(tex) {
    if (!tex) return tex;
    if (typeof THREE !== 'undefined') {
      if ('colorSpace' in tex && THREE.SRGBColorSpace) {
        tex.colorSpace = THREE.SRGBColorSpace;
      } else if ('encoding' in tex && THREE.sRGBEncoding) {
        tex.encoding = THREE.sRGBEncoding;
      }
    }
    return tex;
  }

  class String3DSimulation {
    constructor(canvas, canvasWrap, callbacks) {
      this.canvas = canvas;
      this.canvasWrap = canvasWrap;
      this.callbacks = callbacks || {};

      this.n = 0;
      this.edges = [];
      this.adj = [];
      this.knots = [];
      this.edgeChains = [];

      // World scale (+Y is up, tabletop at y = 0)
      this.tableY = 0;
      this.segLen = 2.0;
      this.liftHeight = 14.0;
      this.knotRadius = 0.36;
      this.cordRadiusBase = 0.052;
      this.cordRadiusSpine = 0.088;
      this.spread = 1.0;

      // 3D visualization mode: 'lift' | 'onion'
      this.vizMode = 'lift';

      // Lift state: 'heap' | 'lift1' | 'lift2'
      this.liftStage = 'heap';
      this.pinchedId = null;
      this.lowestId = null;
      this.highlightSpine = true;
      this.spineGlobalBlend = 1;

      // Onion peeling state
      this.onionPeeled = [];
      this.onionFrontier = new Set();
      this.onionPeelLayer = [];
      this.onionCenterNodes = new Set();
      this.onionActiveEdges = new Set();
      this.onionCurrentLayer = 0;
      this.onionMaxLayer = 1;
      this.onionAzimuth = [];
      this.onionCoreY = 5.6;
      this.hasExplicitPath = false;

      // Continuous pinch hoist animation
      this.pinchStartPos = { x: 0, y: 0, z: 0 };
      this.pinchTargetPos = { x: 0, y: 14, z: 0 };
      this.pinchAnchor = { x: 0, y: 0, z: 0 };
      this.pinchAnimTime = 0;
      this.pinchAnimDuration = 0.95;
      this.pinchBlend = 0;

      // BFS layout & layer-by-layer chaining wave state
      this.depthFromPinch = [];
      this.targetAngles = [];
      this.bfsParent = [];
      this.bfsOrder = [];
      this.bfsActivated = [];
      this.bfsPulse = [];
      this.maxDepthFromPinch = 0;
      this.bfsPostFade = 0;

      // Diameter info from solver
      this.diameter = 0;
      this.diamEdges = new Set();
      this.diamNodes = new Set();
      this.centerNodes = new Set();
      this.endpoints = new Set();
      this.diamPaths = [];

      // Smooth spherical camera (target + damped current)
      this.camTarget = {
        yaw: 0.55,
        pitch: 0.42,
        distance: 24,
        tx: 0,
        ty: 0.8,
        tz: 0
      };
      this.camCurrent = { ...this.camTarget };
      this.panOffset = { x: 0, y: 0, z: 0 };
      this.zoomMultiplier = 1.0;

      // Interaction state
      this.orbiting = false;
      this.panning = false;
      this.draggingKnot = null;
      this.dragTarget = { x: 0, y: 0, z: 0 };
      this.hoveredKnotId = null;
      this.lastPointer = { x: 0, y: 0 };
      this.downPos = { x: 0, y: 0 };
      this.moved = false;

      // Clock & physics accumulator
      this.lastTime = 0;
      this.accumulator = 0;
      this.elapsedTime = 0;

      // Three.js scene resources
      this.ready = false;
      this.renderer = null;
      this.scene = null;
      this.camera = null;
      this.raycaster = null;
      this.dragPlane = null;
      this.shared = null;
      this.knotObjects = [];
      this.edgeObjects = [];
      this.pulseObjects = [];
      this.labelCache = new Map();
      this.treeGroup = null;
      this.pinchAssembly = null;
      this.plumbLine = null;
      this.plumbReticle = null;
      this.dustPoints = null;
      this.keyLight = null;

      // Scratch arrays for zero-GC tube updates
      this._splinePts = new Float32Array((CURVE_STEPS + 1) * 3);
      this._splineTan = new Float32Array((CURVE_STEPS + 1) * 3);

      this.initThree();
    }

    initThree() {
      if (typeof THREE === 'undefined' || !this.canvas) {
        return;
      }

      try {
        const renderer = new THREE.WebGLRenderer({
          canvas: this.canvas,
          antialias: true,
          alpha: false,
          powerPreference: 'high-performance'
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.12;
        if ('outputColorSpace' in renderer && THREE.SRGBColorSpace) {
          renderer.outputColorSpace = THREE.SRGBColorSpace;
        } else if ('outputEncoding' in renderer && THREE.sRGBEncoding) {
          renderer.outputEncoding = THREE.sRGBEncoding;
        }

        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x111113);
        scene.fog = new THREE.FogExp2(0x111113, 0.0095);

        const w = this.canvasWrap.clientWidth || 800;
        const h = this.canvasWrap.clientHeight || 600;
        const camera = new THREE.PerspectiveCamera(42, w / Math.max(1, h), 0.1, 240);

        this.renderer = renderer;
        this.scene = scene;
        this.camera = camera;
        this.raycaster = new THREE.Raycaster();
        this.dragPlane = new THREE.Plane();

        this.buildSharedAssets();
        this.buildStage();
        this.buildPinchAssembly();
        this.buildPulsePool();

        this.treeGroup = new THREE.Group();
        scene.add(this.treeGroup);

        this.ready = true;
        this.resize();
      } catch (err) {
        console.warn('Three.js initialization failed:', err);
        this.ready = false;
      }
    }

    buildSharedAssets() {
      const braidedTex = this.createBraidedCordTexture();
      const glowTex = this.createGlowTexture();
      const gridTex = this.createTableGridTexture();
      const lowestTex = this.createLowestBadgeTexture();

      this.shared = {
        sphereGeo: new THREE.SphereGeometry(1, 28, 20),
        collarGeo: new THREE.TorusGeometry(1.02, 0.105, 10, 28),
        ringGeo: new THREE.TorusGeometry(1.42, 0.065, 10, 36),
        hoverGeo: new THREE.TorusGeometry(1.32, 0.045, 8, 32),
        pulseGeo: new THREE.SphereGeometry(0.11, 12, 10),
        tubeIndex: this.buildTubeIndexBuffer(),
        braidedTex,
        glowTex,
        gridTex,
        lowestTex,
        colIdle: new THREE.Color(0x2d2e34),
        colIdleEmissive: new THREE.Color(0x050507),
        colPinched: new THREE.Color(0xe5a93c),
        colPinchedEmissive: new THREE.Color(0x5c3e08),
        colSpine: new THREE.Color(0x34c78a),
        colSpineEmissive: new THREE.Color(0x0a4a30),
        colLowest: new THREE.Color(0x302a20),
        colLowestEmissive: new THREE.Color(0x241704),
        colEdgeIdle: new THREE.Color(0x6c707c),
        colEdgeIdleEmissive: new THREE.Color(0x090a0d),
        colEdgeSpine: new THREE.Color(0x34c78a),
        colEdgeSpineEmissive: new THREE.Color(0x0f5c3d),
        colBfsNode: new THREE.Color(0x5b8def),
        colBfsNodeEmissive: new THREE.Color(0x1b376e),
        colBfsFrontier: new THREE.Color(0xe5a93c),
        colBfsFrontierEmissive: new THREE.Color(0x5a3e0a),
        colBfsEdge: new THREE.Color(0x6ea0ff),
        colBfsEdgeEmissive: new THREE.Color(0x1f458c),
        colOnionCore: new THREE.Color(0x3a3d48),
        colOnionCoreEmissive: new THREE.Color(0x0b0d12),
        colOnionPeeled: new THREE.Color(0x1e222d),
        colOnionPeeledEmissive: new THREE.Color(0x040508),
        colOnionEdgeCore: new THREE.Color(0x98a0b2),
        colOnionEdgeCoreEmissive: new THREE.Color(0x141824),
        colOnionEdgeCut: new THREE.Color(0xe5a93c),
        colOnionEdgeCutEmissive: new THREE.Color(0x5a3e0a),
        colOnionEdgePeeled: new THREE.Color(0x2d3240),
        colOnionEdgePeeledEmissive: new THREE.Color(0x030406)
      };
    }

    buildTubeIndexBuffer() {
      const indices = [];
      const stride = RADIAL_SEGS + 1;
      for (let s = 0; s < CURVE_STEPS; s++) {
        for (let j = 0; j < RADIAL_SEGS; j++) {
          const a = s * stride + j;
          const b = (s + 1) * stride + j;
          const c = (s + 1) * stride + (j + 1);
          const d = s * stride + (j + 1);
          indices.push(a, b, d);
          indices.push(b, c, d);
        }
      }
      return new THREE.BufferAttribute(new Uint16Array(indices), 1);
    }

    createBraidedCordTexture() {
      const size = 64;
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const g = c.getContext('2d');

      g.fillStyle = '#cfcfd4';
      g.fillRect(0, 0, size, size);

      // Subtle diagonal woven fibers
      g.lineWidth = 4;
      for (let i = -size; i < size * 2; i += 16) {
        g.strokeStyle = 'rgba(255, 255, 255, 0.28)';
        g.beginPath();
        g.moveTo(i, 0);
        g.lineTo(i + size, size);
        g.stroke();

        g.strokeStyle = 'rgba(0, 0, 0, 0.22)';
        g.beginPath();
        g.moveTo(i + 8, 0);
        g.lineTo(i + 8 - size, size);
        g.stroke();
      }

      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(4, 1);
      return setTextureSRGB(tex);
    }

    createGlowTexture() {
      const size = 128;
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const g = c.getContext('2d');

      const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(0.25, 'rgba(255, 255, 255, 0.65)');
      grad.addColorStop(0.6, 'rgba(255, 255, 255, 0.16)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, size, size);

      const tex = new THREE.CanvasTexture(c);
      return setTextureSRGB(tex);
    }

    createTableGridTexture() {
      const size = 1024;
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const g = c.getContext('2d');
      const half = size / 2;

      g.clearRect(0, 0, size, size);

      // Subtle Cartesian measurement grid
      const step = size / 20;
      g.lineWidth = 1;
      g.strokeStyle = 'rgba(237, 237, 237, 0.085)';
      for (let p = 0; p <= size; p += step) {
        g.beginPath();
        g.moveTo(p, 0);
        g.lineTo(p, size);
        g.stroke();

        g.beginPath();
        g.moveTo(0, p);
        g.lineTo(size, p);
        g.stroke();
      }

      // Concentric distance rings
      for (let r = step * 2; r < half; r += step * 2) {
        g.beginPath();
        g.arc(half, half, r, 0, Math.PI * 2);
        g.strokeStyle = r === step * 4 ? 'rgba(52, 199, 138, 0.14)' : 'rgba(237, 237, 237, 0.09)';
        g.lineWidth = 1.25;
        g.stroke();
      }

      // Center axis ticks
      g.strokeStyle = 'rgba(237, 237, 237, 0.16)';
      g.beginPath();
      g.moveTo(half - 16, half);
      g.lineTo(half + 16, half);
      g.moveTo(half, half - 16);
      g.lineTo(half, half + 16);
      g.stroke();

      // Radial fade mask at outer rim
      g.globalCompositeOperation = 'destination-in';
      const mask = g.createRadialGradient(half, half, half * 0.25, half, half, half);
      mask.addColorStop(0, 'rgba(255,255,255,1)');
      mask.addColorStop(0.75, 'rgba(255,255,255,0.55)');
      mask.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = mask;
      g.fillRect(0, 0, size, size);
      g.globalCompositeOperation = 'source-over';

      const tex = new THREE.CanvasTexture(c);
      tex.anisotropy = 4;
      return setTextureSRGB(tex);
    }

    createLowestBadgeTexture() {
      const w = 192;
      const h = 64;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext('2d');

      g.clearRect(0, 0, w, h);
      const pad = 6;
      const r = 14;
      g.beginPath();
      g.moveTo(pad + r, pad);
      g.arcTo(w - pad, pad, w - pad, h - pad, r);
      g.arcTo(w - pad, h - pad, pad, h - pad, r);
      g.arcTo(pad, h - pad, pad, pad, r);
      g.arcTo(pad, pad, w - pad, pad, r);
      g.closePath();

      g.fillStyle = 'rgba(15, 15, 16, 0.92)';
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(229, 169, 60, 0.85)';
      g.stroke();

      g.fillStyle = '#e5a93c';
      g.font = '600 26px "JetBrains Mono", monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('lowest', w / 2, h / 2 + 1);

      const tex = new THREE.CanvasTexture(c);
      return setTextureSRGB(tex);
    }

    getLabelTextures(id) {
      if (this.labelCache.has(id)) {
        return this.labelCache.get(id);
      }

      const makeTex = (fg, outline) => {
        const size = 128;
        const c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        const g = c.getContext('2d');
        g.clearRect(0, 0, size, size);

        const text = String(id);
        const fontSize = text.length >= 2 ? 54 : 60;
        g.font = `600 ${fontSize}px "JetBrains Mono", monospace`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineJoin = 'round';
        g.lineWidth = 9;
        g.strokeStyle = outline;
        g.strokeText(text, size / 2, size / 2 + 2);
        g.fillStyle = fg;
        g.fillText(text, size / 2, size / 2 + 2);

        const tex = new THREE.CanvasTexture(c);
        return setTextureSRGB(tex);
      };

      const entry = {
        light: makeTex('#ededed', 'rgba(15, 15, 16, 0.72)'),
        dark: makeTex('#0f0f10', 'rgba(255, 255, 255, 0.25)')
      };
      this.labelCache.set(id, entry);
      return entry;
    }

    buildStage() {
      const scene = this.scene;

      // Studio lighting
      const hemi = new THREE.HemisphereLight(0xdce8ff, 0x16161a, 0.65);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xfff8ee, 1.45);
      keyLight.position.set(14, 32, 16);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 85;
      keyLight.shadow.camera.left = -24;
      keyLight.shadow.camera.right = 24;
      keyLight.shadow.camera.top = 28;
      keyLight.shadow.camera.bottom = -20;
      keyLight.shadow.bias = -0.00045;
      keyLight.shadow.normalBias = 0.02;
      scene.add(keyLight);
      scene.add(keyLight.target);
      this.keyLight = keyLight;

      const rimLight = new THREE.DirectionalLight(0x6b9eff, 0.56);
      rimLight.position.set(-18, 16, -16);
      scene.add(rimLight);

      const bounceLight = new THREE.DirectionalLight(0x34c78a, 0.22);
      bounceLight.position.set(0, 4, -18);
      scene.add(bounceLight);

      // Tabletop disc
      const tableGeo = new THREE.CircleGeometry(48, 96);
      tableGeo.rotateX(-Math.PI / 2);
      const tableMat = new THREE.MeshStandardMaterial({
        color: 0x151518,
        roughness: 0.82,
        metalness: 0.14
      });
      const table = new THREE.Mesh(tableGeo, tableMat);
      table.receiveShadow = true;
      scene.add(table);

      // Measurement grid overlay
      const gridGeo = new THREE.CircleGeometry(38, 96);
      gridGeo.rotateX(-Math.PI / 2);
      const gridMat = new THREE.MeshBasicMaterial({
        map: this.shared.gridTex,
        transparent: true,
        depthWrite: false
      });
      const gridMesh = new THREE.Mesh(gridGeo, gridMat);
      gridMesh.position.y = 0.012;
      scene.add(gridMesh);

      // Floor plumb reticle beneath pinched axis
      const reticleGeo = new THREE.RingGeometry(0.42, 0.52, 48);
      reticleGeo.rotateX(-Math.PI / 2);
      const reticleMat = new THREE.MeshBasicMaterial({
        color: 0xe5a93c,
        transparent: true,
        opacity: 0,
        depthWrite: false
      });
      this.plumbReticle = new THREE.Mesh(reticleGeo, reticleMat);
      this.plumbReticle.position.y = 0.018;
      scene.add(this.plumbReticle);

      // Faint plumb reference line from pinched knot to table
      const plumbGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0.02, 0),
        new THREE.Vector3(0, 10, 0)
      ]);
      const plumbMat = new THREE.LineDashedMaterial({
        color: 0xe5a93c,
        dashSize: 0.35,
        gapSize: 0.3,
        transparent: true,
        opacity: 0
      });
      this.plumbLine = new THREE.Line(plumbGeo, plumbMat);
      this.plumbLine.computeLineDistances();
      scene.add(this.plumbLine);

      // Subtle floating studio dust motes for depth parallax
      const dustCount = 90;
      const dustPos = new Float32Array(dustCount * 3);
      for (let i = 0; i < dustCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = 3 + Math.random() * 24;
        dustPos[i * 3] = Math.cos(a) * r;
        dustPos[i * 3 + 1] = 0.5 + Math.random() * 22;
        dustPos[i * 3 + 2] = Math.sin(a) * r;
      }
      const dustGeo = new THREE.BufferGeometry();
      dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
      const dustMat = new THREE.PointsMaterial({
        color: 0xbfc6d4,
        map: this.shared.glowTex,
        size: 0.24,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      this.dustPoints = new THREE.Points(dustGeo, dustMat);
      scene.add(this.dustPoints);
    }

    buildPinchAssembly() {
      const group = new THREE.Group();

      const brassMat = new THREE.MeshStandardMaterial({
        color: 0xe5a93c,
        emissive: 0x452d05,
        roughness: 0.28,
        metalness: 0.78
      });

      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.22, 0.34, 20),
        brassMat
      );
      cap.position.y = 0.44;
      group.add(cap);

      const gripRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.24, 0.045, 10, 24),
        brassMat
      );
      gripRing.rotation.x = Math.PI / 2;
      gripRing.position.y = 0.52;
      group.add(gripRing);

      // Vertical suspension cable reaching upward out of view
      const wireGeo = new THREE.CylinderGeometry(0.025, 0.025, 28, 8);
      wireGeo.translate(0, 14.5, 0);
      const wireMat = new THREE.MeshStandardMaterial({
        color: 0xf2c66d,
        emissive: 0x4a340a,
        roughness: 0.3,
        metalness: 0.7
      });
      const wire = new THREE.Mesh(wireGeo, wireMat);
      group.add(wire);

      // Subtle warm glow around pinched apex
      const pinchLight = new THREE.PointLight(0xe5a93c, 0.85, 8.5, 2);
      pinchLight.position.y = 0.65;
      group.add(pinchLight);

      group.visible = false;
      this.scene.add(group);
      this.pinchAssembly = group;
      this.pinchLight = pinchLight;
    }

    buildPulsePool() {
      for (let i = 0; i < MAX_PULSE_ORBS; i++) {
        const coreMat = new THREE.MeshBasicMaterial({
          color: 0x7effc6,
          transparent: true,
          opacity: 0.95
        });
        const orb = new THREE.Mesh(this.shared.pulseGeo, coreMat);

        const haloMat = new THREE.SpriteMaterial({
          map: this.shared.glowTex,
          color: 0x34c78a,
          transparent: true,
          opacity: 0.65,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        });
        const halo = new THREE.Sprite(haloMat);
        halo.scale.set(0.75, 0.75, 1);
        orb.add(halo);

        orb.visible = false;
        this.scene.add(orb);
        this.pulseObjects.push({ orb, coreMat, haloMat });
      }
    }

    clearTreeMeshes() {
      if (!this.treeGroup) return;

      for (const ko of this.knotObjects) {
        ko.sphereMat.dispose();
        ko.collarMat.dispose();
        ko.centerMat.dispose();
        ko.lowestMat.dispose();
        ko.hoverMat.dispose();
        ko.bfsMat.dispose();
        ko.labelMat.dispose();
        ko.lowestBadgeMat.dispose();
        this.treeGroup.remove(ko.group);
      }
      this.knotObjects = [];

      for (const eo of this.edgeObjects) {
        eo.geometry.dispose();
        eo.material.dispose();
        this.treeGroup.remove(eo.mesh);
      }
      this.edgeObjects = [];
    }

    buildTreeMeshes() {
      if (!this.ready) return;
      this.clearTreeMeshes();

      const R = this.knotRadius;

      for (let i = 0; i < this.n; i++) {
        const group = new THREE.Group();

        const sphereMat = new THREE.MeshPhysicalMaterial({
          color: this.shared.colIdle.clone(),
          emissive: this.shared.colIdleEmissive.clone(),
          roughness: 0.34,
          metalness: 0.14,
          clearcoat: 0.48,
          clearcoatRoughness: 0.25
        });
        const sphere = new THREE.Mesh(this.shared.sphereGeo, sphereMat);
        sphere.scale.setScalar(R);
        sphere.castShadow = true;
        sphere.receiveShadow = true;
        sphere.userData = { knotId: i };
        group.add(sphere);

        const collarMat = new THREE.MeshStandardMaterial({
          color: 0x626570,
          roughness: 0.32,
          metalness: 0.65
        });
        const collar = new THREE.Mesh(this.shared.collarGeo, collarMat);
        collar.scale.setScalar(R);
        collar.rotation.set(0.45, (i * 1.1) % Math.PI, 0.25);
        group.add(collar);

        // Center node orbital ring
        const centerMat = new THREE.MeshBasicMaterial({
          color: 0xededed,
          transparent: true,
          opacity: 0.92
        });
        const centerRing = new THREE.Mesh(this.shared.ringGeo, centerMat);
        centerRing.scale.setScalar(0.001);
        centerRing.visible = false;
        group.add(centerRing);

        // Lowest knot pulsing amber ring
        const lowestMat = new THREE.MeshBasicMaterial({
          color: 0xe5a93c,
          transparent: true,
          opacity: 0.9
        });
        const lowestRing = new THREE.Mesh(this.shared.ringGeo, lowestMat);
        lowestRing.scale.setScalar(0.001);
        lowestRing.visible = false;
        group.add(lowestRing);

        // Hover highlight ring
        const hoverMat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0
        });
        const hoverRing = new THREE.Mesh(this.shared.hoverGeo, hoverMat);
        hoverRing.scale.setScalar(R);
        hoverRing.visible = false;
        group.add(hoverRing);

        // BFS layer-chaining pickup wave ring
        const bfsMat = new THREE.MeshBasicMaterial({
          color: 0x5b8def,
          transparent: true,
          opacity: 0
        });
        const bfsRing = new THREE.Mesh(this.shared.ringGeo, bfsMat);
        bfsRing.scale.setScalar(R);
        bfsRing.visible = false;
        group.add(bfsRing);

        // Crisp billboard number sprite
        const displayId = this.nodeIds && this.nodeIds[i] !== undefined ? this.nodeIds[i] : i;
        const texPair = this.getLabelTextures(displayId);
        const labelMat = new THREE.SpriteMaterial({
          map: texPair.light,
          transparent: true,
          depthTest: true,
          depthWrite: false
        });
        const labelSprite = new THREE.Sprite(labelMat);
        const labelScale = R * 1.65;
        labelSprite.scale.set(labelScale, labelScale, 1);
        group.add(labelSprite);

        // "lowest" pill badge sprite
        const lowestBadgeMat = new THREE.SpriteMaterial({
          map: this.shared.lowestTex,
          transparent: true,
          opacity: 0,
          depthWrite: false
        });
        const lowestBadge = new THREE.Sprite(lowestBadgeMat);
        lowestBadge.scale.set(R * 3.6, R * 1.2, 1);
        lowestBadge.visible = false;
        group.add(lowestBadge);

        this.treeGroup.add(group);
        this.knotObjects.push({
          id: i,
          group,
          sphere,
          sphereMat,
          collar,
          collarMat,
          centerRing,
          centerMat,
          lowestRing,
          lowestMat,
          hoverRing,
          hoverMat,
          bfsRing,
          bfsMat,
          labelSprite,
          labelMat,
          texPair,
          lowestBadge,
          lowestBadgeMat,
          visualScale: 1,
          centerBlend: 0,
          lowestBlend: 0,
          hoverBlend: 0,
          bfsWaveBlend: 0
        });
      }

      // Curved braided string meshes for each edge
      const vertCount = (CURVE_STEPS + 1) * (RADIAL_SEGS + 1);
      for (let e = 0; e < this.edges.length; e++) {
        const positions = new Float32Array(vertCount * 3);
        const normals = new Float32Array(vertCount * 3);
        const uvs = new Float32Array(vertCount * 2);

        for (let s = 0; s <= CURVE_STEPS; s++) {
          const u = s / CURVE_STEPS;
          for (let j = 0; j <= RADIAL_SEGS; j++) {
            const v = j / RADIAL_SEGS;
            const idx = (s * (RADIAL_SEGS + 1) + j) * 2;
            uvs[idx] = u;
            uvs[idx + 1] = v;
          }
        }

        const geom = new THREE.BufferGeometry();
        geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geom.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
        geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
        geom.setIndex(this.shared.tubeIndex);

        const mat = new THREE.MeshStandardMaterial({
          map: this.shared.braidedTex,
          color: this.shared.colEdgeIdle.clone(),
          emissive: this.shared.colEdgeIdleEmissive.clone(),
          roughness: 0.48,
          metalness: 0.12
        });

        const mesh = new THREE.Mesh(geom, mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;

        this.treeGroup.add(mesh);
        this.edgeObjects.push({
          edgeIdx: e,
          u: this.edges[e][0],
          v: this.edges[e][1],
          geometry: geom,
          posAttr: geom.getAttribute('position'),
          normAttr: geom.getAttribute('normal'),
          material: mat,
          mesh,
          spineBlend: 0,
          peelFade: 0
        });
      }
    }

    setTree(n, edges, adj, diamInfo, vizMode = this.vizMode) {
      this.n = n;
      this.edges = edges;
      this.adj = adj;
      this.vizMode = vizMode || 'lift';
      this.updateDiameterHighlight(diamInfo);

      this.segLen = Math.min(2.55, Math.max(1.45, 19.0 / Math.max(2, this.diameter)));
      this.knotRadius = this.n > 40 ? 0.29 : 0.35;
      this.liftHeight = Math.max(8.5, (this.diameter + 1.15) * this.segLen * 0.94);

      this.liftStage = 'heap';
      this.pinchedId = null;
      this.lowestId = null;
      this.pinchBlend = 0;
      this.hoveredKnotId = null;
      this.draggingKnot = null;

      this.onionPeeled = new Array(n).fill(false);
      this.onionFrontier = new Set();
      this.onionPeelLayer = new Array(n).fill(null);
      this.onionCenterNodes = new Set();
      this.onionActiveEdges = new Set();
      this.onionCurrentLayer = 0;
      this.onionMaxLayer = 1;
      this.onionAzimuth = new Array(n).fill(0);

      if (this.vizMode === 'onion') {
        this.initOnionParticles();
      } else {
        this.initHeapParticles();
      }
      this.buildTreeMeshes();
      this.fitView(true);
      this.syncVisualsImmediate();
      this.notifyState();
    }

    setVizMode(mode) {
      if (this.vizMode === mode) return;
      this.vizMode = mode;
      this.hoveredKnotId = null;
      this.draggingKnot = null;

      if (mode === 'onion') {
        this.liftStage = 'heap';
        this.pinchedId = null;
        this.lowestId = null;
        this.pinchBlend = 0;
        this.initOnionParticles();
      } else {
        this.initHeapParticles();
        this.dropToHeap();
      }
      this.fitView(false);
      this.notifyState();
    }

    initOnionParticles() {
      this.knots = new Array(this.n);
      this.onionAzimuth = new Array(this.n).fill(0);
      if (this.n === 0) {
        this.edgeChains = [];
        return;
      }

      // BFS radial seeding around (0, onionCoreY, 0) with gentle 3D height variation
      const visited = new Set([0]);
      const queue = [{ id: 0, depth: 0, a0: 0, a1: Math.PI * 2 }];
      this.knots[0] = { id: 0, x: 0, y: this.onionCoreY + 0.5, z: 0, px: 0, py: this.onionCoreY + 0.5, pz: 0 };

      while (queue.length > 0) {
        const { id, depth, a0, a1 } = queue.shift();
        const children = (this.adj[id] || []).filter((x) => !visited.has(x));
        if (children.length === 0) continue;
        const span = a1 - a0;
        const step = span / children.length;
        const r = (depth + 1) * this.segLen * 0.92;
        children.forEach((child, idx) => {
          visited.add(child);
          const ca0 = a0 + idx * step;
          const ca1 = ca0 + step;
          const mid = (ca0 + ca1) * 0.5;
          const x = Math.cos(mid) * r;
          const z = Math.sin(mid) * r;
          const y = this.onionCoreY + ((child % 3) - 1) * 0.55;
          this.onionAzimuth[child] = mid;
          this.knots[child] = { id: child, x, y, z, px: x, py: y, pz: z };
          queue.push({ id: child, depth: depth + 1, a0: ca0, a1: ca1 });
        });
      }

      this.edgeChains = this.edges.map(([u, v]) => {
        const a = this.knots[u];
        const b = this.knots[v];
        const sub = [];
        for (let k = 1; k < SUB_SEGS; k++) {
          const t = k / SUB_SEGS;
          const x = a.x + (b.x - a.x) * t;
          const y = a.y + (b.y - a.y) * t;
          const z = a.z + (b.z - a.z) * t;
          sub.push({ x, y, z, px: x, py: y, pz: z });
        }
        return { u, v, sub };
      });

      // Settle suspended 3D tree cleanly before first frame
      const prevPeeled = this.onionPeeled;
      this.onionPeeled = new Array(this.n).fill(false);
      for (let s = 0; s < 65; s++) {
        this.stepOnionPhysicsSubstep(FIXED_DT);
      }
      this.onionPeeled = prevPeeled.length === this.n ? prevPeeled : new Array(this.n).fill(false);
    }

    setOnionStep(step) {
      if (!step || step.algo !== 'onion') return;
      const prevPeeled = this.onionPeeled;
      const nextPeeled = new Array(this.n).fill(false);

      // Compute centroid of unpeeled core so newly peeled knots arc radially outward
      let cx = 0;
      let cz = 0;
      let count = 0;
      for (let i = 0; i < this.n; i++) {
        if (!prevPeeled[i] && this.knots[i]) {
          cx += this.knots[i].x;
          cz += this.knots[i].z;
          count++;
        }
      }
      if (count > 0) {
        cx /= count;
        cz /= count;
      }

      for (let i = 0; i < this.n; i++) {
        const isPeeled = step.peeled.has(i);
        nextPeeled[i] = isPeeled;
        if (isPeeled && !prevPeeled[i] && this.knots[i]) {
          const dx = this.knots[i].x - cx;
          const dz = this.knots[i].z - cz;
          if (dx * dx + dz * dz > 0.01) {
            this.onionAzimuth[i] = Math.atan2(dz, dx);
          } else {
            this.onionAzimuth[i] = i * 2.39996;
          }
        }
      }

      this.onionPeeled = nextPeeled;
      this.onionFrontier = new Set(step.frontier || []);
      this.onionPeelLayer = step.peelLayer ? [...step.peelLayer] : new Array(this.n).fill(null);
      this.onionCenterNodes = new Set(step.centerNodes || []);
      this.onionActiveEdges = new Set(step.activeEdges || []);
      this.onionCurrentLayer = step.currentLayer || 0;
      this.onionMaxLayer = Math.max(1, step.maxLayer || 1);
    }

    initHeapParticles() {
      this.knots = new Array(this.n);
      for (let i = 0; i < this.n; i++) {
        const angle = i * 2.39996;
        const r = 0.8 + Math.sqrt(i + 1) * 1.15;
        const x = Math.cos(angle) * r;
        const z = Math.sin(angle) * r;
        const y = this.knotRadius + 0.35 + (i % 4) * 0.28;
        this.knots[i] = { id: i, x, y, z, px: x, py: y, pz: z };
      }

      this.edgeChains = this.edges.map(([u, v]) => {
        const a = this.knots[u];
        const b = this.knots[v];
        const sub = [];
        for (let k = 1; k < SUB_SEGS; k++) {
          const t = k / SUB_SEGS;
          const x = a.x + (b.x - a.x) * t;
          const y = a.y + (b.y - a.y) * t + 0.08;
          const z = a.z + (b.z - a.z) * t;
          sub.push({ x, y, z, px: x, py: y, pz: z });
        }
        return { u, v, sub };
      });

      // Gentle pre-settle so initial heap sits comfortably on tabletop
      for (let s = 0; s < 30; s++) {
        this.stepPhysicsSubstep(FIXED_DT);
      }
    }

    updateDiameterHighlight(diamInfo) {
      const info = diamInfo || {};
      this.diameter = info.diameter || 0;
      this.diamEdges = info.diamEdges || new Set();
      this.diamNodes = info.diamSet || new Set();
      this.centerNodes = info.centerNodes || new Set();
      this.endpoints = info.endpoints || new Set();
      this.diamPaths = Array.isArray(info.diamPaths) ? info.diamPaths : [];
      this.hasExplicitPath = Boolean(info.hasExplicitPath);
      this.nodeIds = Array.isArray(info.nodeIds) ? info.nodeIds : null;
    }

    dropToHeap() {
      if (this.liftStage === 'heap' && this.pinchedId === null) {
        this.fitView(false);
        this.notifyState();
        return;
      }

      // Continuous release: keep all current 3D positions and let gravity drop the tree!
      this.liftStage = 'heap';
      this.pinchedId = null;
      this.lowestId = null;
      this.depthFromPinch = [];
      this.targetAngles = [];
      this.bfsParent = [];
      this.bfsOrder = [];
      this.bfsActivated = [];
      this.bfsPulse = [];
      this.maxDepthFromPinch = 0;
      this.bfsPostFade = 0;

      this.fitView(false);
      this.notifyState();
    }

    liftByKnot(knotId, stage = 'lift1') {
      if (knotId < 0 || knotId >= this.n) return;

      this.liftStage = stage;
      this.pinchedId = knotId;

      // Compute BFS depth, parent links, visit order, and balanced angular sectors from knotId
      const dist = new Array(this.n).fill(-1);
      const parent = new Array(this.n).fill(-1);
      const angles = new Array(this.n).fill(0);
      const order = [knotId];
      dist[knotId] = 0;
      const queue = [{ id: knotId, a0: 0, a1: Math.PI * 2 }];
      let farthest = knotId;
      let maxDepth = 0;

      while (queue.length > 0) {
        const { id: u, a0, a1 } = queue.shift();
        if (dist[u] > dist[farthest]) farthest = u;
        if (dist[u] > maxDepth) maxDepth = dist[u];
        const children = this.adj[u].filter((v) => dist[v] === -1);
        const span = a1 - a0;
        const step = children.length ? span / children.length : 0;
        children.forEach((v, idx) => {
          dist[v] = dist[u] + 1;
          parent[v] = u;
          order.push(v);
          const ca0 = a0 + idx * step;
          const ca1 = ca0 + step;
          angles[v] = (ca0 + ca1) * 0.5 + dist[v] * 0.14;
          queue.push({ id: v, a0: ca0, a1: ca1 });
        });
      }

      this.depthFromPinch = dist;
      this.targetAngles = angles;
      this.bfsParent = parent;
      this.bfsOrder = order;
      this.maxDepthFromPinch = Math.max(1, maxDepth);
      this.bfsActivated = new Array(this.n).fill(false);
      this.bfsPulse = new Array(this.n).fill(0);
      this.bfsActivated[knotId] = true;
      this.bfsPulse[knotId] = 1.0;
      this.bfsPostFade = 1.0;
      this.lowestId = farthest;

      // Slowly and steadily lift pinch anchor so each BFS depth chains up clearly
      const k = this.knots[knotId];
      this.pinchStartPos = { x: k.x, y: k.y, z: k.z };
      this.pinchTargetPos = { x: 0, y: this.liftHeight, z: 0 };
      this.pinchAnchor = { x: k.x, y: k.y, z: k.z };
      this.pinchAnimTime = 0;
      this.pinchAnimDuration = Math.max(3.2, Math.min(6.0, 1.8 + maxDepth * 0.48));

      this.fitView(false);
      this.notifyState();
    }

    grabLowestKnot() {
      if (this.lowestId === null) return;
      this.liftByKnot(this.lowestId, 'lift2');
    }

    fitView(snap = false) {
      this.panOffset = { x: 0, y: 0, z: 0 };
      this.zoomMultiplier = 1.0;

      if (this.vizMode === 'onion') {
        this.camTarget.tx = 0;
        this.camTarget.ty = 3.2;
        this.camTarget.tz = 0;
        this.camTarget.distance = Math.max(15, Math.sqrt(Math.max(5, this.n)) * 3.85);
      } else if (this.liftStage === 'heap') {
        this.camTarget.tx = 0;
        this.camTarget.ty = 0.7;
        this.camTarget.tz = 0;
        this.camTarget.distance = Math.max(13, Math.sqrt(Math.max(5, this.n)) * 3.15);
      } else {
        this.camTarget.tx = 0;
        this.camTarget.ty = this.liftHeight * 0.48;
        this.camTarget.tz = 0;
        const fovRad = this.camera ? (this.camera.fov * Math.PI) / 180 : 0.733;
        const needed = ((this.liftHeight + 3.4) * 0.5) / Math.tan(fovRad * 0.5) * 1.18;
        this.camTarget.distance = Math.max(13, Math.min(54, needed));
      }

      if (snap) {
        this.camCurrent = { ...this.camTarget };
      }
    }

    resetCamera() {
      this.camTarget.yaw = 0.55;
      this.camTarget.pitch = this.vizMode === 'onion' ? 0.48 : this.liftStage === 'heap' ? 0.52 : 0.28;
      this.fitView(false);
    }

    zoomBy(factor) {
      this.zoomMultiplier = Math.max(0.35, Math.min(2.6, this.zoomMultiplier / factor));
    }

    panBy(dx, dy) {
      const scale = this.camCurrent.distance * 0.0014;
      const cosY = Math.cos(this.camCurrent.yaw);
      const sinY = Math.sin(this.camCurrent.yaw);
      this.panOffset.x -= dx * cosY * scale;
      this.panOffset.z += dx * sinY * scale;
      this.panOffset.y = Math.max(-12, Math.min(this.liftHeight + 10, this.panOffset.y + dy * scale));
    }

    resetClock() {
      this.lastTime = performance.now();
      this.accumulator = 0;
    }

    notifyState() {
      if (this.callbacks.onStateChange) {
        this.callbacks.onStateChange({
          liftStage: this.liftStage,
          pinchedId: this.pinchedId,
          lowestId: this.lowestId
        });
      }
    }

    stepPhysicsSubstep(dt) {
      const n = this.n;
      if (n === 0) return;

      if (this.vizMode === 'onion') {
        this.stepOnionPhysicsSubstep(dt);
        return;
      }

      const isHeap = this.liftStage === 'heap' || this.pinchedId === null;
      const gravityAcc = isHeap ? -58 : -68;
      const gravityDisp = gravityAcc * dt * dt;
      const damping = isHeap ? Math.exp(-2.8 * dt) : Math.exp(-1.55 * dt);
      const maxStep = 0.75;

      // Advance continuous pinch lift arc
      const isActivelyDraggingPinched = this.draggingKnot && this.moved && this.draggingKnot.id === this.pinchedId;
      if (!isHeap && this.pinchedId !== null) {
        if (isActivelyDraggingPinched) {
          this.pinchAnchor.x = this.dragTarget.x;
          this.pinchAnchor.y = this.dragTarget.y;
          this.pinchAnchor.z = this.dragTarget.z;
          this.pinchTargetPos = { ...this.pinchAnchor };
          this.pinchStartPos = { ...this.pinchAnchor };
          this.pinchAnimTime = this.pinchAnimDuration;
        } else {
          this.pinchAnimTime = Math.min(this.pinchAnimDuration, this.pinchAnimTime + dt);
          const rawT = this.pinchAnimDuration > 0 ? this.pinchAnimTime / this.pinchAnimDuration : 1;
          const u = easeSmoothLift(rawT);
          // Gentle horizontal sweep during inversion without overshooting liftHeight
          const lateralSweep = Math.sin(rawT * Math.PI) * 0.55;
          this.pinchAnchor.x = this.pinchStartPos.x + (this.pinchTargetPos.x - this.pinchStartPos.x) * u + lateralSweep;
          this.pinchAnchor.y = this.pinchStartPos.y + (this.pinchTargetPos.y - this.pinchStartPos.y) * u;
          this.pinchAnchor.z = this.pinchStartPos.z + (this.pinchTargetPos.z - this.pinchStartPos.z) * u;

          // Propagate BFS layer-by-layer chaining wave as parent lifts higher and pulls child taut
          const waveDepth = rawT * (this.maxDepthFromPinch + 0.2);
          for (let oi = 1; oi < this.bfsOrder.length; oi++) {
            const id = this.bfsOrder[oi];
            if (this.bfsActivated[id]) continue;
            const p = this.bfsParent[id];
            if (p === -1 || !this.bfsActivated[p]) continue;
            const kc = this.knots[id];
            const kp = this.knots[p];
            const dx = kc.x - kp.x;
            const dy = kc.y - kp.y;
            const dz = kc.z - kp.z;
            const distToParent = Math.sqrt(dx * dx + dy * dy + dz * dz);
            const parentHoisting = kp.y - kc.y > this.segLen * 0.22 && distToParent >= this.segLen * 0.84;
            if ((parentHoisting && waveDepth >= this.depthFromPinch[id] * 0.6) || waveDepth >= this.depthFromPinch[id]) {
              this.bfsActivated[id] = true;
              this.bfsPulse[id] = 1.0;
            }
          }

          if (rawT >= 1) {
            this.bfsPostFade = Math.max(0, this.bfsPostFade - dt * 0.75);
          }
        }
      }

      // Integrate knots (Verlet)
      for (let i = 0; i < n; i++) {
        const k = this.knots[i];

        if (this.draggingKnot === k && this.moved) {
          const nx = k.x + (this.dragTarget.x - k.x) * 0.42;
          const ny = k.y + (this.dragTarget.y - k.y) * 0.42;
          const nz = k.z + (this.dragTarget.z - k.z) * 0.42;
          k.px = k.x;
          k.py = k.y;
          k.pz = k.z;
          k.x = nx;
          k.y = ny;
          k.z = nz;
          continue;
        }

        if (!isHeap && i === this.pinchedId) {
          k.px = k.x;
          k.py = k.y;
          k.pz = k.z;
          k.x += (this.pinchAnchor.x - k.x) * 0.55;
          k.y += (this.pinchAnchor.y - k.y) * 0.55;
          k.z += (this.pinchAnchor.z - k.z) * 0.55;
          continue;
        }

        let vx = (k.x - k.px) * damping;
        let vy = (k.y - k.py) * damping;
        let vz = (k.z - k.pz) * damping;

        const speed2 = vx * vx + vy * vy + vz * vz;
        if (speed2 > maxStep * maxStep) {
          const s = maxStep / Math.sqrt(speed2);
          vx *= s;
          vy *= s;
          vz *= s;
        }

        k.px = k.x;
        k.py = k.y;
        k.pz = k.z;

        k.x += vx;
        k.y += vy + gravityDisp;
        k.z += vz;

        // Gentle azimuthal unfurling when lifted so branches separate into clean 3D sectors
        if (!isHeap && this.depthFromPinch[i] > 0) {
          const liftRatio = Math.max(0, Math.min(1, (this.pinchAnchor.y - 1.0) / Math.max(2, this.liftHeight - 1.0)));
          const angle = this.targetAngles[i] || 0;
          const txDir = Math.cos(angle);
          const tzDir = Math.sin(angle);
          const rx = k.x - this.pinchAnchor.x;
          const rz = k.z - this.pinchAnchor.z;
          const rHoriz = Math.sqrt(rx * rx + rz * rz);

          // Tangential angular alignment + gentle minimum radial spread scaled by spread slider
          const desiredMinR = Math.min(4.8, this.depthFromPinch[i] * 0.36 * this.spread) * liftRatio;
          const steer = 0.022 * liftRatio;
          if (rHoriz < 0.08) {
            k.x += txDir * 0.02 * this.spread * liftRatio;
            k.z += tzDir * 0.02 * this.spread * liftRatio;
          } else {
            const targetX = this.pinchAnchor.x + txDir * Math.max(rHoriz, desiredMinR);
            const targetZ = this.pinchAnchor.z + tzDir * Math.max(rHoriz, desiredMinR);
            k.x += (targetX - k.x) * steer;
            k.z += (targetZ - k.z) * steer;
          }
        }
      }

      // Integrate interior string sub-particles
      const cordGravDisp = gravityDisp * 0.92;
      const cordDamp = isHeap ? Math.exp(-3.4 * dt) : Math.exp(-2.2 * dt);
      for (let e = 0; e < this.edgeChains.length; e++) {
        const sub = this.edgeChains[e].sub;
        for (let m = 0; m < sub.length; m++) {
          const p = sub[m];
          let vx = (p.x - p.px) * cordDamp;
          let vy = (p.y - p.py) * cordDamp;
          let vz = (p.z - p.pz) * cordDamp;

          const sp2 = vx * vx + vy * vy + vz * vz;
          if (sp2 > maxStep * maxStep) {
            const s = maxStep / Math.sqrt(sp2);
            vx *= s;
            vy *= s;
            vz *= s;
          }

          p.px = p.x;
          p.py = p.y;
          p.pz = p.z;
          p.x += vx;
          p.y += vy + cordGravDisp;
          p.z += vz;
        }
      }

      // 3D knot-to-knot repulsion so hanging branches fan out cleanly
      const minSep = Math.max(this.knotRadius * 3.6, this.segLen * 0.92) * this.spread;
      const minSep2 = minSep * minSep;
      const repStrength = isHeap ? 0.08 : 0.11;
      for (let i = 0; i < n; i++) {
        const a = this.knots[i];
        const fixA = (!isHeap && i === this.pinchedId) || (this.draggingKnot === a && this.moved);
        for (let j = i + 1; j < n; j++) {
          const b = this.knots[j];
          const fixB = (!isHeap && j === this.pinchedId) || (this.draggingKnot === b && this.moved);
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dz = b.z - a.z;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 > 0.0001 && d2 < minSep2) {
            const d = Math.sqrt(d2);
            const push = ((minSep - d) / d) * repStrength;
            const px = dx * push;
            const py = dy * push * (isHeap ? 0.35 : 0.12);
            const pz = dz * push;
            if (!fixA) {
              a.x -= px;
              a.y -= py;
              a.z -= pz;
            }
            if (!fixB) {
              b.x += px;
              b.y += py;
              b.z += pz;
            }
          }
        }
      }

      // Inextensible Gauss-Seidel PBD constraints across all string sub-segments
      const subRest = this.segLen / SUB_SEGS;
      const iters = 18;
      const chainCount = this.edgeChains.length;
      const cordFloor = this.cordRadiusBase * 1.25;
      const knotFloor = this.knotRadius;

      for (let it = 0; it < iters; it++) {
        const forward = (it & 1) === 0;
        for (let idx = 0; idx < chainCount; idx++) {
          const eIdx = forward ? idx : chainCount - 1 - idx;
          const chain = this.edgeChains[eIdx];
          const u = chain.u;
          const v = chain.v;
          const knotA = this.knots[u];
          const knotB = this.knots[v];
          const sub = chain.sub;

          const pinA = (!isHeap && u === this.pinchedId) || (this.draggingKnot === knotA && this.moved);
          const pinB = (!isHeap && v === this.pinchedId) || (this.draggingKnot === knotB && this.moved);

          // Segment list: knotA -> sub[0] -> sub[1] -> knotB
          for (let seg = 0; seg < SUB_SEGS; seg++) {
            const p1 = seg === 0 ? knotA : sub[seg - 1];
            const p2 = seg === SUB_SEGS - 1 ? knotB : sub[seg];
            const fix1 = seg === 0 && pinA;
            const fix2 = seg === SUB_SEGS - 1 && pinB;

            const dx = p2.x - p1.x;
            const dy = p2.y - p1.y;
            const dz = p2.z - p1.z;
            const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.0001;
            const diff = (d - subRest) / d;

            if (fix1 && !fix2) {
              p2.x -= dx * diff;
              p2.y -= dy * diff;
              p2.z -= dz * diff;
            } else if (fix2 && !fix1) {
              p1.x += dx * diff;
              p1.y += dy * diff;
              p1.z += dz * diff;
            } else if (!fix1 && !fix2) {
              const half = diff * 0.5;
              p1.x += dx * half;
              p1.y += dy * half;
              p1.z += dz * half;
              p2.x -= dx * half;
              p2.y -= dy * half;
              p2.z -= dz * half;
            }
          }
        }

        // Tabletop floor collision with gentle table friction
        for (let i = 0; i < n; i++) {
          const k = this.knots[i];
          if (k.y < knotFloor) {
            k.y = knotFloor;
            k.px = k.x - (k.x - k.px) * 0.65;
            k.pz = k.z - (k.z - k.pz) * 0.65;
          }
        }

        for (let e = 0; e < chainCount; e++) {
          const sub = this.edgeChains[e].sub;
          for (let m = 0; m < sub.length; m++) {
            const p = sub[m];
            if (p.y < cordFloor) {
              p.y = cordFloor;
              p.px = p.x - (p.x - p.px) * 0.68;
              p.pz = p.z - (p.z - p.pz) * 0.68;
            }
          }
        }
      }
    }

    edgeKey(a, b) {
      return a < b ? `${a}-${b}` : `${b}-${a}`;
    }

    updateCamera(dt) {
      if (!this.camera) return;

      // Live bounding-box auto-focus so the tree stays framed even as it moves, grows, or is dragged
      if (this.knots.length > 0) {
        let minX = Infinity, maxX = -Infinity;
        let minY = Infinity, maxY = -Infinity;
        let minZ = Infinity, maxZ = -Infinity;
        for (let i = 0; i < this.knots.length; i++) {
          const k = this.knots[i];
          if (k.x < minX) minX = k.x;
          if (k.x > maxX) maxX = k.x;
          if (k.y < minY) minY = k.y;
          if (k.y > maxY) maxY = k.y;
          if (k.z < minZ) minZ = k.z;
          if (k.z > maxZ) maxZ = k.z;
        }
        const cx = (minX + maxX) * 0.5;
        const cy = (minY + maxY) * 0.5;
        const cz = (minZ + maxZ) * 0.5;
        const spanX = maxX - minX;
        const spanY = maxY - minY;
        const spanZ = maxZ - minZ;

        const fovRad = (this.camera.fov * Math.PI) / 180;
        const halfTanV = Math.tan(fovRad * 0.5);
        const halfTanH = halfTanV * Math.max(0.6, this.camera.aspect || 1.4);
        const horizSpan = Math.max(spanX, spanZ);
        const distV = ((spanY + 3.0) * 0.5) / halfTanV;
        const distH = ((horizSpan + 3.0) * 0.5) / halfTanH;
        const autoDist = Math.max(11, Math.min(62, Math.max(distV, distH) * 1.18));

        this.camTarget.tx = cx + this.panOffset.x;
        this.camTarget.ty = Math.max(0.2, cy + this.panOffset.y);
        this.camTarget.tz = cz + this.panOffset.z;
        this.camTarget.distance = Math.max(5.5, Math.min(72, autoDist * this.zoomMultiplier));
      }

      const isSlowHoisting =
        this.liftStage !== 'heap' &&
        this.pinchedId !== null &&
        this.pinchAnimTime < this.pinchAnimDuration &&
        !this.orbiting &&
        !this.panning;
      const focusRate = this.draggingKnot ? 4.5 : isSlowHoisting ? 3.2 : 8.5;
      const alpha = dampFactor(focusRate, dt);
      const orbitAlpha = dampFactor(11.0, dt);

      this.camCurrent.yaw += (this.camTarget.yaw - this.camCurrent.yaw) * orbitAlpha;
      this.camCurrent.pitch += (this.camTarget.pitch - this.camCurrent.pitch) * orbitAlpha;
      this.camCurrent.distance += (this.camTarget.distance - this.camCurrent.distance) * alpha;
      this.camCurrent.tx += (this.camTarget.tx - this.camCurrent.tx) * alpha;
      this.camCurrent.ty += (this.camTarget.ty - this.camCurrent.ty) * alpha;
      this.camCurrent.tz += (this.camTarget.tz - this.camCurrent.tz) * alpha;

      const { yaw, pitch, distance, tx, ty, tz } = this.camCurrent;
      const cosP = Math.cos(pitch);
      const camX = tx + distance * cosP * Math.sin(yaw);
      const camY = Math.max(0.42, ty + distance * Math.sin(pitch));
      const camZ = tz + distance * cosP * Math.cos(yaw);

      this.camera.position.set(camX, camY, camZ);
      this.camera.lookAt(tx, ty, tz);

      if (this.keyLight) {
        this.keyLight.target.position.set(tx, ty * 0.6, tz);
        this.keyLight.position.set(tx + 14, ty + 28, tz + 16);
      }
    }

    stepOnionPhysicsSubstep(dt) {
      const n = this.n;
      if (n === 0) return;

      const maxStep = 0.7;
      const coreDamp = Math.exp(-3.0 * dt);
      const peeledDamp = Math.exp(-3.4 * dt);
      const targetCoreY = this.onionCoreY + Math.min(2.2, this.onionCurrentLayer * 0.28);
      const peeledGrav = -48 * dt * dt;

      // Integrate knots: active core knots float in 3D, peeled knots drop to concentric rings on tabletop
      for (let i = 0; i < n; i++) {
        const k = this.knots[i];
        if (!k) continue;

        if (this.draggingKnot === k && this.moved) {
          const nx = k.x + (this.dragTarget.x - k.x) * 0.42;
          const ny = k.y + (this.dragTarget.y - k.y) * 0.42;
          const nz = k.z + (this.dragTarget.z - k.z) * 0.42;
          k.px = k.x;
          k.py = k.y;
          k.pz = k.z;
          k.x = nx;
          k.y = ny;
          k.z = nz;
          continue;
        }

        const isPeeled = Boolean(this.onionPeeled[i]);
        const damp = isPeeled ? peeledDamp : coreDamp;
        let vx = (k.x - k.px) * damp;
        let vy = (k.y - k.py) * damp;
        let vz = (k.z - k.pz) * damp;

        const sp2 = vx * vx + vy * vy + vz * vz;
        if (sp2 > maxStep * maxStep) {
          const s = maxStep / Math.sqrt(sp2);
          vx *= s;
          vy *= s;
          vz *= s;
        }

        k.px = k.x;
        k.py = k.y;
        k.pz = k.z;

        if (!isPeeled) {
          const springY = (targetCoreY - k.y) * 14 * dt * dt;
          const pullX = -k.x * 1.6 * dt * dt;
          const pullZ = -k.z * 1.6 * dt * dt;
          k.x += vx + pullX;
          k.y += vy + springY;
          k.z += vz + pullZ;
        } else {
          const layer = this.onionPeelLayer[i] || 1;
          const ringR = Math.max(2.2, (this.onionMaxLayer - layer + 1.15) * 2.15 * this.spread);
          const ang = this.onionAzimuth[i] || i * 2.39996;
          const tx = Math.cos(ang) * ringR;
          const tz = Math.sin(ang) * ringR;
          k.x += vx + (tx - k.x) * 5.0 * dt * dt;
          k.y += vy + peeledGrav;
          k.z += vz + (tz - k.z) * 5.0 * dt * dt;
        }
      }

      // Integrate active core cord sub-particles
      const cordDamp = Math.exp(-3.2 * dt);
      const cordSag = -10 * dt * dt;
      for (let e = 0; e < this.edgeChains.length; e++) {
        const chain = this.edgeChains[e];
        if (this.onionPeeled[chain.u] || this.onionPeeled[chain.v]) continue;
        const sub = chain.sub;
        for (let m = 0; m < sub.length; m++) {
          const p = sub[m];
          let vx = (p.x - p.px) * cordDamp;
          let vy = (p.y - p.py) * cordDamp;
          let vz = (p.z - p.pz) * cordDamp;
          const sp2 = vx * vx + vy * vy + vz * vz;
          if (sp2 > maxStep * maxStep) {
            const s = maxStep / Math.sqrt(sp2);
            vx *= s;
            vy *= s;
            vz *= s;
          }
          p.px = p.x;
          p.py = p.y;
          p.pz = p.z;
          p.x += vx;
          p.y += vy + cordSag;
          p.z += vz;
        }
      }

      // Knot-to-knot repulsion (within active core, and within peeled rings)
      const coreSep = Math.max(this.knotRadius * 3.8, this.segLen * 1.02) * this.spread;
      const coreSep2 = coreSep * coreSep;
      const peeledSep = Math.max(this.knotRadius * 3.1, 1.15) * Math.max(0.75, this.spread);
      const peeledSep2 = peeledSep * peeledSep;

      for (let i = 0; i < n; i++) {
        const a = this.knots[i];
        const peeledA = Boolean(this.onionPeeled[i]);
        const fixA = this.draggingKnot === a && this.moved;
        for (let j = i + 1; j < n; j++) {
          const peeledB = Boolean(this.onionPeeled[j]);
          if (peeledA !== peeledB) continue;
          const b = this.knots[j];
          const fixB = this.draggingKnot === b && this.moved;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dz = b.z - a.z;
          const d2 = dx * dx + dy * dy + dz * dz;
          const minSep = peeledA ? peeledSep : coreSep;
          const minSep2 = peeledA ? peeledSep2 : coreSep2;
          if (d2 > 0.0001 && d2 < minSep2) {
            const d = Math.sqrt(d2);
            const push = ((minSep - d) / d) * (peeledA ? 0.09 : 0.11);
            const px = dx * push;
            const py = dy * push * (peeledA ? 0.25 : 0.45);
            const pz = dz * push;
            if (!fixA) {
              a.x -= px;
              a.y -= py;
              a.z -= pz;
            }
            if (!fixB) {
              b.x += px;
              b.y += py;
              b.z += pz;
            }
          }
        }
      }

      // PBD constraints on active core edges + tabletop floor collision
      const subRest = this.segLen / SUB_SEGS;
      const iters = 14;
      const chainCount = this.edgeChains.length;
      const cordFloor = this.cordRadiusBase * 1.25;
      const knotFloor = this.knotRadius;

      for (let it = 0; it < iters; it++) {
        const forward = (it & 1) === 0;
        for (let idx = 0; idx < chainCount; idx++) {
          const eIdx = forward ? idx : chainCount - 1 - idx;
          const chain = this.edgeChains[eIdx];
          if (this.onionPeeled[chain.u] || this.onionPeeled[chain.v]) continue;

          const knotA = this.knots[chain.u];
          const knotB = this.knots[chain.v];
          const sub = chain.sub;
          const pinA = this.draggingKnot === knotA && this.moved;
          const pinB = this.draggingKnot === knotB && this.moved;

          for (let seg = 0; seg < SUB_SEGS; seg++) {
            const p1 = seg === 0 ? knotA : sub[seg - 1];
            const p2 = seg === SUB_SEGS - 1 ? knotB : sub[seg];
            const fix1 = seg === 0 && pinA;
            const fix2 = seg === SUB_SEGS - 1 && pinB;

            const dx = p2.x - p1.x;
            const dy = p2.y - p1.y;
            const dz = p2.z - p1.z;
            const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.0001;
            const diff = (d - subRest) / d;

            if (fix1 && !fix2) {
              p2.x -= dx * diff;
              p2.y -= dy * diff;
              p2.z -= dz * diff;
            } else if (fix2 && !fix1) {
              p1.x += dx * diff;
              p1.y += dy * diff;
              p1.z += dz * diff;
            } else if (!fix1 && !fix2) {
              const half = diff * 0.5;
              p1.x += dx * half;
              p1.y += dy * half;
              p1.z += dz * half;
              p2.x -= dx * half;
              p2.y -= dy * half;
              p2.z -= dz * half;
            }
          }
        }

        for (let i = 0; i < n; i++) {
          const k = this.knots[i];
          if (k.y < knotFloor) {
            k.y = knotFloor;
            k.px = k.x - (k.x - k.px) * 0.65;
            k.pz = k.z - (k.z - k.pz) * 0.65;
          }
        }

        for (let e = 0; e < chainCount; e++) {
          const chain = this.edgeChains[e];
          if (this.onionPeeled[chain.u] || this.onionPeeled[chain.v]) continue;
          const sub = chain.sub;
          for (let m = 0; m < sub.length; m++) {
            const p = sub[m];
            if (p.y < cordFloor) {
              p.y = cordFloor;
              p.px = p.x - (p.x - p.px) * 0.68;
              p.pz = p.z - (p.z - p.pz) * 0.68;
            }
          }
        }
      }

      // Smoothly position severed edge sub-particles along gentle catenary between endpoints
      for (let e = 0; e < chainCount; e++) {
        const chain = this.edgeChains[e];
        if (!this.onionPeeled[chain.u] && !this.onionPeeled[chain.v]) continue;
        const a = this.knots[chain.u];
        const b = this.knots[chain.v];
        const sub = chain.sub;
        for (let m = 0; m < sub.length; m++) {
          const t = (m + 1) / SUB_SEGS;
          const sag = Math.sin(t * Math.PI) * 0.25;
          const tx = a.x + (b.x - a.x) * t;
          const ty = Math.max(cordFloor, a.y + (b.y - a.y) * t - sag);
          const tz = a.z + (b.z - a.z) * t;
          const p = sub[m];
          p.px = p.x;
          p.py = p.y;
          p.pz = p.z;
          p.x += (tx - p.x) * 0.35;
          p.y += (ty - p.y) * 0.35;
          p.z += (tz - p.z) * 0.35;
        }
      }
    }

    updateCurvedTube(eo, dt) {
      const chain = this.edgeChains[eo.edgeIdx];
      const p0 = this.knots[chain.u];
      const p1 = chain.sub[0];
      const p2 = chain.sub[1];
      const p3 = this.knots[chain.v];

      const key = this.edgeKey(eo.u, eo.v);
      let radius = this.cordRadiusBase;

      if (this.vizMode === 'onion') {
        const isSevered = Boolean(this.onionPeeled[eo.u] || this.onionPeeled[eo.v]);
        const isCutTarget = !isSevered && this.onionActiveEdges.has(key);
        const onionDone = this.onionCenterNodes.size > 0;
        const isCenterEdge =
          onionDone &&
          this.onionCenterNodes.size === 2 &&
          this.onionCenterNodes.has(eo.u) &&
          this.onionCenterNodes.has(eo.v);
        const showDiam =
          isCenterEdge || (onionDone && (this.highlightSpine || this.hasExplicitPath) && this.diamEdges.has(key));

        eo.spineBlend += ((showDiam ? 1 : 0) - eo.spineBlend) * dampFactor(10, dt);
        eo.peelFade += ((isSevered && !showDiam ? 1 : 0) - eo.peelFade) * dampFactor(9, dt);

        const targetOpacity = 1 - eo.peelFade * 0.72;
        const needTransparent = targetOpacity < 0.99;
        if (eo.material.transparent !== needTransparent) {
          eo.material.transparent = needTransparent;
          eo.material.needsUpdate = true;
        }
        eo.material.opacity = targetOpacity;

        eo.material.color.copy(this.shared.colOnionEdgeCore).lerp(this.shared.colOnionEdgePeeled, eo.peelFade);
        eo.material.emissive
          .copy(this.shared.colOnionEdgeCoreEmissive)
          .lerp(this.shared.colOnionEdgePeeledEmissive, eo.peelFade);

        if (isCutTarget) {
          eo.material.color.lerp(this.shared.colOnionEdgeCut, 0.92);
          eo.material.emissive.lerp(this.shared.colOnionEdgeCutEmissive, 0.92);
        }
        if (eo.spineBlend > 0.01) {
          eo.material.color.lerp(this.shared.colEdgeSpine, eo.spineBlend);
          eo.material.emissive.lerp(this.shared.colEdgeSpineEmissive, eo.spineBlend);
        }

        radius =
          this.cordRadiusBase * (1 - eo.peelFade * 0.4 + (isCutTarget ? 0.25 : 0)) +
          (this.cordRadiusSpine - this.cordRadiusBase) * eo.spineBlend;
      } else {
        if (eo.material.transparent) {
          eo.material.transparent = false;
          eo.material.opacity = 1;
          eo.material.needsUpdate = true;
        }
        eo.peelFade = 0;
        const targetSpine = this.highlightSpine && this.diamEdges.has(key) ? 1 : 0;
        eo.spineBlend += (targetSpine - eo.spineBlend) * dampFactor(10, dt);

        // Smooth color & emissive transition + BFS tension chaining flash
        eo.material.color.copy(this.shared.colEdgeIdle).lerp(this.shared.colEdgeSpine, eo.spineBlend);
        eo.material.emissive.copy(this.shared.colEdgeIdleEmissive).lerp(this.shared.colEdgeSpineEmissive, eo.spineBlend);

        const isLifted = this.liftStage !== 'heap' && this.pinchedId !== null;
        if (isLifted && this.bfsPostFade > 0.02 && this.bfsActivated[eo.u] && this.bfsActivated[eo.v]) {
          const edgePulse = Math.max(this.bfsPulse[eo.u] || 0, this.bfsPulse[eo.v] || 0) * this.bfsPostFade;
          if (edgePulse > 0.01) {
            eo.material.color.lerp(this.shared.colBfsEdge, Math.min(1, edgePulse * 1.1));
            eo.material.emissive.lerp(this.shared.colBfsEdgeEmissive, Math.min(1, edgePulse * 1.1));
          }
        }

        radius = this.cordRadiusBase + (this.cordRadiusSpine - this.cordRadiusBase) * eo.spineBlend;
      }

      // Evaluate 3-segment uniform Catmull-Rom spline into scratch buffers
      const pts = this._splinePts;
      const tan = this._splineTan;

      // Phantom endpoints for smooth natural tangents at knots
      const sx = 2 * p0.x - p1.x;
      const sy = 2 * p0.y - p1.y;
      const sz = 2 * p0.z - p1.z;
      const ex = 2 * p3.x - p2.x;
      const ey = 2 * p3.y - p2.y;
      const ez = 2 * p3.z - p2.z;

      const ctrlX = [sx, p0.x, p1.x, p2.x, p3.x, ex];
      const ctrlY = [sy, p0.y, p1.y, p2.y, p3.y, ey];
      const ctrlZ = [sz, p0.z, p1.z, p2.z, p3.z, ez];

      for (let s = 0; s <= CURVE_STEPS; s++) {
        const globalT = (s / CURVE_STEPS) * 3.0;
        const seg = Math.min(2, Math.floor(globalT));
        const t = globalT - seg;
        const t2 = t * t;
        const t3 = t2 * t;

        const i0 = seg;
        const i1 = seg + 1;
        const i2 = seg + 2;
        const i3 = seg + 3;

        const w0 = -0.5 * t3 + t2 - 0.5 * t;
        const w1 = 1.5 * t3 - 2.5 * t2 + 1.0;
        const w2 = -1.5 * t3 + 2.0 * t2 + 0.5 * t;
        const w3 = 0.5 * t3 - 0.5 * t2;

        const dw0 = -1.5 * t2 + 2.0 * t - 0.5;
        const dw1 = 4.5 * t2 - 5.0 * t;
        const dw2 = -4.5 * t2 + 4.0 * t + 0.5;
        const dw3 = 1.5 * t2 - t;

        const o = s * 3;
        pts[o] = ctrlX[i0] * w0 + ctrlX[i1] * w1 + ctrlX[i2] * w2 + ctrlX[i3] * w3;
        pts[o + 1] = ctrlY[i0] * w0 + ctrlY[i1] * w1 + ctrlY[i2] * w2 + ctrlY[i3] * w3;
        pts[o + 2] = ctrlZ[i0] * w0 + ctrlZ[i1] * w1 + ctrlZ[i2] * w2 + ctrlZ[i3] * w3;

        let tx = ctrlX[i0] * dw0 + ctrlX[i1] * dw1 + ctrlX[i2] * dw2 + ctrlX[i3] * dw3;
        let ty = ctrlY[i0] * dw0 + ctrlY[i1] * dw1 + ctrlY[i2] * dw2 + ctrlY[i3] * dw3;
        let tz = ctrlZ[i0] * dw0 + ctrlZ[i1] * dw1 + ctrlZ[i2] * dw2 + ctrlZ[i3] * dw3;
        const tLen = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1;
        tan[o] = tx / tLen;
        tan[o + 1] = ty / tLen;
        tan[o + 2] = tz / tLen;
      }

      // Build twist-free Parallel Transport rings
      const posArr = eo.posAttr.array;
      const normArr = eo.normAttr.array;

      let nx, ny, nz;
      {
        const tx = tan[0], ty = tan[1], tz = tan[2];
        const ax = Math.abs(ty) < 0.9 ? 0 : 1;
        const ay = Math.abs(ty) < 0.9 ? 1 : 0;
        const az = 0;
        // N = normalize(cross(T, A))
        nx = ty * az - tz * ay;
        ny = tz * ax - tx * az;
        nz = tx * ay - ty * ax;
        const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        nx /= len;
        ny /= len;
        nz /= len;
      }

      const stride = RADIAL_SEGS + 1;
      for (let s = 0; s <= CURVE_STEPS; s++) {
        const o = s * 3;
        const cx = pts[o], cy = pts[o + 1], cz = pts[o + 2];
        const tx = tan[o], ty = tan[o + 1], tz = tan[o + 2];

        if (s > 0) {
          // Parallel transport N orthogonal to T
          const dot = nx * tx + ny * ty + nz * tz;
          nx -= tx * dot;
          ny -= ty * dot;
          nz -= tz * dot;
          const nLen = Math.sqrt(nx * nx + ny * ny + nz * nz);
          if (nLen > 1e-5) {
            nx /= nLen;
            ny /= nLen;
            nz /= nLen;
          }
        }

        // B = cross(T, N)
        const bx = ty * nz - tz * ny;
        const by = tz * nx - tx * nz;
        const bz = tx * ny - ty * nx;

        for (let j = 0; j <= RADIAL_SEGS; j++) {
          const ang = (j / RADIAL_SEGS) * Math.PI * 2;
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);

          const rx = nx * ca + bx * sa;
          const ry = ny * ca + by * sa;
          const rz = nz * ca + bz * sa;

          const vIdx = (s * stride + j) * 3;
          normArr[vIdx] = rx;
          normArr[vIdx + 1] = ry;
          normArr[vIdx + 2] = rz;

          posArr[vIdx] = cx + rx * radius;
          posArr[vIdx + 1] = Math.max(0.015, cy + ry * radius);
          posArr[vIdx + 2] = cz + rz * radius;
        }
      }

      eo.posAttr.needsUpdate = true;
      eo.normAttr.needsUpdate = true;
    }

    updateKnotsAndStage(dt) {
      const camPos = this.camera.position;
      const R = this.knotRadius;
      const colorAlpha = dampFactor(11, dt);
      const isOnion = this.vizMode === 'onion';
      const isLifted = !isOnion && this.liftStage !== 'heap' && this.pinchedId !== null;

      for (let i = 0; i < this.n; i++) {
        const k = this.knots[i];
        const ko = this.knotObjects[i];
        if (!ko) continue;

        ko.group.position.set(k.x, k.y, k.z);

        const isHovered = i === this.hoveredKnotId;
        let isPinched = false;
        let isLowest = false;
        let isCenter = false;
        let showPulseRing = false;
        let bfsWaveFlash = 0;

        let targetColor = this.shared.colIdle;
        let targetEmissive = this.shared.colIdleEmissive;
        let useDarkText = false;
        let targetScale = isHovered ? 1.18 : 1.0;

        if (isOnion) {
          const isPeeled = Boolean(this.onionPeeled[i]);
          const isFrontier = !isPeeled && this.onionFrontier.has(i);
          const onionDone = this.onionCenterNodes.size > 0;
          isCenter = this.onionCenterNodes.has(i);
          const showDiam = onionDone && (this.highlightSpine || this.hasExplicitPath) && this.diamNodes.has(i);

          if (isCenter) {
            targetColor = this.shared.colSpine;
            targetEmissive = this.shared.colSpineEmissive;
            useDarkText = true;
            targetScale = isHovered ? 1.22 : 1.15;
          } else if (isFrontier) {
            targetColor = this.shared.colPinched;
            targetEmissive = this.shared.colPinchedEmissive;
            useDarkText = true;
            showPulseRing = true;
            targetScale = isHovered ? 1.2 : 1.08;
          } else if (isPeeled) {
            targetColor = showDiam ? this.shared.colLowest : this.shared.colOnionPeeled;
            targetEmissive = showDiam ? this.shared.colLowestEmissive : this.shared.colOnionPeeledEmissive;
            targetScale = isHovered ? 1.05 : 0.84;
          } else {
            targetColor = this.shared.colOnionCore;
            targetEmissive = this.shared.colOnionCoreEmissive;
          }
        } else {
          isPinched = isLifted && i === this.pinchedId;
          isLowest = isLifted && i === this.lowestId && !isPinched;
          showPulseRing = isLowest;
          const isSpine = this.highlightSpine && this.diamNodes.has(i);
          isCenter = this.highlightSpine && this.centerNodes.has(i);

          if (isLifted && this.bfsPulse[i] > 0) {
            this.bfsPulse[i] = Math.max(0, this.bfsPulse[i] - dt * 0.95);
          }
          const bfsActive = isLifted && this.bfsActivated[i] && this.bfsPostFade > 0.02;
          bfsWaveFlash = isLifted ? (this.bfsPulse[i] || 0) : 0;
          const bfsWaveVisible = isLifted && (!this.bfsActivated[i] ? false : this.bfsPostFade > 0.02);

          if (isPinched) {
            targetColor = this.shared.colPinched;
            targetEmissive = this.shared.colPinchedEmissive;
            useDarkText = true;
          } else if (bfsActive && bfsWaveFlash > 0.18) {
            targetColor = this.shared.colBfsFrontier;
            targetEmissive = this.shared.colBfsFrontierEmissive;
            useDarkText = true;
          } else if (isSpine && (!isLifted || this.bfsActivated[i] || this.bfsPostFade <= 0.05)) {
            targetColor = this.shared.colSpine;
            targetEmissive = this.shared.colSpineEmissive;
            useDarkText = true;
          } else if (bfsWaveVisible && this.bfsPostFade > 0.18) {
            targetColor = this.shared.colBfsNode;
            targetEmissive = this.shared.colBfsNodeEmissive;
          } else if (isLowest) {
            targetColor = this.shared.colLowest;
            targetEmissive = this.shared.colLowestEmissive;
          }

          const bfsPop = bfsWaveFlash * 0.14;
          targetScale = (isHovered ? 1.18 : isPinched ? 1.12 : 1.0) + bfsPop;
        }

        ko.sphereMat.color.lerp(targetColor, colorAlpha);
        ko.sphereMat.emissive.lerp(targetEmissive, colorAlpha);

        const wantTex = useDarkText ? ko.texPair.dark : ko.texPair.light;
        if (ko.labelMat.map !== wantTex) {
          ko.labelMat.map = wantTex;
          ko.labelMat.needsUpdate = true;
        }

        ko.visualScale += (targetScale - ko.visualScale) * dampFactor(14, dt);
        ko.sphere.scale.setScalar(R * ko.visualScale);
        ko.collar.scale.setScalar(R * ko.visualScale);

        // Offset number label toward camera so it never clips into the 3D sphere
        let dx = camPos.x - k.x;
        let dy = camPos.y - k.y;
        let dz = camPos.z - k.z;
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
        dx /= dist;
        dy /= dist;
        dz /= dist;
        const offset = R * ko.visualScale * 1.24;
        ko.labelSprite.position.set(dx * offset, dy * offset, dz * offset);

        // Smooth center node orbital ring
        ko.centerBlend += ((isCenter ? 1 : 0) - ko.centerBlend) * dampFactor(10, dt);
        if (ko.centerBlend > 0.01) {
          ko.centerRing.visible = true;
          ko.centerRing.scale.setScalar(R * ko.visualScale * ko.centerBlend);
          ko.centerRing.rotation.x = Math.PI * 0.35 + Math.sin(this.elapsedTime * 1.2 + i) * 0.25;
          ko.centerRing.rotation.y = this.elapsedTime * 0.9 + i;
          ko.centerMat.opacity = ko.centerBlend * 0.9;
        } else {
          ko.centerRing.visible = false;
        }

        // Smooth beacon ring (lowest knot in lift mode, or peel frontier in onion mode) & badge
        ko.lowestBlend += ((showPulseRing ? 1 : 0) - ko.lowestBlend) * dampFactor(10, dt);
        if (ko.lowestBlend > 0.01) {
          const pulse = 1.0 + Math.sin(this.elapsedTime * 4.2) * 0.1;
          ko.lowestRing.visible = true;
          ko.lowestRing.scale.setScalar(R * ko.visualScale * ko.lowestBlend * pulse);
          ko.lowestRing.rotation.x = isOnion ? Math.PI * 0.38 : Math.PI * 0.5;
          if (isOnion) {
            ko.lowestRing.lookAt(camPos);
          }
          ko.lowestMat.opacity = ko.lowestBlend * (0.65 + Math.sin(this.elapsedTime * 4.2) * 0.25);

          if (!isOnion && isLowest) {
            ko.lowestBadge.visible = true;
            ko.lowestBadgeMat.opacity = ko.lowestBlend;
            ko.lowestBadge.position.set(0, -R * 2.05, 0);
          } else {
            ko.lowestBadge.visible = false;
          }
        } else {
          ko.lowestRing.visible = false;
          ko.lowestBadge.visible = false;
        }

        // Hover ring
        ko.hoverBlend += ((isHovered ? 1 : 0) - ko.hoverBlend) * dampFactor(16, dt);
        if (ko.hoverBlend > 0.01) {
          ko.hoverRing.visible = true;
          ko.hoverRing.scale.setScalar(R * ko.visualScale);
          ko.hoverRing.lookAt(camPos);
          ko.hoverMat.opacity = ko.hoverBlend * 0.72;
        } else {
          ko.hoverRing.visible = false;
        }

        // Expanding BFS pickup wave ring when knot gets chained up
        if (bfsWaveFlash > 0.02) {
          const expand = 1.0 + (1.0 - bfsWaveFlash) * 1.35;
          ko.bfsRing.visible = true;
          ko.bfsRing.scale.setScalar(R * ko.visualScale * expand);
          ko.bfsRing.lookAt(camPos);
          ko.bfsMat.opacity = bfsWaveFlash * 0.85;
        } else {
          ko.bfsRing.visible = false;
        }
      }

      // Pinch assembly & plumb reference line
      this.pinchBlend += ((isLifted ? 1 : 0) - this.pinchBlend) * dampFactor(10, dt);
      if (this.pinchBlend > 0.01 && this.pinchedId !== null) {
        const pk = this.knots[this.pinchedId];
        this.pinchAssembly.visible = true;
        this.pinchAssembly.position.set(pk.x, pk.y, pk.z);
        this.pinchAssembly.scale.setScalar(this.pinchBlend);
        this.pinchLight.intensity = 0.85 * this.pinchBlend;

        const pAttr = this.plumbLine.geometry.getAttribute('position');
        pAttr.setXYZ(0, pk.x, 0.02, pk.z);
        pAttr.setXYZ(1, pk.x, Math.max(0.1, pk.y - R), pk.z);
        pAttr.needsUpdate = true;
        this.plumbLine.computeLineDistances();
        this.plumbLine.material.opacity = 0.34 * this.pinchBlend;
        this.plumbLine.visible = true;

        this.plumbReticle.position.set(pk.x, 0.018, pk.z);
        this.plumbReticle.material.opacity = 0.35 * this.pinchBlend;
        this.plumbReticle.visible = true;
      } else {
        this.pinchAssembly.visible = false;
        this.pinchLight.intensity = 0;
        this.plumbLine.visible = false;
        this.plumbReticle.visible = false;
      }
    }

    updateSpinePulses(dt) {
      const showPaths =
        this.vizMode === 'onion'
          ? this.onionCenterNodes.size > 0 && (this.highlightSpine || this.hasExplicitPath)
          : this.highlightSpine;
      const targetVis = showPaths && this.diamPaths.length > 0 ? 1 : 0;
      this.spineGlobalBlend += (targetVis - this.spineGlobalBlend) * dampFactor(8, dt);

      if (this.spineGlobalBlend < 0.02 || this.diamPaths.length === 0) {
        for (const p of this.pulseObjects) p.orb.visible = false;
        return;
      }

      const maxPaths = Math.min(this.diamPaths.length, 6);
      const orbsPerPath = Math.max(1, Math.floor(MAX_PULSE_ORBS / maxPaths));
      let orbIdx = 0;

      for (let pi = 0; pi < maxPaths; pi++) {
        const path = this.diamPaths[pi];
        if (!path || path.length < 2) continue;
        const segCount = path.length - 1;

        for (let oi = 0; oi < orbsPerPath && orbIdx < MAX_PULSE_ORBS; oi++) {
          const po = this.pulseObjects[orbIdx++];
          // Continuous ping-pong / forward travel along the diameter path
          const speed = 0.24;
          const phase = (this.elapsedTime * speed + oi / orbsPerPath + pi * 0.17) % 1;
          const posOnPath = phase * segCount;
          const edgeStep = Math.min(segCount - 1, Math.floor(posOnPath));
          const localT = posOnPath - edgeStep;

          const a = this.knots[path[edgeStep]];
          const b = this.knots[path[edgeStep + 1]];
          if (!a || !b) {
            po.orb.visible = false;
            continue;
          }

          // Interpolate through edge's interior sub-particles if available for exact curve tracking
          const chain = this.findEdgeChain(path[edgeStep], path[edgeStep + 1]);
          if (chain) {
            const forward = chain.u === path[edgeStep];
            const c0 = forward ? a : b;
            const c1 = forward ? chain.sub[0] : chain.sub[1];
            const c2 = forward ? chain.sub[1] : chain.sub[0];
            const c3 = forward ? b : a;
            const subT = localT * 3;
            let pStart, pEnd, f;
            if (subT < 1) {
              pStart = c0; pEnd = c1; f = subT;
            } else if (subT < 2) {
              pStart = c1; pEnd = c2; f = subT - 1;
            } else {
              pStart = c2; pEnd = c3; f = subT - 2;
            }
            po.orb.position.set(
              pStart.x + (pEnd.x - pStart.x) * f,
              pStart.y + (pEnd.y - pStart.y) * f,
              pStart.z + (pEnd.z - pStart.z) * f
            );
          } else {
            po.orb.position.set(
              a.x + (b.x - a.x) * localT,
              a.y + (b.y - a.y) * localT,
              a.z + (b.z - a.z) * localT
            );
          }

          const edgeFade = Math.sin(phase * Math.PI);
          po.orb.visible = true;
          po.coreMat.opacity = 0.9 * this.spineGlobalBlend * edgeFade;
          po.haloMat.opacity = 0.65 * this.spineGlobalBlend * edgeFade;
        }
      }

      while (orbIdx < MAX_PULSE_ORBS) {
        this.pulseObjects[orbIdx++].orb.visible = false;
      }
    }

    findEdgeChain(u, v) {
      for (let i = 0; i < this.edgeChains.length; i++) {
        const c = this.edgeChains[i];
        if ((c.u === u && c.v === v) || (c.u === v && c.v === u)) {
          return c;
        }
      }
      return null;
    }

    updateDust(dt) {
      if (!this.dustPoints) return;
      const attr = this.dustPoints.geometry.getAttribute('position');
      const arr = attr.array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i + 1] += dt * 0.18;
        arr[i] += Math.sin(this.elapsedTime * 0.4 + i) * dt * 0.06;
        if (arr[i + 1] > 23) arr[i + 1] = 0.5;
      }
      attr.needsUpdate = true;
    }

    syncVisualsImmediate() {
      if (!this.ready) return;
      this.updateCamera(1);
      for (let i = 0; i < this.edgeObjects.length; i++) {
        this.updateCurvedTube(this.edgeObjects[i], 0.016);
      }
      this.updateKnotsAndStage(0.016);
    }

    render(now) {
      if (!this.ready) return;

      const tNow = typeof now === 'number' ? now : performance.now();
      if (!this.lastTime) this.lastTime = tNow;
      let dt = (tNow - this.lastTime) * 0.001;
      this.lastTime = tNow;
      if (dt < 0 || dt > 0.05) dt = 0.016;

      this.elapsedTime += dt;
      this.accumulator += dt;

      let steps = 0;
      while (this.accumulator >= FIXED_DT && steps < 6) {
        this.stepPhysicsSubstep(FIXED_DT);
        this.accumulator -= FIXED_DT;
        steps++;
      }

      this.updateCamera(dt);

      for (let i = 0; i < this.edgeObjects.length; i++) {
        this.updateCurvedTube(this.edgeObjects[i], dt);
      }
      this.updateKnotsAndStage(dt);
      this.updateSpinePulses(dt);
      this.updateDust(dt);

      this.renderer.render(this.scene, this.camera);
    }

    resize() {
      if (!this.ready) return;
      const w = Math.max(1, this.canvasWrap.clientWidth || 800);
      const h = Math.max(1, this.canvasWrap.clientHeight || 600);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h, false);
    }

    pickKnot(clientX, clientY) {
      if (!this.ready || this.n === 0) return null;
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;

      const ndc = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      this.raycaster.setFromCamera(ndc, this.camera);

      const ray = this.raycaster.ray;
      const hitRadius = this.knotRadius * 1.55;
      const hitR2 = hitRadius * hitRadius;
      let best = null;
      let bestCamDist = Infinity;
      const p = new THREE.Vector3();

      for (let i = 0; i < this.n; i++) {
        const k = this.knots[i];
        p.set(k.x, k.y, k.z);
        if (ray.distanceSqToPoint(p) <= hitR2) {
          const camDist = p.distanceToSquared(this.camera.position);
          if (camDist < bestCamDist) {
            bestCamDist = camDist;
            best = k;
          }
        }
      }
      return best;
    }

    projectPointerToDragPlane(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      this.raycaster.setFromCamera(ndc, this.camera);
      const hitPoint = new THREE.Vector3();
      if (this.raycaster.ray.intersectPlane(this.dragPlane, hitPoint)) {
        const horizR = Math.sqrt(hitPoint.x * hitPoint.x + hitPoint.z * hitPoint.z);
        if (horizR > 26) {
          const s = 26 / horizR;
          hitPoint.x *= s;
          hitPoint.z *= s;
        }
        hitPoint.y = Math.max(this.knotRadius, Math.min(this.liftHeight + 6, hitPoint.y));
        return hitPoint;
      }
      return null;
    }

    onPointerDown(e) {
      this.downPos = { x: e.clientX, y: e.clientY };
      this.lastPointer = { x: e.clientX, y: e.clientY };
      this.moved = false;

      if (e.button === 2 || e.shiftKey) {
        this.panning = true;
        return;
      }

      const hit = this.pickKnot(e.clientX, e.clientY);
      if (hit) {
        this.draggingKnot = hit;
        this.dragTarget = { x: hit.x, y: hit.y, z: hit.z };

        // Dragging plane faces camera and passes through knot
        if (this.camera) {
          const camDir = new THREE.Vector3();
          this.camera.getWorldDirection(camDir);
          this.dragPlane.setFromNormalAndCoplanarPoint(
            camDir.negate(),
            new THREE.Vector3(hit.x, hit.y, hit.z)
          );
        }

        if (this.vizMode === 'lift' && (this.liftStage === 'heap' || hit.id !== this.pinchedId)) {
          const nextStage = hit.id === this.lowestId && this.liftStage === 'lift1' ? 'lift2' : 'lift1';
          this.liftByKnot(hit.id, nextStage);
        }
      } else {
        this.orbiting = true;
      }
    }

    onPointerMove(e) {
      const dx = e.clientX - this.lastPointer.x;
      const dy = e.clientY - this.lastPointer.y;
      this.lastPointer = { x: e.clientX, y: e.clientY };

      const totalDx = e.clientX - this.downPos.x;
      const totalDy = e.clientY - this.downPos.y;
      if (totalDx * totalDx + totalDy * totalDy > 16) this.moved = true;

      if (this.draggingKnot) {
        const pt = this.projectPointerToDragPlane(e.clientX, e.clientY);
        if (pt) {
          this.dragTarget = { x: pt.x, y: pt.y, z: pt.z };
        }
      } else if (this.panning) {
        this.panBy(dx, dy);
      } else if (this.orbiting) {
        this.camTarget.yaw -= dx * 0.0075;
        this.camTarget.pitch = Math.max(-0.22, Math.min(1.38, this.camTarget.pitch + dy * 0.0075));
      } else {
        const hit = this.pickKnot(e.clientX, e.clientY);
        const nextHover = hit ? hit.id : null;
        if (nextHover !== this.hoveredKnotId) {
          this.hoveredKnotId = nextHover;
          this.canvas.classList.toggle('is-hovering-knot', nextHover !== null);
        }
      }
    }

    onPointerUp() {
      this.draggingKnot = null;
      this.orbiting = false;
      this.panning = false;
    }

    onWheel(e) {
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      this.zoomBy(factor);
    }
  }

  window.String3DSimulation = String3DSimulation;
})();
