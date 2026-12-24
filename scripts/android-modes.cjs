'use strict';
// Package the web controllers without their HTML views. Fail on changed boundaries.
module.exports=function(read){
 function cut(src,a,b){
   const start=src.indexOf(a),end=src.indexOf(b,start+a.length);
   if(start<0||end<0)throw Error('Missing web controller boundary '+a+' / '+b);
   return src.slice(start,end);
 }
 function prefix(s,b){return cut(s,'(function',b)}
 const a=require('./arena-source.cjs')(read('arena_pvp.js')),d=read('dragontd.js'),b=read('bulwark.js'),c=read('chess-runner.js'),s=read('console.js');
 const api=(name,body)=>`w.YDNativeModes.${name}={${name==='arena'?'cardWarReport:()=>({arenaRevision,total:cwStats,summary:measureProbe(samples),groups:probeGroups(samples),samples,warning:probeWarning}),clearCardWar:()=>{if(state.running||state.busy)return false;stopObservation();samples=[];cwStats=defaultCwStats();saveProbe();saveCwStats();return true},minionStats:()=>mnStats,resetMnStats,towerDefaults:DEFAULT_DT_HEROES.slice(),towerChoices:()=>listDtSelectableHeroes(w.GameGlobalYDXZ),':''}stop,status:()=>({running:state.running,action:state.action,busy:state.busy}),start(opts){
   if(state.running||state.busy)throw Error("上一轮仍在结算");
   cfg=Object.assign(defaults(),opts);
   ${body}
 }};})(window);`;
 const arena=prefix(a,'  function openPanel(')+api('arena','cfg.mnOvernightGuard=false;startMode(opts.mode);');
 const dragon=prefix(d,'  function openPanel(')+api('dragon',cut(d,'      try { getEnv(); } catch','    };\n    f(\'[data-dt-stop]'));
 const ancient=prefix(b,'  function openPanel(').replace('if (state.buyBusy) return','if (!cfg.allowPacks) return {ok:false,msg:"未开启礼包补购"}; if (state.buyBusy) return')+
   api('ancient','const g=game();cleanCfg(g);'+cut(b,'      let mode = \'normal\';','\n    }\n\n    field(\'[data-opening-enabled]'));
 const chess=prefix(c,'  function mount(')+`
 w.YDNativeModes.chess=async function(opts,host,log){
   const retry=()=>{throw Error("请进入千里独行活动")};
   const confirm=()=>{throw Error("有未确认订单，请核对后再补购")};
   const getMode=()=>opts.mode, $=id=>({value:opts[id],checked:!!opts[id]});
   `+cut(c,'    const g=w.GameGlobalYDXZ,C=g?.Config,B=C?.ChessBaseConfig','    wrap.insertAdjacentHTML')+`
   for(const x of packs)x.input={checked:opts.prices.includes(x.cost)};
   `+cut(c,'    const wait=ms=>','    $(\'play\').onclick=')+
   cut(c,'      const mode=getMode(),sweep=', '      finally{busy=false;host.stop()').replace(/wrap\.querySelectorAll[^;]+;/g,'')+`
   finally{host.stop()}
 };})(window);`;
 const star=`window.YDNativeModes.sea=async function(opts,alive,uiLog){
   const st={};
 `+cut(s,'      var g=window.GameGlobalYDXZ,am=g&&g.OpenBoxActivityModel;\n      var act=am&&typeof am.GetActivityDataByType==="function"?am.GetActivityDataByType(64)','    }catch(e){\n      st.textContent="海底寻宝出错')
 .replaceAll('STOP.starWish','(!alive())').replace('if(it.payId>0){','if(it.payId>0){if(!opts.allowPacks)continue;')+'};';
 const pet=cut(read('pet-growth.js'),'  function rechargeModel(game)','  return {create:create,packs:PACKS');
 const secret="(function(window){"+cut(s,'  function collectSecret648GiftRows()', '  function openSecret648GiftPanel()')
   .replace('STOP[kind]||!ACTIVE[kind]||!__consoleAllowed()||!featureAllowed("secret648Gift")','!kind.alive()')
   .replaceAll('uiLog(', 'kind.log(').replace('try{renderConsole();}catch{}','')
   .replaceAll('yd_secret_648_receipt:', 'jq_secret_648_receipt:')
   .replace('signal:AbortSignal.timeout(30000)','signal:typeof AbortSignal!=="undefined"&&AbortSignal.timeout?AbortSignal.timeout(30000):undefined')+
   "window.YDNativeModes.secret={identity:secretIdentity,units:secretUnits,refill:refillSecret648,busy:()=>secret648Busy};})(window);";
 return ['window.YDNativeModes={};',secret,'(function(){'+pet+'window.YDPetGrowth={rechargeModel};})();',arena,dragon,ancient,chess,star,read('activity-draw.js')].join('\n;');
};
