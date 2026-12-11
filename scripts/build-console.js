/* Publish a console runtime first, then pin the loader to that immutable commit. */
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),cp=require('child_process');
const root=path.resolve(__dirname,'..'),dist=path.resolve(root,'..','mytool-dist');
const ob=require(path.join(root,'build/node_modules/javascript-obfuscator'));
const git=args=>cp.execFileSync('git',args,{cwd:dist,encoding:'utf8'}).trim();
const label=process.argv.find(x=>x.startsWith('--label='))?.slice(8)||'console-pet-growth';
const files=['pet-growth.js','pet-growth-panel.js','console.js'];
const source=files.map(f=>{const s=fs.readFileSync(path.join(root,f),'utf8');new vm.Script(s,{filename:f});return s;}).join('\n;\n');
const build='20261211-'+label;
const result=ob.obfuscate('window.__YD_RUNTIME_BUILD__='+JSON.stringify(build)+';\n'+source,{target:'browser',compact:true,simplify:true,renameGlobals:false,identifierNamesGenerator:'hexadecimal',stringArray:true,stringArrayEncoding:['base64'],stringArrayThreshold:0.75,controlFlowFlattening:false,deadCodeInjection:false,selfDefending:false,debugProtection:false}).getObfuscatedCode();
new vm.Script(result);fs.writeFileSync(path.join(dist,'console.protected.js'),result,'utf8');
console.log('Built console:',result.length,'bytes');
if(process.argv.includes('--push')){
 git(['add','--','console.protected.js']);git(['commit','-m','build: '+label]);
 const sha=git(['rev-parse','HEAD']),loader=path.join(dist,'loader.js'),s=fs.readFileSync(loader,'utf8');
 const next=s.replace(/(const base = 'https:\/\/raw\.githubusercontent\.com\/15279676722\/mytool-dist\/)[0-9a-f]{40}(';)/,'$1'+sha+'$2');
 if(next===s)throw Error('Loader pin not found');
 fs.writeFileSync(loader,next,'utf8');new vm.Script(next);
 git(['add','--','loader.js']);git(['commit','-m','chore: pin console loader to '+label]);git(['push','origin','master']);console.log('Published console runtime',sha);
}
