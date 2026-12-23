'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),cp=require('child_process');
const root=path.resolve(__dirname,'..'),dist=path.resolve(root,'..','mytool-dist'),ob=require(path.join(root,'build/node_modules/javascript-obfuscator'));
const source=fs.readFileSync(path.join(root,'bulwark.js'),'utf8');new vm.Script(source);
const output=ob.obfuscate(source,{target:'browser',compact:true,renameGlobals:false,stringArray:true,stringArrayEncoding:['base64'],controlFlowFlattening:false,deadCodeInjection:false,selfDefending:false,debugProtection:false}).getObfuscatedCode();
new vm.Script(output);fs.writeFileSync(path.join(dist,'bulwark.protected.js'),output,'utf8');console.log('Built bulwark:',output.length,'bytes');
cp.execFileSync(process.execPath,[path.join(root,'scripts/build-bulwark-preview.js')],{cwd:root});
fs.copyFileSync(path.join(root,'降魔技能优先级配置.html'),path.join(dist,'bulwark-config.html'));
if(process.argv.includes('--push')){
 const {assemble}=require('./assemble.cjs');assemble(['console']);
 const git=args=>cp.execFileSync('git',args,{cwd:dist,encoding:'utf8'}).trim();
 git(['add','--','bulwark.protected.js','bulwark-config.html']);git(['commit','-m','feat: opening skill reroll with real defeat and restart']);
 const sha=git(['rev-parse','HEAD']),file=path.join(root,'modules/console/activities/bulwark.jsinc'),s=fs.readFileSync(file,'utf8');
 const next=s.replace(/15279676722\/mytool-dist\/[0-9a-f]{40}\/bulwark\.protected\.js/,'15279676722/mytool-dist/'+sha+'/bulwark.protected.js');
 if(next===s)throw Error('Console bulwark pin not found');fs.writeFileSync(file,next,'utf8');assemble(['console']);git(['push','origin','master']);console.log('Published bulwark runtime',sha);
}
