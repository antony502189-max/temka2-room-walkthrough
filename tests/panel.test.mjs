import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {panels,construction,exhibitView} from '../src/panel-layout.js';
import {createNavigation} from '../src/navigation_region.mjs';
const load=relative=>JSON.parse(readFileSync(new URL(relative,import.meta.url)));
test('Both niches flank the door, the display view is navigable, and the relief sits inside the collision margin',()=>{
  const [left,right]=panels;
  assert(left.origin[2]-left.width>=9.175);
  assert(right.origin[2]<=5.735);
  const nav=load('../assets/navigation.json');
  assert(createNavigation(nav).contains(exhibitView.position[0],exhibitView.position[2]));
  assert(construction.standoff+construction.acrylic+.015<nav.player_radius);
});
test('The measured artwork has six wave traces and eight raised symbols including the map',()=>{
  const traces=load('../assets/belarus/reference/traces.json');
  assert.equal(traces.left.relief.length,3);
  assert.equal(traces.right.relief.length,5);
  for(const {id} of panels){
    assert.equal(traces[id].tracks.length,3);
    for(const rail of traces[id].tracks){
      assert(rail.length>=7);
      for(const [top,bottom] of rail){assert(top[1]>bottom[1]);assert([...top,...bottom].every(Number.isFinite));}
    }
  }
});
