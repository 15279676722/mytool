'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {assemble} = require('../scripts/assemble.cjs');
const original = assemble(undefined,true);
const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'yd-modules-'));
try {
  const base=path.resolve(__dirname,'../modules');
  for(const name of fs.readdirSync(base,{recursive:true})) {
    const dest=path.join(dir,'modules',name);
    if(fs.statSync(path.join(base,name)).isDirectory())fs.mkdirSync(dest,{recursive:true});
    else fs.writeFileSync(dest,fs.readFileSync(path.join(base,name)));
  }
  fs.mkdirSync(path.join(dir,'fleet-launcher'));
  const copy=assemble(undefined,false,dir);
  for(const [i,p] of copy.entries()) assert.deepEqual(fs.readFileSync(p.file),fs.readFileSync(original[i].file));
  const fragment=path.join(dir,'modules/starter/growth/hunting.jsinc');
  fs.appendFileSync(fragment,'// test\n');
  assert.throws(()=>assemble(['starter'],true,dir),/Run node/);
  assert.equal(assemble(['starter'],false,dir)[0].changed,true);
  assert.equal(assemble(['starter'],true,dir)[0].changed,false);
  fs.appendFileSync(copy[0].file,'// user edit\n');
  assert.throws(()=>assemble(['starter'],false,dir),/local edits/);
  assert.ok(fs.readFileSync(copy[0].file,'utf8').endsWith('// user edit\n'));
  fs.appendFileSync(fragment,'function (');
  assert.throws(()=>assemble(['starter'],false,dir),SyntaxError);
  console.log('PASS round-trip, edit, conflict and syntax checks');
} finally {
  fs.rmSync(dir,{recursive:true,force:true});
}
