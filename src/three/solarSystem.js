import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export function initSolarSystem(canvas, planets, { onSelectPlanet, onHoverPlanet }) {
  if (!canvas) return null;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 180);
  const defaultCamPos = new THREE.Vector3(0, 12.5, 19.5);
  camera.position.copy(defaultCamPos);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.minDistance = 4.2;
  controls.maxDistance = 30;
  controls.maxPolarAngle = Math.PI * 0.48;

  // Ambient + Central Bioluminescent Sun Light
  scene.add(new THREE.AmbientLight(0x304a68, 1.4));
  const sunLight = new THREE.PointLight(0x7efce8, 5, 55, 1.2);
  scene.add(sunLight);

  // Central Star (EYEBOT-SOL)
  const sunGroup = new THREE.Group();
  const sunCore = new THREE.Mesh(
    new THREE.SphereGeometry(1.45, 32, 32),
    new THREE.MeshBasicMaterial({ color: 0x7efce8 })
  );
  const sunHalo = new THREE.Mesh(
    new THREE.SphereGeometry(1.85, 24, 24),
    new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.22 })
  );
  const sunRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.15, 0.03, 10, 64),
    new THREE.MeshBasicMaterial({ color: 0xc44dff, transparent: true, opacity: 0.65 })
  );
  sunRing.rotation.x = Math.PI * 0.45;
  sunGroup.add(sunCore, sunHalo, sunRing);
  scene.add(sunGroup);

  // Starfield background
  const starGeo = new THREE.BufferGeometry();
  const starPositions = new Float32Array(700 * 3);
  for (let i = 0; i < 700; i++) {
    const r = 24 + Math.random() * 45;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    starPositions[i * 3] = r * Math.sin(ph) * Math.cos(th);
    starPositions[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th);
    starPositions[i * 3 + 2] = r * Math.cos(ph);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0x8ef9e0, size: 0.14, transparent: true, opacity: 0.7 })));

  // Build Orbiting Planets
  const planetEntries = [];
  const pickTargets = [];

  planets.forEach((p, idx) => {
    // Orbit line
    const orbitCurve = new THREE.EllipseCurve(0, 0, p.orbitRadius, p.orbitRadius, 0, Math.PI * 2, false, 0);
    const pts = orbitCurve.getPoints(96).map((pt) => new THREE.Vector3(pt.x, 0, pt.y));
    const orbitLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: p.colorHex, transparent: true, opacity: 0.35 })
    );
    scene.add(orbitLine);

    const holder = new THREE.Group();
    scene.add(holder);

    // Stylized planet geometry with organic bumpiness
    const pGeo = new THREE.IcosahedronGeometry(p.planetRadius, 3);
    const pPos = pGeo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pPos.count; i++) {
      v.fromBufferAttribute(pPos, i);
      const bump = 1 + Math.sin(v.x * 4 + idx) * Math.cos(v.y * 4) * 0.08;
      v.multiplyScalar(bump);
      pPos.setXYZ(i, v.x, v.y, v.z);
    }
    pGeo.computeVertexNormals();

    const pMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(p.colorHex),
      emissive: new THREE.Color(p.secondaryHex),
      emissiveIntensity: 0.28,
      roughness: 0.55,
      metalness: 0.18,
      flatShading: true,
    });
    const mesh = new THREE.Mesh(pGeo, pMat);
    mesh.userData.planetId = p.id;
    holder.add(mesh);
    pickTargets.push(mesh);

    // Invisible slightly larger hit sphere for effortless clicking
    const hitSphere = new THREE.Mesh(
      new THREE.SphereGeometry(p.planetRadius * 1.45, 12, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitSphere.userData.planetId = p.id;
    holder.add(hitSphere);
    pickTargets.push(hitSphere);

    // Selection reticle ring around planet
    const selRing = new THREE.Mesh(
      new THREE.RingGeometry(p.planetRadius * 1.38, p.planetRadius * 1.52, 36),
      new THREE.MeshBasicMaterial({ color: 0x5ef5c8, side: THREE.DoubleSide, transparent: true, opacity: 0 })
    );
    selRing.rotation.x = Math.PI / 2;
    holder.add(selRing);

    if (p.hasRing) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(p.planetRadius * 1.55, 0.045, 8, 48),
        new THREE.MeshBasicMaterial({ color: p.secondaryHex, transparent: true, opacity: 0.72 })
      );
      ring.rotation.x = Math.PI * 0.42;
      ring.rotation.y = 0.3;
      holder.add(ring);
    }

    planetEntries.push({
      data: p,
      holder,
      mesh,
      selRing,
      angle: idx * 1.65 + 0.5,
    });
  });

  // Raycasting for hover & click
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let selectedId = planets[0]?.id ?? null;
  let followSelected = false;
  let pointerDownPos = { x: 0, y: 0 };

  function updatePointer(e) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    return rect;
  }

  canvas.addEventListener('pointermove', (e) => {
    const rect = updatePointer(e);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(pickTargets, false);
    if (hits.length > 0) {
      const pid = hits[0].object.userData.planetId;
      const found = planets.find((p) => p.id === pid);
      canvas.style.cursor = 'pointer';
      onHoverPlanet?.(found, e.clientX - rect.left, e.clientY - rect.top);
    } else {
      canvas.style.cursor = 'grab';
      onHoverPlanet?.(null);
    }
  });

  canvas.addEventListener('pointerleave', () => onHoverPlanet?.(null));

  canvas.addEventListener('pointerdown', (e) => {
    pointerDownPos = { x: e.clientX, y: e.clientY };
  });

  canvas.addEventListener('pointerup', (e) => {
    const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    if (dist > 7) return; // User was orbiting, not clicking
    updatePointer(e);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(pickTargets, false);
    if (hits.length > 0) {
      const pid = hits[0].object.userData.planetId;
      focusPlanet(pid);
      onSelectPlanet?.(pid);
    }
  });

  function focusPlanet(planetId) {
    selectedId = planetId;
    followSelected = true;
    planetEntries.forEach((entry) => {
      entry.selRing.material.opacity = entry.data.id === planetId ? 0.92 : 0;
    });
  }

  function resetView() {
    followSelected = false;
    controls.target.set(0, 0, 0);
    camera.position.copy(defaultCamPos);
  }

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

  const desiredTarget = new THREE.Vector3();
  const desiredCam = new THREE.Vector3();
  const clock = new THREE.Clock();

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    sunCore.rotation.y = t * 0.2;
    sunRing.rotation.z = t * 0.4;

    planetEntries.forEach((entry) => {
      const speedMult = followSelected && entry.data.id === selectedId ? 0.25 : 1;
      entry.angle += entry.data.orbitSpeed * dt * speedMult;
      entry.holder.position.set(
        Math.cos(entry.angle) * entry.data.orbitRadius,
        Math.sin(t * 0.8 + entry.angle) * 0.18,
        Math.sin(entry.angle) * entry.data.orbitRadius
      );
      entry.mesh.rotation.y += dt * 0.55;

      if (followSelected && entry.data.id === selectedId) {
        desiredTarget.copy(entry.holder.position);
        controls.target.lerp(desiredTarget, 0.08);
        const dir = entry.holder.position.clone().normalize();
        desiredCam.copy(entry.holder.position).addScaledVector(dir, 4.2).add(new THREE.Vector3(0, 2.2, 0));
        camera.position.lerp(desiredCam, 0.05);
      }
    });

    controls.update();
    renderer.render(scene, camera);
  }
  animate();

  return { focusPlanet, resetView, resize };
}
