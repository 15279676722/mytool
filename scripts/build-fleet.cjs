'use strict';
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const time=require('./release-time.cjs');
const root=path.resolve(__dirname,'..'),dir=path.join(root,'fleet-launcher');
const [starter]=require('./assemble.cjs').assemble(['starter','fleet']);
const version=time.version();
const record=path.join(root,'modules','published-starter.json');
const prior=fs.existsSync(record)?JSON.parse(fs.readFileSync(record,'utf8')):null;
const embedded=prior?.digest===starter.digest?prior.version:version;
time.epoch(embedded);
const config=JSON.parse(fs.readFileSync(path.join(dir,'sea-config.json'),'utf8'));
const work=fs.mkdtempSync(path.join(dir,'.sea-build-'));
try {
  const metadata=path.join(work,'versions.json');
  fs.writeFileSync(metadata,JSON.stringify({version,embedded}));
  config.assets.versions=metadata;
  const file=path.join(work,'sea.json');
  fs.writeFileSync(file,JSON.stringify(config));
  cp.execFileSync(process.execPath,['--experimental-sea-config',file],{cwd:dir,stdio:'inherit'});
  console.log('总控版本',version,'内置起号版本',embedded);
} finally {
  fs.rmSync(work,{recursive:true,force:true});
}
