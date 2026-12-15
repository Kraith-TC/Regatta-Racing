const B = 'http://127.0.0.1:9123', ns = 'demo-regatta-default-rtdb';
const jwt = uid => { const b = o => Buffer.from(JSON.stringify(o)).toString('base64url'); return `${b({alg: 'none', typ: 'JWT'})}.${b({uid, sub: uid, user_id: uid, iat: 1, exp: 9999999999, firebase: {sign_in_provider: 'google.com'}})}.`; };
const call = async (m, path, auth, body) => { const r = await fetch(`${B}/${path}.json?ns=${ns}` + (auth ? `&auth=${jwt(auth)}` : ''), {method: m, body: body === undefined ? undefined : JSON.stringify(body)}); return r.status; };
const good = {meta: {updatedAt: {'.sv': 'timestamp'}, by: 'dev1'}, data: {qTime: 20, bank: 'a,b'}};
const res = {
  ownWrite: await call('PUT', 'regatta/users/ken/settings', 'ken', good),
  ownRead: await call('GET', 'regatta/users/ken/settings', 'ken'),
  otherRead: await call('GET', 'regatta/users/ken/settings', 'mai'),
  otherWrite: await call('PUT', 'regatta/users/ken/settings', 'mai', good),
  anonRead: await call('GET', 'regatta/users/ken/settings'),
  anonWrite: await call('PUT', 'regatta/users/ken/settings', null, good),
  junkKey: await call('PUT', 'regatta/users/ken/other', 'ken', {x: 1}),
  badMeta: await call('PUT', 'regatta/users/ken/settings', 'ken', {meta: {updatedAt: 5, by: 'x'}, data: {qTime: 1}}),
  hugeBank: await call('PUT', 'regatta/users/ken/settings', 'ken', {...good, data: {bank: 'x'.repeat(700000)}}),
  roomsOpen: await call('PUT', 'regatta/rooms/R1/a', null, {m: 'hi'}),
  roomsOpenReadAnon: await call('GET', 'regatta/rooms/R1', null),
  clashRoomsOpen: await call('PUT', 'rooms/R1/a', null, {m: 'hi'}),
};
console.log(JSON.stringify(res));
const want = {ownWrite: 200, ownRead: 200, otherRead: 401, otherWrite: 401, anonRead: 401, anonWrite: 401, junkKey: 401, badMeta: 401, hugeBank: 401, roomsOpen: 200, roomsOpenReadAnon: 200, clashRoomsOpen: 200};
const bad = Object.keys(want).filter(k => res[k] !== want[k]); console.log(bad.length ? 'MISMATCH ' + bad.join(',') : 'RULES OK'); process.exit(bad.length ? 1 : 0);
