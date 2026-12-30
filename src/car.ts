import { batch } from "./packing";
import { sportsCar } from "./fleetModels";
import { finishPaint } from "./surfaceFX";
import { concept } from "./assets";
import {
  T,
  V,
  box,
  rod,
  metal,
  basic,
  line,
  sheet,
  place,
  shade,
  decal,
  shape,
} from "./mesh";
import { panels } from "./damage.ts";
import { playerHulls } from "./contact.ts";
import { cars } from "./drive.ts";
import { chassis } from "./chassis.ts";
import { aperture } from "./arches.ts";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
function round(p, m, x, y, z, w, h, d, r = 0.04) {
  return place(p, new RoundedBoxGeometry(w, h, d, 2, r), m, x, y, z);
}
export function vehicle(id, paintIndex) {
  const root = new T.Group(),
    body = new T.Group(),
    cabin = new T.Group();
  root.add(body);
  body.add(cabin);
  const track = id === 1,
    suv = id === 2,
    car = cars[id],
    lift = suv ? 0.16 : 0;
  const paint = new T.MeshPhysicalNodeMaterial({
    color: car.colors[paintIndex],
    metalness: 0.52,
    roughness: 0.125,
    clearcoat: 1,
    clearcoatRoughness: 0.035,
    ior: 1.65,
    specularIntensity: 1,
    side: T.DoubleSide,
  });
  finishPaint(paint);
  const dark = metal(0x151720, 0.32, 0.6),
    rubber = metal(0x101117, 0.78, 0),
    rim = metal(0xc4c6ca, 0.24, 0.91),
    glass = metal(0x142235, 0.125, 0.68),
    red = metal(0xe62e15);
  const led = basic(0xffffff),
    tail = basic(0xff2820),
    signal = [basic(0x521e09), basic(0x521e09)],
    rear = basic(0xcccccc);
  const layout = chassis[id];
  const wheels = [],
    front = -2.32,
    back = 2.27,
    wy = 0.37;
  shade(root, 3.35, 6.65);
  function attachWheel(side, z) {
    const pivot = new T.Group(),
      wheel = new T.Group();
    pivot.position.set(side * layout.track, layout.radius, z);
    pivot.name =
      "axle-" + (z < 0 ? "front" : "rear") + (side < 0 ? "-left" : "-right");
    wheel.name = "rolling";
    pivot.scale.set(
      id === 3 ? 0.82 : id === 4 ? 0.97 : id === 0 ? 0.98 : 1,
      layout.radius / 0.368,
      layout.radius / 0.368,
    );
    root.add(pivot);
    pivot.add(wheel);
    wheels.push({ pivot, wheel, index: (z < 0 ? 0 : 2) + (side > 0 ? 1 : 0) });
    const disk = (m, x, r, d) => {
      let obj = place(wheel, new T.CylinderGeometry(r, r, d, 44), m, x * side);
      obj.rotation.z = Math.PI / 2;
    };
    disk(rubber, 0, 0.368, 0.235);
    disk(dark, 0.118, 0.287, 0.018);
    disk(rim, 0.13, 0.276, 0.01);
    const sideRim = place(
      wheel,
      new T.TorusGeometry(0.284, 0.009, 6, 42),
      rim,
      side * 0.131,
    );
    sideRim.rotation.y = Math.PI / 2;
    disk(rubber, 0.137, 0.259, 0.012);
    disk(rim, 0.14, 0.213, 0.009);
    disk(dark, 0.147, 0.126, 0.005);
    for (let j = 0; j < 22; j++) {
      const q = (j * 2 * Math.PI) / 22;
      box(
        wheel,
        rubber,
        0.147 * side,
        Math.sin(q) * 0.184,
        Math.cos(q) * 0.184,
        0.004,
        0.012,
        0.013,
      );
    }
    const spokes = [10, 7, 6, 5, 9][id];
    for (let j = 0; j < spokes; j++) {
      let q = (j * 2 * Math.PI) / spokes;
      let spoke = box(
        wheel,
        dark,
        side * 0.155,
        Math.sin(q) * 0.155,
        Math.cos(q) * 0.155,
        0.034,
        0.055,
        0.216,
      );
      spoke.rotation.x = -q + 0.19;
      let edge = box(
        wheel,
        rim,
        side * 0.176,
        Math.sin(q) * 0.16,
        Math.cos(q) * 0.16,
        0.008,
        0.012,
        0.215,
      );
      edge.rotation.x = -q + 0.23;
      if (id === 3 || id === 1) {
        const twin = box(
          wheel,
          rim,
          side * 0.174,
          Math.sin(q + 0.28) * 0.16,
          Math.cos(q + 0.28) * 0.16,
          0.012,
          0.024,
          0.212,
        );
        twin.rotation.x = -q - 0.46;
      }
    }
    disk(dark, 0.165, 0.078, 0.04);
    disk(rim, 0.189, 0.034, 0.009);
    box(pivot, red, side * 0.151, 0.011, 0.176, 0.012, 0.195, 0.079);
    batch(wheel);
  }
  let nose: number;
  if (id >= 3) {
    nose = 0.55;
    sportsCar(id, body, paint, led, tail, signal);
    const liner = metal(0x111419, 0.94, 0.02);
    liner.side = T.DoubleSide;
    for (const side of [-1, 1]) {
      for (const z of [-layout.front, layout.rear]) {
        attachWheel(side, z);
        const r = aperture(id);
        const arch = new T.CylinderGeometry(
          r,
          r,
          0.43,
          40,
          1,
          true,
          -Math.PI / 2,
          Math.PI,
        );
        // Local cylinder +Z points upward after rotation about X, then Y.
        arch.rotateX(-Math.PI / 2);
        arch.rotateY(Math.PI / 2);
        place(body, arch, liner, side * 0.722, layout.radius, z);
        const backing = place(
          body,
          new T.CircleGeometry(r, 40),
          liner,
          side * 0.526,
          layout.radius,
          z,
        );
        backing.rotation.y = (side * Math.PI) / 2;
      }
    }
  } else if (id === 0) {
    paint.roughness = 0.115;
    paint.metalness = 0.5;
    paint.clearcoatRoughness = 0.035;
    glass.metalness = 0.5;
    glass.roughness = 0.055;
    nose = 0.648;
    for (const side of [-1, 1])
      for (const z of [-1.257, 1.548]) attachWheel(side, z);
    concept(body, cabin, paint, glass, dark, rim, led, tail, signal);
  } else {
    // @vehicle/body — transverse loft with circular wheel openings
    const sections = [
      [-2.32, 0.84, 0.6],
      [-2.19, 0.99, 0.7],
      [-1.78, 1.035, 0.83],
      [-1.44, 1.04, 0.86],
      [-0.85, 0.99, 0.84],
      [-0.42, 0.975, 0.86],
      [0.35, 0.98, 0.89],
      [0.96, 1.035, 0.95],
      [1.45, 1.08, 0.99],
      [1.9, 1.035, 0.93],
      [2.27, 0.97, 0.88],
    ];
    function interp(z, j) {
      let i = 1;
      while (i < sections.length - 1 && z > sections[i][0]) i++;
      let a = sections[i - 1],
        b = sections[i];
      return a[j] + ((b[j] - a[j]) * (z - a[0])) / (b[0] - a[0]);
    }
    const width = (z) => interp(z, 1),
      height = (z) => interp(z, 2) + lift + (track ? -0.055 : 0);
    const rows = [];
    for (let i = 0; i <= 140; i++) {
      let z = front + ((back - front) * i) / 140,
        w = width(z),
        h = height(z),
        d = Math.abs(Math.abs(z) - 1.435);
      const arch =
        d < 0.415 ? wy + Math.sqrt(0.415 ** 2 - d * d) : 0.156 + lift * 0.6;
      let shoulder = Math.max(h, arch + 0.054);
      rows.push([
        [-w * 0.946, arch, z],
        [-w, arch, z],
        [-w * 1.003, Math.max(arch, shoulder - 0.155), z],
        [-w * 0.974, shoulder - 0.04, z],
        [-w * 0.903, shoulder, z],
        [-w * 0.782, h + 0.01, z],
        [-w * 0.685, h - 0.04, z],
        [-w * 0.52, h - 0.028, z],
        [0, h - 0.007, z],
        [w * 0.52, h - 0.028, z],
        [w * 0.685, h - 0.04, z],
        [w * 0.782, h + 0.01, z],
        [w * 0.903, shoulder, z],
        [w * 0.974, shoulder - 0.04, z],
        [w * 1.003, Math.max(arch, shoulder - 0.155), z],
        [w, arch, z],
        [w * 0.946, arch, z],
      ]);
    }
    const shell = place(body, sheet(rows), paint);
    shell.userData.dynamic = true;
    nose = height(front);
    const deck = height(back);
    round(
      body,
      paint,
      0,
      (nose + 0.17) / 2,
      front + 0.11,
      1.75,
      nose - 0.14,
      0.22,
      0.078,
    );
    round(
      body,
      paint,
      0,
      (deck + 0.18) / 2,
      back - 0.115,
      1.95,
      deck - 0.17,
      0.23,
      0.068,
    );
    round(body, dark, 0, 0.177, front + 0.02, 1.88, 0.085, 0.25);
    round(body, dark, 0, 0.24, back - 0.05, 1.94, 0.18, 0.17);
    round(body, dark, 0, nose - 0.212, front - 0.012, 1.12, 0.28, 0.07, 0.035);
    round(body, dark, 0, deck - 0.175, back + 0.003, 1.87, 0.246, 0.06);
    round(body, rubber, 0, 0.35, 0, 1.45, 0.32, 4.36);
    for (let j = 0; j < 6; j++)
      box(
        body,
        dark,
        0,
        nose - 0.325 + j * 0.044,
        front - 0.051,
        1.03,
        0.01,
        0.012,
      );
    for (let j = 0; j < 7; j++)
      box(body, rubber, (j - 3) * 0.167, 0.17, back - 0.005, 0.025, 0.19, 0.25);
    round(body, tail, 0, deck - 0.138, back + 0.041, 1.65, 0.021, 0.025, 0.008);
    decal(
      body,
      "ANANTA",
      0.52,
      0.118,
      0,
      0.435,
      back + 0.011,
      "#10131b",
      "#f4eee5",
    );
    decal(
      body,
      "A   R   C   A   D   E",
      0.64,
      0.065,
      0,
      deck - 0.214,
      back + 0.04,
      "#16151a",
      "#dededf",
    );
    const top = 1.365 + lift + (suv ? 0.17 : track ? -0.089 : 0),
      start = suv ? -0.38 : -0.25,
      end = suv ? 1.43 : 0.79,
      cw = suv ? 0.84 : 0.724,
      wind = -0.97;
    // @vehicle/greenhouse
    for (const side of [-1, 1]) {
      const a = (x, y, z) => [side * x, y, z];
      const p0 = a(0.894, height(wind) - 0.006, wind),
        p1 = a(cw, top - 0.045, start),
        p2 = a(cw, top - 0.04, end),
        p3 = a(0.915, height(1.78), 1.78);
      place(
        cabin,
        sheet([
          [p0, p1, p2, p3],
          [p0, a(0.921, height(0), start), a(0.937, height(end), end), p3],
        ]),
        glass,
      );
      line(cabin, paint, [p0, p1], 0.042);
      line(cabin, dark, [p0, p3], 0.025);
      line(cabin, paint, [p1, p2], 0.045);
      line(cabin, paint, [p2, p3], 0.089);
      line(
        cabin,
        dark,
        [a(cw, top - 0.037, 0.49), a(0.93, height(0.49), 0.47)],
        0.04,
      );
      line(
        body,
        dark,
        [a(0.89, 0.856 + lift, -0.68), a(1.14, 0.92 + lift, -0.68)],
        0.034,
      );
      round(
        body,
        paint,
        side * 1.169,
        0.95 + lift,
        -0.7,
        0.255,
        0.121,
        0.19,
        0.06,
      );
      round(body, glass, side * 1.17, 0.948 + lift, -0.606, 0.217, 0.095, 0.02);
      round(
        body,
        dark,
        side * 1.003,
        0.18 + lift * 0.55,
        0,
        0.085,
        0.096,
        2.16,
      );
      line(
        body,
        dark,
        [
          a(width(-0.86) * 0.981, height(-0.86) - 0.035, -0.86),
          a(0.99, 0.62 + lift, -0.84),
          a(0.985, 0.284 + lift, -0.74),
          a(0.999, 0.284 + lift, 0.68),
          a(1.038, 0.52 + lift, 0.9),
          a(1.032, height(1) - 0.042, 1),
        ],
        0.006,
        true,
      );
      round(body, dark, side * 1.009, 0.758 + lift, 0.59, 0.022, 0.037, 0.197);
      for (const z of [-1.435, 1.435]) {
        let points = [];
        for (let j = 0; j <= 22; j++) {
          let q = (Math.PI * j) / 22,
            zz = z + Math.cos(q) * 0.413;
          points.push(a(width(zz) * 0.994, wy + Math.sin(q) * 0.413, zz));
        }
        line(body, suv ? dark : paint, points, suv ? 0.035 : 0.015, true);
        attachWheel(side, z);
      }
      // front light housings, DRLs, side intakes, exhaust tips
      const idx = +(side === 1);
      let lamp = round(
        body,
        dark,
        side * 0.683,
        nose - 0.055,
        front + 0.015,
        0.448,
        0.123,
        0.111,
      );
      lamp.rotation.y = -side * 0.175;
      for (let j = 0; j < 3; j++)
        round(
          body,
          led,
          side * (0.59 + 0.076 * j),
          nose - 0.052,
          front - 0.058 + 0.011 * j,
          0.052,
          0.034,
          0.031,
          0.01,
        );
      line(
        body,
        led,
        [
          a(0.475, nose - 0.029, front - 0.066),
          a(0.733, nose - 0.003, front - 0.047),
          a(0.861, nose + 0.003, front - 0.027),
          a(0.902, nose - 0.049, front + 0.002),
        ],
        0.012,
        true,
      );
      round(
        body,
        rubber,
        side * 0.726,
        0.332,
        front - 0.003,
        0.238,
        0.218,
        0.073,
      );
      for (let j = 0; j < 3; j++)
        box(
          body,
          dark,
          side * 0.726,
          0.26 + 0.06 * j,
          front - 0.042,
          0.207,
          0.015,
          0.027,
        );
      round(
        body,
        signal[idx],
        side * 0.789,
        nose - 0.115,
        front - 0.045,
        0.147,
        0.023,
        0.017,
      );
      round(
        body,
        tail,
        side * 0.694,
        deck - 0.153,
        back + 0.054,
        0.459,
        0.061,
        0.037,
      );
      round(
        body,
        signal[idx],
        side * 0.747,
        deck - 0.208,
        back + 0.052,
        0.294,
        0.021,
        0.028,
      );
      round(
        body,
        rear,
        side * 0.516,
        deck - 0.21,
        back + 0.049,
        0.084,
        0.022,
        0.03,
      );
      for (let j = 0; j < 2; j++) {
        let x = side * (0.679 + j * 0.145);
        rod(body, rim, x, 0.251, back + 0.041, 0.073, 0.115).rotation.x =
          Math.PI / 2;
        rod(body, rubber, x, 0.251, back + 0.053, 0.059, 0.109).rotation.x =
          Math.PI / 2;
      }
      if (track) {
        box(
          body,
          rubber,
          side * 0.58,
          deck + 0.122,
          2.055,
          0.062,
          0.261,
          0.145,
        );
        box(body, dark, side * 1.02, deck + 0.245, 2.054, 0.046, 0.17, 0.389);
      }
      if (suv)
        line(
          body,
          rim,
          [a(0.6, top + 0.045, -0.29), a(0.6, top + 0.045, 1.34)],
          0.036,
        );
    }
    place(
      cabin,
      sheet([
        [
          [-0.898, height(wind), wind],
          [0, height(wind) - 0.02, wind - 0.055],
          [0.898, height(wind), wind],
        ],
        [
          [-cw, top - 0.036, start],
          [0, top, start - 0.04],
          [cw, top - 0.036, start],
        ],
      ]),
      glass,
    );
    place(
      cabin,
      sheet([
        [
          [-cw, top - 0.032, end],
          [0, top, end],
          [cw, top - 0.032, end],
        ],
        [
          [-0.917, height(1.78), 1.78],
          [0, height(1.78), 1.8],
          [0.917, height(1.78), 1.78],
        ],
      ]),
      glass,
    );
    round(
      cabin,
      track ? dark : paint,
      0,
      top - 0.015,
      (start + end) / 2,
      cw * 2 + 0.05,
      0.096,
      end - start + 0.105,
    );
    round(
      body,
      track ? dark : paint,
      0,
      deck + (track ? 0.231 : 0.025),
      2.079,
      track ? 2.045 : 1.923,
      0.058,
      0.245,
    );
    if (track)
      for (let x of [-0.15, 0.15])
        line(
          body,
          dark,
          [
            [x, height(-2.2) - 0.011, -2.2],
            [x, height(-1.78), -1.78],
            [x, height(-1.39), -1.39],
            [x, height(-1), -1],
          ],
          0.05,
          true,
        );
    batch(body);
    batch(cabin);
    body.traverse((o: any) => {
      if (o.isMesh && o.material !== glass) o.castShadow = true;
    });
  }
  const beams = [];
  for (let side of [-1, 1]) {
    const beam = new T.SpotLight(0xffedc9, 0, 64, 0.44, 0.56, 1.25);
    beam.position.set(side * 0.66, nose, front - 0.12);
    beam.target.position.set(side * 2.4, -1.4, -20);
    root.add(beam, beam.target);
    beams.push(beam);
  }
  const updatePanels = panels(body, playerHulls[id].halfLength);
  function update(
    p,
    brake,
    lights,
    blink,
    interior,
    cheap = false,
    showDamage = true,
  ) {
    const amplitude = id >= 3 ? 0.66 : 1;
    body.rotation.z = p.roll * amplitude;
    body.rotation.x = p.tilt * amplitude;
    body.position.y = p.travel * amplitude;

    cabin.visible = !interior;
    // Imported supercars have a continuous glass roof and body shell.
    // Use the interior dashboard without obstructing the driver's sightline.
    if (id >= 3) body.visible = !interior;

    for (let w of wheels) {
      const patch = p.corners[w.index];
      w.pivot.rotation.y = -patch.steer;
      w.pivot.position.y = layout.radius + patch.offset;
      w.pivot.rotation.z =
        (w.index % 2 ? 1 : -1) *
        Math.max(-0.04, Math.min(0.04, patch.compression * 0.41));
      w.wheel.rotation.x = -patch.spin;
    }
    led.color.set(lights ? 0xfffbea : 0xc3dbea);
    tail.color.set(brake ? 0xff492d : lights ? 0xff1511 : 0xb11a12);
    rear.color.set(p.v < -0.1 ? 0xffffff : 0x544b51);
    signal.forEach((m, i) =>
      m.color.set(
        blink && (blink === 2 || blink === i * 2 - 1)
          ? 0xffa21f
          : id >= 3
            ? tail.color
            : 0x501909,
      ),
    );
    for (let b of beams) b.intensity = lights && !cheap ? 292 : 0;
    updatePanels(showDamage ? p.dents : []);
  }
  root.traverse((child: any) => {
    child.userData.hero = true;
    child.castShadow = false;
  });
  return { root, paint, glass, update, body };
}
