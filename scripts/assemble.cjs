'use strict';
// These fragments share lexical scope. Never insert delimiters or run a formatter here.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const targets = {starter:'starter.js', console:'console.js', fleet:'fleet-launcher/launcher.js'};
const lf = s => s.replace(/\r\n/g, '\n');
const hash = s => crypto.createHash('sha256').update(lf(s)).digest('hex');

function plan(dir, key, previous) {
  if (!Object.hasOwn(targets,key)) throw Error('Unknown target '+key);
  const base = path.join(dir,'modules',key);
  const order = JSON.parse(fs.readFileSync(path.join(base,'order.json'),'utf8'));
  if (!Array.isArray(order) || !order.length || new Set(order).size!==order.length)
    throw Error(key+' invalid or duplicate parts');
  const files = fs.readdirSync(base,{recursive:true}).filter(f=>f.endsWith('.jsinc'));
  if (files.length!==order.length || files.some(f=>!order.includes(f.split(path.sep).join('/'))))
    throw Error(key+' check order.json for missing or unused files');
  const file = path.join(dir,targets[key]);
  const old = fs.existsSync(file) ? fs.readFileSync(file,'utf8') : null;
  const raw = order.map(f=>fs.readFileSync(path.join(base,f),'utf8')).join('');
  const text = (old??raw).includes('\r\n') ? lf(raw).replace(/\n/g,'\r\n') : lf(raw);
  new vm.Script(text,{filename:file});
  if (old!==null && old!==text && hash(old)!==previous)
    throw Error(targets[key]+' has local edits. Merge them into modules/'+key+' first. No overwrite.');
  return {file,text,changed:old!==text,digest:hash(text),count:order.length};
}

function assemble(keys=Object.keys(targets),check=false,dir=root) {
  const lock=path.join(dir,'modules','outputs.json');
  const before=JSON.parse(fs.readFileSync(lock,'utf8'));
  const next={...before};
  const plans=keys.map(k=>plan(dir,k,before[k]));
  for (const [i,p] of plans.entries()) {
    const key=keys[i];
    if(check && (p.changed || p.digest!==before[key])) throw Error('Run node scripts/assemble.cjs '+key);
    if(p.changed) fs.writeFileSync(p.file,p.text);
    next[key]=p.digest;
  }
  if(JSON.stringify(next)!==JSON.stringify(before)) fs.writeFileSync(lock,JSON.stringify(next,null,2)+'\n');
  return plans;
}
module.exports={assemble};
if(require.main===module) {
  const args=process.argv.slice(2),keys=args.filter(k=>k!=='--check');
  for(const p of assemble(keys.length?keys:undefined,args.includes('--check')))
    console.log(path.basename(p.file),p.count,'parts',p.changed?'updated':'identical',p.digest.slice(0,12));
}
