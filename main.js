import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const canvas = document.querySelector("#scene");
const loading = document.querySelector("#loading");
const openButton = document.querySelector("#open-button");
const closeLetter = document.querySelector("#close-letter");
const letter = document.querySelector("#letter");

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xf4e5e9, 11, 24);

const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0.15, 1.15, 10.8);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.enablePan = false;
controls.enableZoom = false;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.42;
controls.target.set(0, 0.75, 0);

scene.add(new THREE.HemisphereLight(0xfff7fa, 0x7d6970, 2.0));

const keyLight = new THREE.DirectionalLight(0xfff0e8, 3.2);
keyLight.position.set(-4, 7, 6);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
scene.add(keyLight);

const fillLight = new THREE.PointLight(0xf4b7ca, 85, 14);
fillLight.position.set(4, 2.5, 4);
scene.add(fillLight);

const rimLight = new THREE.PointLight(0xc6d9ff, 65, 12);
rimLight.position.set(-4, 3, -3);
scene.add(rimLight);

const bouquet = new THREE.Group();
scene.add(bouquet);

const petalMaterialPink = new THREE.MeshStandardMaterial({ color: 0xf1a9bd, roughness: 0.42, side: THREE.DoubleSide });
const petalMaterialLight = new THREE.MeshStandardMaterial({ color: 0xffe5e8, roughness: 0.43, side: THREE.DoubleSide });
const petalMaterialWhite = new THREE.MeshStandardMaterial({ color: 0xfff2e9, roughness: 0.48, side: THREE.DoubleSide });
const leafMaterial = new THREE.MeshStandardMaterial({ color: 0x587d61, roughness: 0.62, side: THREE.DoubleSide });
const stemMaterial = new THREE.MeshStandardMaterial({ color: 0x55765c, roughness: 0.75 });
const goldMaterial = new THREE.MeshStandardMaterial({ color: 0xd7a34c, roughness: 0.34, metalness: 0.22 });

function makePetalGeometry(length = 0.92, width = 0.29, lift = 0.12) {
  const lengthSegments = 24;
  const widthSegments = 12;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= lengthSegments; i++) {
    const u = i / lengthSegments;
    const taper = Math.pow(Math.sin(Math.PI * u), 0.72);
    const halfWidth = width * taper * (0.82 + 0.18 * u);
    for (let j = 0; j <= widthSegments; j++) {
      const v = (j / widthSegments) * 2 - 1;
      positions.push(u * length, v * halfWidth, lift * Math.sin(Math.PI * u) + 0.055 * (1 - v * v) * Math.sin(Math.PI * u));
      uvs.push(u, j / widthSegments);
    }
  }

  for (let i = 0; i < lengthSegments; i++) {
    for (let j = 0; j < widthSegments; j++) {
      const a = i * (widthSegments + 1) + j;
      const b = a + widthSegments + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const petalGeometry = makePetalGeometry();

function addStem(parent, x, z, flowerY, bend = 0) {
  const start = new THREE.Vector3(x * 0.32, -2.0, z);
  const end = new THREE.Vector3(x, flowerY - 0.18, z);
  const mid = new THREE.Vector3((start.x + end.x) / 2 + bend, (start.y + end.y) / 2, z - 0.06);
  const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
  const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.035, 8, false), stemMaterial);
  stem.castShadow = true;
  parent.add(stem);
}

function makeLeaf(parent, position, rotationZ, scale = 1) {
  const leaf = new THREE.Mesh(petalGeometry, leafMaterial);
  leaf.position.copy(position);
  leaf.rotation.set(-0.1, 0.12, rotationZ);
  leaf.scale.set(0.82 * scale, 0.48 * scale, 0.55 * scale);
  leaf.castShadow = true;
  parent.add(leaf);
}

function makeLily(x, y, z, color = "pink", size = 1, tilt = 0) {
  const flower = new THREE.Group();
  flower.position.set(x, y, z);
  flower.rotation.set(-0.16 + tilt, 0.04, 0.04);
  flower.scale.setScalar(size);
  bouquet.add(flower);

  const material = color === "white" ? petalMaterialWhite : (color === "light" ? petalMaterialLight : petalMaterialPink);
  const innerMaterial = color === "white" ? petalMaterialLight : petalMaterialWhite;

  for (let i = 0; i < 6; i++) {
    const petal = new THREE.Mesh(petalGeometry, i % 2 === 0 ? material : innerMaterial);
    petal.rotation.z = (Math.PI * 2 * i) / 6;
    petal.rotation.x = i % 2 === 0 ? -0.04 : 0.08;
    petal.castShadow = true;
    petal.receiveShadow = true;
    flower.add(petal);
  }

  const center = new THREE.Mesh(
    new THREE.SphereGeometry(0.105, 18, 14),
    new THREE.MeshStandardMaterial({ color: 0xdca65a, roughness: 0.5 })
  );
  center.position.z = 0.09;
  center.scale.set(1, 0.75, 0.55);
  flower.add(center);

  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI * 2 * i) / 6 + 0.18;
    const start = new THREE.Vector3(0, 0, 0.1);
    const end = new THREE.Vector3(Math.cos(angle) * 0.38, Math.sin(angle) * 0.38, 0.23);
    const filament = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.LineCurve3(start, end), 8, 0.012, 6, false),
      new THREE.MeshStandardMaterial({ color: 0xe7c27b, roughness: 0.45 })
    );
    flower.add(filament);

    const anther = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.105, 3, 7), goldMaterial);
    anther.position.copy(end);
    anther.rotation.z = -angle;
    anther.rotation.x = 0.4;
    flower.add(anther);
  }

  const freckleMaterial = new THREE.MeshBasicMaterial({ color: color === "white" ? 0xd69b82 : 0xb96c80 });
  for (let i = 0; i < 8; i++) {
    const angle = (Math.PI * 2 * i) / 8;
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.018, 7, 6), freckleMaterial);
    dot.position.set(Math.cos(angle) * 0.28, Math.sin(angle) * 0.28, 0.19);
    flower.add(dot);
  }

  return flower;
}

const flowerSpecs = [
  { x: -1.23, y: 2.35, z: 0.12, color: "white", size: 0.86, tilt: -0.13 },
  { x: -0.12, y: 2.95, z: -0.18, color: "pink", size: 0.98, tilt: 0.02 },
  { x: 1.12, y: 2.42, z: 0.05, color: "light", size: 0.91, tilt: 0.12 },
  { x: -0.72, y: 1.55, z: 0.48, color: "pink", size: 0.78, tilt: -0.08 },
  { x: 0.67, y: 1.63, z: 0.55, color: "white", size: 0.8, tilt: 0.08 }
];

const flowerGroups = [];
flowerSpecs.forEach((spec, index) => {
  addStem(bouquet, spec.x, spec.z, spec.y, spec.x * -0.08);
  const flower = makeLily(spec.x, spec.y, spec.z, spec.color, spec.size, spec.tilt);
  flowerGroups.push({ group: flower, phase: index * 0.8 });
});

[
  [-0.92, -0.75, 0.34, -0.7, 0.95],
  [0.82, -0.92, 0.36, 2.5, 1.0],
  [-0.48, -0.35, 0.5, -0.35, 0.72],
  [0.35, -0.48, 0.52, 2.9, 0.78],
  [-1.05, 0.05, -0.05, -0.25, 0.62],
  [1.02, 0.02, -0.08, 3.0, 0.62]
].forEach(([x, y, z, rz, scale]) => {
  makeLeaf(bouquet, new THREE.Vector3(x, y, z), rz, scale);
});

const wrapMaterial = new THREE.MeshStandardMaterial({ color: 0xe8b8c4, roughness: 0.78, side: THREE.DoubleSide });
const wrapBackMaterial = new THREE.MeshStandardMaterial({ color: 0xf5d6dc, roughness: 0.8, side: THREE.DoubleSide });

const wrap = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 0.22, 2.18, 64, 1, true), wrapMaterial);
wrap.position.set(0, -0.88, -0.02);
wrap.rotation.x = -0.04;
wrap.castShadow = true;
wrap.receiveShadow = true;
bouquet.add(wrap);

const innerWrap = new THREE.Mesh(new THREE.CylinderGeometry(1.34, 0.18, 2.08, 64, 1, true), wrapBackMaterial);
innerWrap.position.set(0, -0.84, -0.09);
innerWrap.rotation.x = -0.04;
bouquet.add(innerWrap);

for (let i = 0; i < 5; i++) {
  const angle = -0.9 + i * 0.45;
  const edge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, 2.0, 6),
    new THREE.MeshStandardMaterial({ color: 0xf9e4e7, roughness: 0.7 })
  );
  edge.position.set(Math.sin(angle) * 1.15, -0.88, Math.cos(angle) * 0.55);
  edge.rotation.z = Math.sin(angle) * 0.15;
  bouquet.add(edge);
}

const ribbonMaterial = new THREE.MeshStandardMaterial({
  color: 0xb86f87,
  roughness: 0.28,
  metalness: 0.08,
  side: THREE.DoubleSide
});

function tubeFromPoints(points, radius, material, parent) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, radius, 10, false), material);
  mesh.castShadow = true;
  parent.add(mesh);
}

tubeFromPoints([
  [-0.08, -1.62, 0.67], [-0.42, -1.42, 0.75], [-0.65, -1.58, 0.68],
  [-0.42, -1.79, 0.72], [-0.12, -1.65, 0.68]
], 0.055, ribbonMaterial, bouquet);

tubeFromPoints([
  [0.08, -1.62, 0.68], [0.42, -1.42, 0.76], [0.66, -1.58, 0.68],
  [0.42, -1.8, 0.72], [0.12, -1.65, 0.68]
], 0.055, ribbonMaterial, bouquet);

const knot = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 14), ribbonMaterial);
knot.position.set(0, -1.63, 0.77);
knot.scale.set(1.15, 0.8, 0.65);
bouquet.add(knot);

const tailLeft = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.8, 4), ribbonMaterial);
tailLeft.position.set(-0.31, -2.02, 0.66);
tailLeft.rotation.z = 0.25;
tailLeft.rotation.x = Math.PI;
bouquet.add(tailLeft);

const tailRight = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.78, 4), ribbonMaterial);
tailRight.position.set(0.31, -2.01, 0.66);
tailRight.rotation.z = -0.25;
tailRight.rotation.x = Math.PI;
bouquet.add(tailRight);

const tag = new THREE.Mesh(
  new THREE.PlaneGeometry(0.34, 0.45),
  new THREE.MeshStandardMaterial({ color: 0xfff4ed, roughness: 0.9, side: THREE.DoubleSide })
);
tag.position.set(0.72, -1.32, 0.73);
tag.rotation.z = -0.18;
bouquet.add(tag);

const tagTextCanvas = document.createElement("canvas");
tagTextCanvas.width = 256;
tagTextCanvas.height = 256;
const tagCtx = tagTextCanvas.getContext("2d");
tagCtx.clearRect(0, 0, 256, 256);
tagCtx.fillStyle = "#9d6577";
tagCtx.font = "italic 44px Georgia";
tagCtx.textAlign = "center";
tagCtx.fillText("for you", 128, 145);
const tagTexture = new THREE.CanvasTexture(tagTextCanvas);
tagTexture.colorSpace = THREE.SRGBColorSpace;
const tagText = new THREE.Mesh(
  new THREE.PlaneGeometry(0.29, 0.29),
  new THREE.MeshBasicMaterial({ map: tagTexture, transparent: true, side: THREE.DoubleSide })
);
tagText.position.set(0.72, -1.32, 0.745);
tagText.rotation.z = -0.18;
bouquet.add(tagText);

const floor = new THREE.Mesh(
  new THREE.CircleGeometry(2.1, 64),
  new THREE.MeshBasicMaterial({ color: 0xd9bdc6, transparent: true, opacity: 0.2 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.set(0, -2.08, 0);
floor.scale.set(1.0, 0.38, 1);
bouquet.add(floor);

const dustGeometry = new THREE.BufferGeometry();
const dustPositions = [];
for (let i = 0; i < 100; i++) {
  dustPositions.push((Math.random() - 0.5) * 8, Math.random() * 6 - 1.5, (Math.random() - 0.5) * 4);
}
dustGeometry.setAttribute("position", new THREE.Float32BufferAttribute(dustPositions, 3));
const dust = new THREE.Points(
  dustGeometry,
  new THREE.PointsMaterial({ color: 0xfff8f6, size: 0.035, transparent: true, opacity: 0.75 })
);
scene.add(dust);

const butterflies = [];
function makeButterfly(x, y, z, scale = 1) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.scale.setScalar(scale);

  const blue = new THREE.MeshStandardMaterial({
    color: 0x75a9d8, roughness: 0.36, metalness: 0.05, side: THREE.DoubleSide,
    emissive: 0x18304c, emissiveIntensity: 0.16
  });
  const pale = new THREE.MeshStandardMaterial({ color: 0xb9d6ef, roughness: 0.4, side: THREE.DoubleSide });

  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.bezierCurveTo(0.05, 0.28, 0.38, 0.42, 0.42, 0.18);
  wingShape.bezierCurveTo(0.48, -0.02, 0.2, -0.12, 0, 0);
  const wingGeo = new THREE.ShapeGeometry(wingShape, 16);

  const leftPivot = new THREE.Group();
  const leftWing = new THREE.Mesh(wingGeo, blue);
  leftWing.position.x = -0.02;
  leftWing.rotation.y = Math.PI;
  leftWing.scale.x = 0.8;
  leftPivot.add(leftWing);
  leftPivot.position.x = -0.025;
  group.add(leftPivot);

  const rightPivot = new THREE.Group();
  const rightWing = new THREE.Mesh(wingGeo, pale);
  rightWing.position.x = 0.02;
  rightWing.scale.x = 0.8;
  rightPivot.add(rightWing);
  rightPivot.position.x = 0.025;
  group.add(rightPivot);

  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.025, 0.22, 4, 8),
    new THREE.MeshStandardMaterial({ color: 0x34475c, roughness: 0.5 })
  );
  body.rotation.z = Math.PI / 2;
  body.position.z = 0.015;
  group.add(body);

  const antennaMaterial = new THREE.MeshStandardMaterial({ color: 0x53677d });
  for (const side of [-1, 1]) {
    const antennaCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, 0.07, 0.02),
      new THREE.Vector3(side * 0.06, 0.18, 0.02),
      new THREE.Vector3(side * 0.13, 0.16, 0.02)
    );
    group.add(new THREE.Mesh(new THREE.TubeGeometry(antennaCurve, 8, 0.008, 5, false), antennaMaterial));
  }

  scene.add(group);
  butterflies.push({
    group, leftPivot, rightPivot, origin: new THREE.Vector3(x, y, z),
    phase: Math.random() * Math.PI * 2, speed: 0.7 + Math.random() * 0.5
  });
}

makeButterfly(-2.0, 1.2, 1.0, 0.72);
makeButterfly(2.1, 2.3, 0.7, 0.62);
makeButterfly(1.75, -0.1, 1.2, 0.48);

const floatingPetals = [];
for (let i = 0; i < 9; i++) {
  const petal = new THREE.Mesh(petalGeometry, i % 2 ? petalMaterialLight : petalMaterialPink);
  petal.scale.set(0.22, 0.22, 0.2);
  petal.position.set((Math.random() - 0.5) * 5, Math.random() * 4 - 1.4, (Math.random() - 0.5) * 2);
  petal.rotation.set(Math.random(), Math.random(), Math.random() * Math.PI);
  scene.add(petal);
  floatingPetals.push({ mesh: petal, phase: Math.random() * Math.PI * 2 });
}

openButton.addEventListener("click", () => {
  letter.classList.add("show");
  letter.setAttribute("aria-hidden", "false");
  controls.autoRotate = false;
});

function hideLetter() {
  letter.classList.remove("show");
  letter.setAttribute("aria-hidden", "true");
  controls.autoRotate = true;
}
closeLetter.addEventListener("click", hideLetter);
letter.addEventListener("click", (event) => {
  if (event.target === letter) hideLetter();
});
window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") hideLetter();
});

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();

  flowerGroups.forEach(({ group, phase }) => {
    group.rotation.z = Math.sin(t * 0.65 + phase) * 0.018;
    group.rotation.x = -0.16 + Math.sin(t * 0.5 + phase) * 0.012;
  });

  butterflies.forEach(({ group, leftPivot, rightPivot, origin, phase, speed }) => {
    const time = t * speed + phase;
    group.position.set(
      origin.x + Math.sin(time * 0.8) * 0.32,
      origin.y + Math.sin(time * 1.35) * 0.22,
      origin.z + Math.cos(time) * 0.18
    );
    group.rotation.y = Math.sin(time) * 0.25;
    group.rotation.z = Math.sin(time * 0.7) * 0.13;
    const flap = Math.sin(time * 12) * 0.72;
    leftPivot.rotation.y = flap;
    rightPivot.rotation.y = -flap;
  });

  floatingPetals.forEach(({ mesh, phase }) => {
    mesh.position.y += Math.sin(t * 0.45 + phase) * 0.0008;
    mesh.rotation.z += 0.0018;
  });

  bouquet.position.y = Math.sin(t * 0.7) * 0.035;
  bouquet.rotation.y = Math.sin(t * 0.22) * 0.025;

  controls.update();
  renderer.render(scene, camera);
}

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;

  if (width < 760) {
    camera.position.set(0.1, 0.8, 12.8);
    controls.target.set(0, 0.45, 0);
  } else {
    camera.position.set(0.15, 1.15, 10.8);
    controls.target.set(0, 0.75, 0);
  }

  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
}
window.addEventListener("resize", resize);

animate();
setTimeout(() => loading.classList.add("done"), 650);