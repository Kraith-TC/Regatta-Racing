/* ============================================================
   BOAT: low-poly speedboat built from code (hull, deck, windscreen,
   driver, outboard motor, flag). Bow points to +X. Origin = waterline.
   ============================================================ */
import * as THREE from 'three';

export const BOAT_LEN = 4.6;
const W = 1.9, D = .75, DECK = .38;

function halfW(u) { return W / 2 * (u < .55 ? .9 + .1 * u / .55 : Math.sqrt(Math.max(.002, 1 - ((u - .55) / .45) ** 2))); }
function keelY(u) { return -D * (u < .6 ? 1 : 1 - ((u - .6) / .4) ** 1.6 * .8); }

function hullGeometry(color) {
  const nu = 22, nv = 14, pos = [], col = [], idx = [];
  const c1 = new THREE.Color(color), white = new THREE.Color('#f6f8fb'), dark = new THREE.Color('#1b2333');
  const sec = u => {
    const pts = [];
    for (let j = 0; j <= nv; j++) {
      const s = -1 + 2 * j / nv, a = Math.abs(s);
      pts.push([s * halfW(u), DECK - (DECK - keelY(u)) * (1 - a ** 3)]);
    }
    return pts;
  };
  for (let i = 0; i <= nu; i++) {
    const u = i / nu, x = -BOAT_LEN / 2 + u * BOAT_LEN;
    for (const [z, y] of sec(u)) {
      pos.push(x, y, z);
      const c = y > DECK - .1 ? dark : y > .02 ? c1 : white;   // dark rub-rail, colour topsides, white bottom
      col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = i * (nv + 1) + j, b = a + nv + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  // transom (flat stern) as a fan
  const base = pos.length / 3; pos.push(-BOAT_LEN / 2, (DECK + keelY(0)) / 2, 0); col.push(c1.r, c1.g, c1.b);
  for (let j = 0; j < nv; j++) idx.push(base, j + 1, j);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function deckGeometry() {
  const s = new THREE.Shape(), n = 22;
  for (let i = 0; i <= n; i++) { const u = i / n; const x = -BOAT_LEN / 2 + u * BOAT_LEN; i ? s.lineTo(x, halfW(u)) : s.moveTo(x, halfW(u)); }
  for (let i = n; i >= 0; i--) { const u = i / n; s.lineTo(-BOAT_LEN / 2 + u * BOAT_LEN, -halfW(u)); }
  const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); g.translate(0, DECK + .005, 0);
  return g;
}
const shared = {};
function sharedGeo() {
  if (shared.deck) return shared;
  shared.deck = deckGeometry();
  shared.seat = new THREE.BoxGeometry(.9, .3, 1.2);
  shared.screen = new THREE.BoxGeometry(.06, .5, 1.3);
  shared.body = new THREE.CapsuleGeometry(.24, .35, 4, 8);
  shared.head = new THREE.SphereGeometry(.2, 14, 10);
  shared.helmet = new THREE.SphereGeometry(.235, 14, 10, 0, Math.PI * 2, 0, Math.PI * .58);
  shared.motor = new THREE.BoxGeometry(.45, .7, .5);
  shared.motorTop = new THREE.BoxGeometry(.55, .25, .58);
  shared.pole = new THREE.CylinderGeometry(.025, .025, 1.4, 6);
  shared.flag = new THREE.PlaneGeometry(.6, .38, 6, 1); shared.flag.translate(.3, 0, 0);
  shared.stripe = new THREE.BoxGeometry(BOAT_LEN * .55, .08, .04);
  shared.mats = {
    deck: new THREE.MeshStandardMaterial({color: '#e8dcc2', roughness: .7}),
    seat: new THREE.MeshStandardMaterial({color: '#2a3140', roughness: .6}),
    glass: new THREE.MeshStandardMaterial({color: '#bfe9ff', transparent: true, opacity: .45, roughness: .05, metalness: .2}),
    skin: new THREE.MeshStandardMaterial({color: '#f1c49b', roughness: .7}),
    motor: new THREE.MeshStandardMaterial({color: '#20242c', roughness: .35, metalness: .4}),
    pole: new THREE.MeshStandardMaterial({color: '#cfd6df', metalness: .6, roughness: .3}),
  };
  return shared;
}

/** Returns {root, body, flag, color, setNight(on)} */
export function makeBoat(color) {
  const S = sharedGeo(), M = S.mats;
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const hullMat = new THREE.MeshStandardMaterial({vertexColors: true, roughness: .35, metalness: .05, side: THREE.DoubleSide});
  const accent = new THREE.MeshStandardMaterial({color, roughness: .4, emissive: '#000'});
  const hull = new THREE.Mesh(hullGeometry(color), hullMat); body.add(hull);
  body.add(new THREE.Mesh(S.deck, M.deck));
  const seat = new THREE.Mesh(S.seat, M.seat); seat.position.set(-.55, DECK + .15, 0); body.add(seat);
  const scr = new THREE.Mesh(S.screen, M.glass); scr.position.set(.35, DECK + .3, 0); scr.rotation.z = -.55; body.add(scr);
  const drv = new THREE.Group(); drv.position.set(-.4, DECK + .55, 0); body.add(drv);
  const torso = new THREE.Mesh(S.body, accent); drv.add(torso);
  const head = new THREE.Mesh(S.head, M.skin); head.position.y = .5; drv.add(head);
  const helm = new THREE.Mesh(S.helmet, accent); helm.position.y = .52; drv.add(helm);
  const mot = new THREE.Mesh(S.motor, M.motor); mot.position.set(-BOAT_LEN / 2 - .18, .1, 0); body.add(mot);
  const mt = new THREE.Mesh(S.motorTop, accent); mt.position.set(-BOAT_LEN / 2 - .18, .52, 0); body.add(mt);
  const pole = new THREE.Mesh(S.pole, M.pole); pole.position.set(-1.65, DECK + .7, .55); body.add(pole);
  const flag = new THREE.Mesh(S.flag.clone(), new THREE.MeshStandardMaterial({color, side: THREE.DoubleSide, roughness: .8}));
  flag.position.set(-1.65, DECK + 1.2, .55); flag.rotation.y = Math.PI; body.add(flag);
  for (const sz of [1, -1]) {   // glowing side stripes (bright at night)
    const st = new THREE.Mesh(S.stripe, accent); st.position.set(-.3, DECK - .2, sz * (W / 2 + .01)); body.add(st);
  }
  root.traverse(o => { if (o.isMesh) o.castShadow = false; });
  const fp = flag.geometry.attributes.position, base = fp.array.slice();
  return {
    root, body, flag, color, accent,
    wave(t, speed) {   // flag ripple
      for (let i = 0; i < fp.count; i++) {
        const x = base[i * 3]; fp.array[i * 3 + 2] = Math.sin(t * (6 + speed * 2) + x * 7) * .08 * x * (1 + speed * .3);
      }
      fp.needsUpdate = true;
    },
    setNight(on) { accent.emissive.set(on ? color : '#000'); accent.emissiveIntensity = on ? .6 : 0; },
  };
}
