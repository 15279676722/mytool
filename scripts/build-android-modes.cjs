'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto'),zlib=require('node:zlib');
const root=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.resolve(root,f),'utf8').replace(/^\uFEFF/,'').replace(/\r\n/g,'\n');
function build(){
 const ctx={window:{}};
 vm.runInNewContext(read('../mytool-dist/feature_control.js'),ctx,{timeout:1000});
 const {enabled,allowedServerIds,features}=ctx.window.YDFeatureControl;
 const source=read(process.env.YD_APP_BASE||'android/app-base.js');
 if(!source.includes('全分类礼包 · 多选购买')||!source.includes('jqAssistantReady'))throw Error('Expected signed app with the original gift center');
 const overlay='window.createModePanel='+read('android/modes-panel.js')+';\n'+source;
 const src='window.YDAppPolicy='+JSON.stringify({enabled,allowedServerIds,features})+';\n'+require('./android-modes.cjs')(read)+';\n'+overlay;
 new vm.Script(src);
 return require('../build/node_modules/esbuild').transformSync(src.replaceAll('signal:AbortSignal.timeout(30000)','signal:typeof AbortSignal!=="undefined"&&AbortSignal.timeout?AbortSignal.timeout(30000):undefined'),{target:'chrome63',legalComments:'none'}).code;
}
module.exports=build;
if(require.main===module){
 require('node:child_process').execFileSync(process.execPath,['tests/cardwar-parity.cjs'],{cwd:root,stdio:'inherit'});
 const time=require('./release-time.cjs');
 const current=path.join(root,'../mytool-dist/android/assistant.jqa');
 const prior=fs.existsSync(current)?fs.readFileSync(current).subarray(4,16).toString('ascii'):'';
 if(prior&&!/^\d{12}$/.test(prior))throw Error('安卓旧版本无法识别');
 const version=time.version(prior,process.argv[2]||time.stamp());
 require('./assemble.cjs').assemble(['console']);
 const base=path.resolve(root,process.env.YD_OVERLAY||'../../安卓/automation-overlay');
 const code=require('../build/node_modules/javascript-obfuscator').obfuscate(build(),{compact:true,simplify:false,renameGlobals:false,stringArray:false,controlFlowFlattening:false,deadCodeInjection:false}).getObfuscatedCode();
 new vm.Script(code);
 const data=Buffer.concat([Buffer.from('JQA1'+version),zlib.gzipSync(Buffer.from(code))]);
 const sig=crypto.sign('sha256',data,fs.readFileSync(path.resolve(base,'../keys/jq-overlay-private.pem')));
 const key=crypto.createPublicKey({key:Buffer.from(read(base+'/hotfix/OverlayKey.java').split('"')[1],'base64'),format:'der',type:'spki'});
 if(!crypto.verify('sha256',data,key,sig)||data.length+sig.length>1048576||Buffer.byteLength(code)>4194304)throw Error('Invalid package');
 const out=path.resolve(root,'build/console-app/'+version+'.jqa');
 fs.writeFileSync(out,Buffer.concat([data,sig]));
 console.log(out, data.length+sig.length);
}
