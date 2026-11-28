import * as THREE from "three";

type Paint = (context: CanvasRenderingContext2D, width: number, height: number) => void;

function plane(
  scene: THREE.Scene,
  depth: number,
  width: number,
  height: number,
  y: number,
  paint: Paint,
) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * 24);
  canvas.height = Math.ceil(height * 24);
  const context = canvas.getContext("2d")!;
  paint(context, canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: texture, alphaTest: 0.45 }),
  );
  mesh.position.set(0, y, depth);
  scene.add(mesh);
}

function polygon(context: CanvasRenderingContext2D, color: string, points: number[][]) {
  context.fillStyle = color;
  context.beginPath();
  for (const [x, y] of points) context.lineTo(x, y);
  context.closePath();
  context.fill();
}

function cliffs(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  distant: boolean,
) {
  let index = 0;
  for (let x = -70; x < width; x += 145) {
    const top = height * (0.24 + 0.14 * Math.sin(index++ * 2.4));
    polygon(context, distant ? "#699aad" : "#496f64", [
      [x, height],
      [x + 27, top + 82],
      [x + 61, top],
      [x + 144, top + 4],
      [x + 172, top + 54],
      [x + 186, height],
    ]);
    polygon(context, distant ? "#8eb9b5" : "#81aa65", [
      [x + 27, top + 82],
      [x + 61, top],
      [x + 144, top + 4],
      [x + 153, top + 20],
      [x + 69, top + 15],
    ]);
    if (!distant && index % 4 === 2) {
      context.fillStyle = "#9bded9";
      context.fillRect(x + 115, top + 15, 22, height - top);
      context.fillStyle = "#dcf5ea";
      context.fillRect(x + 119, top + 15, 5, height - top);
    }
  }
}

export function addScenery(scene: THREE.Scene) {
  // Each backdrop is enlarged by its camera-distance ratio relative to the path.
  plane(scene, -36, 180, 75, 1, (context, width, height) => {
    const sky = context.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, "#326d9d");
    sky.addColorStop(0.58, "#8bd5de");
    sky.addColorStop(1, "#f5dca4");
    context.fillStyle = sky;
    context.fillRect(0, 0, width, height);
    context.fillStyle = "#ffe7b2";
    context.beginPath();
    context.arc(width * 0.55, height * 0.4, height * 0.065, 0, Math.PI * 2);
    context.fill();
  });
  plane(scene, -20, 110, 21, -5, (context, width, height) => cliffs(context, width, height, true));
  plane(scene, -9, 78, 15, -5.5, (context, width, height) => cliffs(context, width, height, false));
  plane(scene, 0, 52, 7, -5.5, (context, width, height) => {
    context.fillStyle = "#794e38";
    context.fillRect(0, 0, width, height);
    for (let y = 9; y < height; y += 15) {
      for (let x = -20; x < width; x += 24) {
        const offset = (y % 2) * 12;
        context.fillStyle = (x + y) % 5 < 2 ? "#9e6847" : "#89573d";
        context.fillRect(x + offset, y, 22, 13);
      }
    }
    context.fillStyle = "#367b46";
    context.fillRect(0, 0, width, 13);
    context.fillStyle = "#a9db6a";
    context.fillRect(0, 0, width, 4);
  });
  plane(scene, 4, 44, 5, -3.5, (context, width, height) => {
    for (let x = 25; x < width; x += 26) {
      const y = height - 8 - 21 * (1 + Math.sin(x * 0.037));
      polygon(context, "#16473f", [
        [x - 25, height],
        [x - 24, y],
        [x, y + 16],
        [x + 13, y - 8],
        [x + 26, height],
      ]);
      polygon(context, "#286354", [
        [x - 24, y],
        [x, y + 16],
        [x + 13, y - 8],
        [x, y + 29],
      ]);
    }
  });
}
