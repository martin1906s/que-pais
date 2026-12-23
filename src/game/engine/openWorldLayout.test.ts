import assert from 'node:assert/strict';
import test from 'node:test';
import { ERAS } from '../eras';
import { WORLD_BOUNDS, WORLD_ROADS, WORLD_VENUES, coastX, gateOf } from './openWorldLayout';
import { rectDistance, terrainHeight } from './openWorldTerrain';

test('venue footprints never overlap', () => {
  for (const [i, a] of WORLD_VENUES.entries()) {
    for (const b of WORLD_VENUES.slice(i + 1)) {
      const apartX = Math.abs(a.x - b.x) >= a.halfX + b.halfX;
      const apartZ = a.z + a.zMax <= b.z + b.zMin || b.z + b.zMax <= a.z + a.zMin;
      assert.ok(apartX || apartZ, `${a.id} overlaps ${b.id}`);
    }
  }
});

test('every venue has an era, sits inside the world and on dry ground', () => {
  for (const v of WORLD_VENUES) {
    assert.ok(ERAS.some((e) => e.venue === v.id), v.id);
    assert.ok(v.x - v.halfX > WORLD_BOUNDS.minX && v.x + v.halfX < WORLD_BOUNDS.maxX, v.id);
    assert.ok(terrainHeight(v.x, v.z) > 0.9, v.id);
  }
});

test('roads reach every gate without crossing a footprint or the sea', () => {
  const problems = new Set<string>();
  for (const v of WORLD_VENUES) {
    const [gx, gz] = gateOf(v);
    if (v.id !== 'carondelet' && !WORLD_ROADS.some((road) => road.some(([x, z]) => Math.hypot(x - gx, z - gz) < 9))) problems.add(`no road to ${v.id}`);
  }
  for (const road of WORLD_ROADS) {
    for (let s = 1; s < road.length; s++) {
      const [ax, az] = road[s - 1];
      const [bx, bz] = road[s];
      for (let t = 0; t <= 1; t += 0.01) {
        const x = ax + (bx - ax) * t;
        const z = az + (bz - az) * t;
        const hit = WORLD_VENUES.find((v) => rectDistance(x, z, v, -0.5) === 0);
        if (hit) problems.add(`${hit.id} on road ${road[s - 1]} -> ${road[s]}`);
        if (x < coastX(z) && terrainHeight(x, z) < 0.6) problems.add(`sea at ${Math.round(x)},${Math.round(z)}`);
      }
    }
  }
  assert.deepEqual([...problems], []);
});
