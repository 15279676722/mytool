'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const time=require('../scripts/release-time.cjs');
const {prepare}=require('../scripts/build-controller.cjs');
assert.equal(time.stamp(Date.parse('2026-12-31T16:01:59Z')),'202701010001');
assert.equal(time.epoch('202701010001'),Date.parse('2026-12-31T16:01:00Z'));
assert.throws(()=>time.epoch('202602290000'));
assert.throws(()=>time.version('202612230001','202612230001'));
assert.throws(()=>time.version('202612230001','202612222359'));
const panel=fs.readFileSync('console.js','utf8');
for(const name of ['arena_pvp','bulwark','dragontd']){
 const id='209912312359',sha='c'.repeat(40);
 const source=fs.readFileSync(name+'.js','utf8');
 const pack=prepare(name,source,panel,id);
 assert(pack.code.includes("version: '"+id+"'"));
 const updated=pack.update(sha);
 assert(updated.includes('version==="'+id+'"'));
 assert.equal(updated.split(sha+'/'+name+'.protected.js').length,panel.split('/'+name+'.protected.js').length);
 assert.throws(()=>prepare(name,source,updated,id));
}
console.log('PASS Beijing stamps, rollback, module cache and CDN pins');
