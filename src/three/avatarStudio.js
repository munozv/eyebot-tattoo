import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { BODY_ZONES } from '../data/catalog.js';

// Removes pure-black background from flash images so neon colors float cleanly on the 3D chrome mannequin
function createTransparentFlashTexture(imageSrc) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const size = 512;
      const off = document.createElement('canvas');
      off.width = size;
      off.height = size;
      const ctx = off.getContext('2d');
      ctx.drawImage(img, 0, 0, size, size);

      try {
        const imgData = ctx.getImageData(0, 0, size, size);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i];
          const g = d[i + 1];
          const b = d[i + 2];
          const lum = Math.max(r, g, b);
          if (lum < 26) {
            d[i + 3] = 0;
          } else if (lum < 58) {
            d[i + 3] = Math.round(((lum - 26) / 32) * 255);
          }
        }
        ctx.putImageData(imgData, 0, 0);
      } catch {
        // Fallback if tainted
      }

      const tex = new THREE.CanvasTexture(off);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      resolve(tex);
    };
    img.onerror = () => resolve(null);
    img.src = imageSrc;
  });
}

// Curved cylindrical patch geometry so tattoos hug arms/torso naturally in 3D
function createCurvedDecalGeometry(width, height, radius) {
  const segX = 20;
  const segY = 12;
  const geo = new THREE.PlaneGeometry(width, height, segX, segY);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const theta = x / radius;
    const nx = Math.sin(theta) * radius;
    const nz = Math.cos(theta) * radius - radius;
    pos.setXYZ(i, nx, pos.getY(i), nz);
  }
  geo.computeVertexNormals();
  return geo;
}

export function initAvatarStudio(canvas) {
  if (!canvas) return null;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 60);
  camera.position.set(1.55, 0.25, 1.45);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.minDistance = 0.85;
  controls.maxDistance = 3.6;
  controls.target.set(0.62, 0.12, 0.06);

  // Studio Lighting matching Chloé's Instagram 3D mannequin reel (purple + warm yellow + cyan)
  scene.add(new THREE.AmbientLight(0x3a3260, 1.4));

  const purpleLight = new THREE.PointLight(0xb24dff, 8, 12);
  purpleLight.position.set(-2.2, 1.5, 1.8);
  scene.add(purpleLight);

  const goldLight = new THREE.PointLight(0xffd24d, 6.5, 12);
  goldLight.position.set(2.2, 1.2, 1.4);
  scene.add(goldLight);

  const cyanRim = new THREE.PointLight(0x00f0ff, 5.5, 12);
  cyanRim.position.set(0, 1.8, -2.4);
  scene.add(cyanRim);

  const fillLight = new THREE.DirectionalLight(0xffffff, 1.0);
  fillLight.position.set(0, 3, 2);
  scene.add(fillLight);

  // Mannequin Material Presets
  const materials = {
    chrome: new THREE.MeshStandardMaterial({
      color: 0xd6dcf0,
      metalness: 0.92,
      roughness: 0.18,
      flatShading: true,
    }),
    hologram: new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x0a3b52,
      emissiveIntensity: 0.7,
      metalness: 0.4,
      roughness: 0.25,
      wireframe: false,
      transparent: true,
      opacity: 0.78,
      flatShading: true,
    }),
    matte: new THREE.MeshStandardMaterial({
      color: 0xd8b29b,
      metalness: 0.06,
      roughness: 0.78,
      flatShading: false,
    }),
  };

  // Stylized Low-Poly Human Bust & Upper Body Mannequin
  const mannequinGroup = new THREE.Group();
  scene.add(mannequinGroup);
  const bodyMeshes = [];

  const addPart = (geo, pos, rot = [0, 0, 0], scale = [1, 1, 1]) => {
    const m = new THREE.Mesh(geo, materials.chrome);
    m.position.set(...pos);
    m.rotation.set(...rot);
    m.scale.set(...scale);
    mannequinGroup.add(m);
    bodyMeshes.push(m);
    return m;
  };

  // Head & Neck
  addPart(new THREE.IcosahedronGeometry(0.21, 2), [0, 1.42, 0.02], [0, 0, 0], [0.88, 1.12, 0.94]);
  addPart(new THREE.CylinderGeometry(0.095, 0.115, 0.22, 10), [0, 1.14, 0]);

  // Upper Torso / Chest
  addPart(new THREE.CylinderGeometry(0.35, 0.26, 0.56, 12), [0, 0.72, 0], [0, 0, 0], [1.08, 1, 0.76]);
  // Lower Torso / Waist
  addPart(new THREE.CylinderGeometry(0.25, 0.29, 0.44, 12), [0, 0.24, 0], [0, 0, 0], [1.05, 1, 0.74]);
  // Hips / Base Bust Cut
  addPart(new THREE.CylinderGeometry(0.29, 0.24, 0.22, 12), [0, -0.08, 0], [0, 0, 0], [1.08, 1, 0.78]);

  // Shoulders
  addPart(new THREE.IcosahedronGeometry(0.145, 2), [0.44, 0.9, 0]);
  addPart(new THREE.IcosahedronGeometry(0.145, 2), [-0.44, 0.9, 0]);

  // Right Arm (Upper + Forearm)
  addPart(new THREE.CylinderGeometry(0.105, 0.09, 0.48, 10), [0.54, 0.6, 0.02], [0, 0, 0.18]);
  addPart(new THREE.IcosahedronGeometry(0.085, 1), [0.6, 0.35, 0.04]);
  addPart(new THREE.CylinderGeometry(0.088, 0.068, 0.48, 10), [0.64, 0.1, 0.07], [0.1, 0, 0.06]);

  // Left Arm (Upper + Forearm)
  addPart(new THREE.CylinderGeometry(0.105, 0.09, 0.48, 10), [-0.54, 0.6, 0.02], [0, 0, -0.18]);
  addPart(new THREE.IcosahedronGeometry(0.085, 1), [-0.6, 0.35, 0.04]);
  addPart(new THREE.CylinderGeometry(0.088, 0.068, 0.48, 10), [-0.64, 0.1, 0.07], [0.1, 0, -0.06]);

  // Glowing sci-fi holo-ring platform beneath bust
  const baseRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.75, 0.012, 8, 64),
    new THREE.MeshBasicMaterial({ color: 0x5ef5c8, transparent: true, opacity: 0.65 })
  );
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = -0.25;
  scene.add(baseRing);

  const gridHelper = new THREE.GridHelper(3.4, 16, 0x5ef5c8, 0x103044);
  gridHelper.position.y = -0.26;
  scene.add(gridHelper);

  // Curved Tattoo Decal Holder
  const decalHolder = new THREE.Group();
  mannequinGroup.add(decalHolder);

  const decalMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
  });

  let decalMesh = new THREE.Mesh(createCurvedDecalGeometry(0.28, 0.28, 0.14), decalMat);
  decalHolder.add(decalMesh);

  let activeZone = BODY_ZONES[0];
  let state = {
    scale: 1.0,
    posX: 0,
    posY: 0,
    rotDeg: 0,
    opacity: 0.95,
    autoSpin: false,
  };

  let targetCamPos = new THREE.Vector3(...activeZone.camPos);
  let targetLook = new THREE.Vector3(...activeZone.target);
  let lerpCamera = false;

  function applyTransform() {
    const [bx, by, bz] = activeZone.decalPos;
    const [rx, ry, rz] = activeZone.decalRot;

    decalHolder.position.set(bx, by, bz);
    decalHolder.rotation.set(rx, ry, rz);

    decalMesh.position.set(state.posX * 0.45, state.posY * 0.55, 0.014);
    decalMesh.rotation.set(0, 0, THREE.MathUtils.degToRad(state.rotDeg));
    decalMesh.scale.setScalar(state.scale);
    decalMat.opacity = state.opacity;
  }

  function setZone(zoneId) {
    const z = BODY_ZONES.find((item) => item.id === zoneId) || BODY_ZONES[0];
    activeZone = z;

    decalMesh.geometry.dispose();
    decalMesh.geometry = createCurvedDecalGeometry(0.28, 0.28, z.curveRadius);

    targetCamPos.set(...z.camPos);
    targetLook.set(...z.target);
    lerpCamera = true;
    applyTransform();
  }

  async function setFlashImage(src) {
    const tex = await createTransparentFlashTexture(src);
    if (tex) {
      if (decalMat.map) decalMat.map.dispose();
      decalMat.map = tex;
      decalMat.needsUpdate = true;
    }
  }

  function setTransform(partial) {
    state = { ...state, ...partial };
    applyTransform();
  }

  function setMaterial(matKey) {
    const mat = materials[matKey] || materials.chrome;
    bodyMeshes.forEach((m) => {
      m.material = mat;
    });
  }

  function setAutoSpin(val) {
    state.autoSpin = val;
  }

  function resetCamera() {
    state.posX = 0;
    state.posY = 0;
    state.rotDeg = 0;
    state.scale = 1.0;
    setZone(activeZone.id);
  }

  controls.addEventListener('start', () => {
    lerpCamera = false;
  });

  function resize() {
    const parent = canvas.parentElement;
    if (!parent) return;
    const w = parent.clientWidth;
    const h = parent.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize);

  setZone(BODY_ZONES[0].id);

  function animate() {
    requestAnimationFrame(animate);
    if (state.autoSpin) {
      mannequinGroup.rotation.y += 0.008;
    }
    if (lerpCamera) {
      camera.position.lerp(targetCamPos, 0.08);
      controls.target.lerp(targetLook, 0.08);
      if (camera.position.distanceTo(targetCamPos) < 0.02) lerpCamera = false;
    }
    controls.update();
    renderer.render(scene, camera);
  }
  animate();

  return { setZone, setFlashImage, setTransform, setMaterial, setAutoSpin, resetCamera, resize };
}
