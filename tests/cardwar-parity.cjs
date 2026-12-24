'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n');
const web=require('../scripts/build-controller.cjs').prepare('arena_pvp',read('arena_pvp.js'),read('console.js'),'209912312359').code;
const shared=web.slice(0,web.indexOf('  function openPanel('));
const native=require('../scripts/android-modes.cjs')(read);
assert.ok(native.includes(shared),"安卓与网页决策源码不一致");
const revision=shared.match(/arenaRevision = '([a-f0-9]+)'/)[1];
// Expose the shared test seam only inside the VM. No game or network access.
const mobile=native.slice(native.indexOf(shared)).split('w.YDNativeModes.arena=')[0]+
 'w.YDArenaPvP={_testCardWar:{chooseCardWarMulliganIndices,planSelfCardWarRecords,buildAutoShuDeck,ensureAutoShuDeckApplied}};})(window);';
const legacy=require('../build/node_modules/esbuild').transformSync(mobile,{target:'chrome63'}).code;
const suite=read('tests/cardwar-shu.cjs');
function run(code,old){
  const trace=[];
  const harness={runInNewContext(src,ctx){
    vm.runInNewContext((old?'Array.prototype.flat=undefined;Array.prototype.flatMap=undefined;':'')+src,ctx);
    const api=ctx.YDArenaPvP._testCardWar;
    for(const k of Object.keys(api)){
      const original=api[k];
      api[k]=(...args)=>{
        const value=original(...args);
        if(value?._planSummary?.includes('回退'))throw Error(value._planSummary);
        trace.push(JSON.stringify([k,value,value?._planSummary]));
        return value;
      };
    }
  }};
  vm.runInNewContext(suite,{require:n=>n==='fs'?{readFileSync:()=>code}:n==='vm'?harness:require(n),console:{log(){}}});
  assert.ok(trace.length>15);
  return trace;
}
const expected=run(web,false);
assert.deepEqual(run(legacy,true),expected);
console.log('PASS 群雄双端策略',revision,expected.length,'项决策一致');
