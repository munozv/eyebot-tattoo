import * as THREE from 'three';

export function initHeroPlanet(canvas) {
  if (!canvas) return null;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 120);
  camera.position.set(0, 0.4, 7.6);

  // Lighting matching her sci-fi reel (cool cyan key + purple/orange accents)
  scene.add(new THREE.AmbientLight(0x284560, 1.3));

  const keyLight = new THREE.DirectionalLight(0x7efce8, 2.2);
  keyLight.position.set(5, 4, 5);
  scene.add(keyLight);

  const rimPurple = new THREE.PointLight(0xc44dff, 4.5, 18);
  rimPurple.position.set(-4.5, 2.2, -2.5);
  scene.add(rimPurple);

  const rimOrange = new THREE.PointLight(0xff6b1a, 3.2, 16);
  rimOrange.position.set(3.5, -3, 2);
  scene.add(rimOrange);

  // Planet container positioned slightly right so hero text stays legible on desktop
  const planetRoot = new THREE.Group();
  scene.add(planetRoot);

  // Organic displaced mossy alien planet core
  const geo = new THREE.IcosahedronGeometry(1.72, 4);
  const pos = geo.attributes.position;
  const colors = [];
  const v = new THREE.Vector3();
  const cMoss = new THREE.Color(0x4b6b4e);
  const cDark = new THREE.Color(0x1b2d2f);
  const cTeal = new THREE.Color(0x1f6270);

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n =
      Math.sin(v.x * 3.1) * Math.cos(v.y * 2.8) * Math.sin(v.z * 3.4) * 0.14 +
      Math.sin(v.x * 7.5 + v.z * 6.2) * 0.045;
    v.normalize().multiplyScalar(1.72 + n);
    pos.setXYZ(i, v.x, v.y, v.z);

    const col = cMoss.clone();
    if (n < -0.04) col.lerp(cDark, 0.72);
    else if (n > 0.06) col.lerp(cTeal, 0.5);
    colors.push(col.r, col.g, col.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const planetMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.84,
    metalness: 0.08,
    flatShading: true,
  });
  const planetMesh = new THREE.Mesh(geo, planetMat);
  planetRoot.add(planetMesh);

  // Stylized alien corals, anemones & glowing mushrooms sprouting from the surface
  const floraPalette = [0xff6b1a, 0x00f0ff, 0xff2e97, 0x9dff3b, 0xc44dff];
  const floraGroup = new THREE.Group();
  planetRoot.add(floraGroup);

  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const floraCount = 34;

  for (let i = 0; i < floraCount; i++) {
    const y = 1 - (i / (floraCount - 1)) * 2;
    const radiusAtY = Math.sqrt(1 - y * y);
    const theta = goldenAngle * i;
    const dir = new THREE.Vector3(Math.cos(theta) * radiusAtY, y, Math.sin(theta) * radiusAtY).normalize();

    const cluster = new THREE.Group();
    cluster.position.copy(dir).multiplyScalar(1.72);
    cluster.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);

    const color = floraPalette[i % floraPalette.length];
    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.45,
      roughness: 0.35,
      metalness: 0.1,
    });

    if (i % 3 === 0) {
      // Alien mushroom with glowing cap
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.055, 0.24, 6), mat);
      stem.position.y = 0.11;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), mat);
      cap.position.y = 0.22;
      cluster.add(stem, cap);
    } else if (i % 3 === 1) {
      // Coral tube cluster
      for (let t = 0; t < 3; t++) {
        const h = 0.16 + t * 0.07;
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.045, h, 7), mat);
        tube.position.set((t - 1) * 0.055, h * 0.48, (t % 2) * 0.04);
        tube.rotation.z = (t - 1) * 0.22;
        cluster.add(tube);
      }
    } else {
      // Glowing eye-stalk antenna
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.025, 0.28, 6), mat);
      stalk.position.y = 0.14;
      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(0.068, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: color, emissiveIntensity: 0.65, roughness: 0.2 })
      );
      eye.position.y = 0.29;
      cluster.add(stalk, eye);
    }

    floraGroup.add(cluster);
  }

  // Signature Eyebot glowing cyan planetary ring
  const ringGeo = new THREE.TorusGeometry(2.65, 0.042, 12, 96);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x5ef5c8,
    transparent: true,
    opacity: 0.78,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = Math.PI * 0.44;
  ring.rotation.y = -0.28;
  planetRoot.add(ring);

  // Subtle outer radar ring
  const outerRing = new THREE.Mesh(
    new THREE.TorusGeometry(3.05, 0.012, 8, 96),
    new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.32 })
  );
  outerRing.rotation.x = Math.PI * 0.44;
  outerRing.rotation.y = -0.28;
  planetRoot.add(outerRing);

  // Starfield particles
  const starCount = 1100;
  const starPos = new Float32Array(starCount * 3);
  const starCols = new Float32Array(starCount * 3);
  const paletteStars = [new THREE.Color(0x5ef5c8), new THREE.Color(0x00f0ff), new THREE.Color(0xc44dff), new THREE.Color(0xffffff)];

  for (let i = 0; i < starCount; i++) {
    const r = 10 + Math.random() * 28;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    starPos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th);
    starPos[i * 3 + 2] = r * Math.cos(ph);

    const sc = paletteStars[i % paletteStars.length];
    starCols[i * 3] = sc.r;
    starCols[i * 3 + 1] = sc.g;
    starCols[i * 3 + 2] = sc.b;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starCols, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ size: 0.085, vertexColors: true, transparent: true, opacity: 0.85 })
  );
  scene.add(stars);

  // Interactive drag & subtle parallax
  let isDragging = false;
  let prevX = 0;
  let prevY = 0;
  let velX = 0.003;
  let velY = 0;

  const onDown = (e) => {
    isDragging = true;
    prevX = e.clientX ?? e.touches?.[0]?.clientX ?? 0;
    prevY = e.clientY ?? e.touches?.[0]?.clientY ?? 0;
  };
  const onMove = (e) => {
    if (!isDragging) return;
    const x = e.clientX ?? e.touches?.[0]?.clientX ?? 0;
    const y = e.clientY ?? e.touches?.[0]?.clientY ?? 0;
    velX = (x - prevX) * 0.006;
    velY = (y - prevY) * 0.004;
    planetRoot.rotation.y += velX;
    planetRoot.rotation.x = THREE.MathUtils.clamp(planetRoot.rotation.x + velY, -0.75, 0.75);
    prevX = x;
    prevY = y;
  };
  const onUp = () => {
    isDragging = false;
  };

  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);

  function resize() {
    const parent = canvas.parentElement;
    if (!parent) return;
    const w = parent.clientWidth;
    const h = parent.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
    planetRoot.position.x = w > 920 ? 1.55 : 0;
    planetRoot.position.y = w > 920 ? 0.15 : -0.35;
  }

  resize();
  window.addEventListener('resize', resize);

  const clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    const t = clock.getElapsedTime();
    if (!isDragging) {
      planetRoot.rotation.y += 0.0032 + velX * 0.1;
      velX *= 0.94;
      planetRoot.position.y = (window.innerWidth > 920 ? 0.15 : -0.35) + Math.sin(t * 0.9) * 0.14;
    }
    ring.rotation.z = t * 0.12;
    stars.rotation.y = t * 0.018;
    renderer.render(scene, camera);
  }
  animate();

  return { resize };
}
