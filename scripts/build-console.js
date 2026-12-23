/* Publish a console runtime first, then pin the loader to that immutable commit. */
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),cp=require('child_process');
const root=path.resolve(__dirname,'..'),dist=path.resolve(root,'..','mytool-dist');
const ob=require(path.join(root,'build/node_modules/javascript-obfuscator'));
const git=args=>cp.execFileSync('git',args,{cwd:dist,encoding:'utf8'}).trim();
const label=process.argv.find(x=>x.startsWith('--label='))?.slice(8)||'console-pet-growth';
require('./assemble.cjs').assemble(['console']);
const files=['pet-growth.js','pet-growth-panel.js','chess-runner.js','activity-draw.js','home-runner.js','console.js'];
const {shared,hash}=require('./console-source.cjs');
new vm.Script(shared);
const source=shared+'\n'+files.map(f=>{const s=fs.readFileSync(path.join(root,f),'utf8');new vm.Script(s,{filename:f});return s;}).join('\n;\n');
const local=process.argv.includes('--local');
if(local && process.argv.includes('--push')) throw Error('Cannot push a local build');
const time=require('./release-time.cjs');
const publishing=process.argv.includes('--push');
const prior=publishing && fs.readFileSync(path.join(dist,'loader.js'),'utf8').match(/const release = (\d+);/)?.[1];
if(publishing&&!prior)throw Error('无法读取旧版网页版本号');
const build=time.version(prior && time.stamp(prior));
console.log('网页版本',build);
const result=ob.obfuscate('window.__YD_CONSOLE_BUILD__=window.__YD_RUNTIME_BUILD__='+JSON.stringify(build)+';\n'+source,{target:'browser',compact:true,simplify:true,renameGlobals:false,identifierNamesGenerator:'hexadecimal',stringArray:true,stringArrayEncoding:['base64'],stringArrayThreshold:0.75,controlFlowFlattening:false,deadCodeInjection:false,selfDefending:false,debugProtection:false}).getObfuscatedCode();
new vm.Script(result);
const output=local?path.join(root,'build','console-app'):dist;
fs.mkdirSync(output,{recursive:true});
fs.writeFileSync(path.join(output,'console.protected.js'),result,'utf8');
console.log('Shared console core',hash);
console.log('Built console:',result.length,'bytes');
if(process.argv.includes('--push')){
 if(!process.argv.some(x=>x.startsWith('--note=')&&x.length>7))throw Error('请填写更新说明 --note=');
 git(['add','--','console.protected.js']);git(['commit','-m','build: '+label]);
 const sha=git(['rev-parse','HEAD']),loader=path.join(dist,'loader.js'),s=fs.readFileSync(loader,'utf8');
 const notes=process.argv.filter(x=>x.startsWith('--note=')).map(x=>x.slice(7));

 const next=s.replace(/const releaseNotes = .*?;\r?\n/,()=> 'const releaseNotes = '+JSON.stringify(notes)+';\n').replace(/const release = (\d+);/,(_,n)=>'const release = '+time.epoch(build)+';').replace(/(const base = 'https:\/\/raw\.githubusercontent\.com\/15279676722\/mytool-dist\/)[0-9a-f]{40}(';)/,'$1'+sha+'$2');
 if(!next.includes("mytool-dist/"+sha+"'")||!next.includes("const release = "+time.epoch(build)+";"))throw Error('Loader pin not found');
 fs.writeFileSync(loader,next,'utf8');new vm.Script(next);
 git(['add','--','loader.js']);git(['commit','-m','chore: pin console loader to '+label]);git(['push','origin','master']);console.log('Published console runtime',sha);
}
