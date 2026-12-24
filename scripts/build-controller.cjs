'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),cp=require('node:child_process');
const {version}=require('./release-time.cjs'),{assemble}=require('./assemble.cjs');
const root=path.resolve(__dirname,'..'),dist=path.resolve(root,'../mytool-dist');
const hosts={arena_pvp:'YDArenaPvP',dragontd:'YDDragonTD',bulwark:'YDBulwark'};

function prepare(name,source,panel,requested) {
  if(!Object.hasOwn(hosts,name))throw Error('Unknown controller');
  const test=new RegExp('window\\.'+hosts[name]+'\\.version==="([^"]+)"');
  const previous=panel.match(test)?.[1];
  const id=version(/^\d{12}$/.test(previous)?previous:'',requested);
  const declared=/\bversion:\s*'[^']+'/g;
  if(!previous||source.match(declared)?.length!==1)throw Error('Missing or ambiguous module version '+name);
  if(name==='arena_pvp')source=require('./arena-source.cjs')(source);
  const code=source.replace(declared,"version: '"+id+"'");
  new vm.Script(code);
  const pin=new RegExp('(mytool-dist[/@])[a-f0-9]{40}(/'+name+'\\.protected\\.js)','g');
  if((panel.match(pin)||[]).length<2)throw Error('Missing CDN pin '+name);
  return {id,code,update(sha){
    if(!/^[a-f0-9]{40}$/.test(sha))throw Error('Invalid commit');
    return panel.replace(test,match=>match.replace(previous,id)).replace(pin,(_,base,file)=>base+sha+file);
  }};
}

function build(name) {
  assemble(['console']);
  const src=path.join(root,name+'.js'),panel=path.join(root,'modules/console/activities/bulwark.jsinc');
  if(name==='arena_pvp')cp.execFileSync(process.execPath,['tests/cardwar-parity.cjs'],{cwd:root,stdio:'inherit'});
  const pack=prepare(name,fs.readFileSync(src,'utf8'),fs.readFileSync(panel,'utf8'));
  const ob=require(path.join(root,'build/node_modules/javascript-obfuscator'));
  const output=ob.obfuscate(pack.code,{target:'browser',compact:true,renameGlobals:false,stringArray:true,stringArrayEncoding:['base64'],controlFlowFlattening:false,deadCodeInjection:false,selfDefending:false,debugProtection:false}).getObfuscatedCode();
  new vm.Script(output);
  console.log(name,pack.id,output.length,'bytes');
  const push=process.argv.includes('--push');
  if(process.argv.includes('--local')){if(push)throw Error('Conflicting flags');return;}
  const files=[name+'.protected.js'];
  const git=args=>cp.execFileSync('git',args,{cwd:dist,encoding:'utf8'}).trim();
  if(push && git(['diff','--cached','--name-only']))throw Error('发布仓库暂存区不为空');
  fs.writeFileSync(path.join(dist,files[0]),output);
  if(name==='bulwark'){
    cp.execFileSync(process.execPath,[path.join(root,'scripts/build-bulwark-preview.js')],{cwd:root});
    fs.copyFileSync(path.join(root,'降魔技能优先级配置.html'),path.join(dist,'bulwark-config.html'));
    files.push('bulwark-config.html');
  }
  if(!push)return;
  git(['add','--',...files]);git(['commit','-m','build: '+name+' '+pack.id]);
  const sha=git(['rev-parse','HEAD']);
  git(['push','origin','HEAD:master']);
  fs.writeFileSync(panel,pack.update(sha));
  assemble(['console']);
  console.log('已更新网页模块引用，请发布网页运行包',sha);
}
module.exports={prepare,build};
if(require.main===module)build(process.argv[2]);
