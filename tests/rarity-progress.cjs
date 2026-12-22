const assert=require('node:assert/strict'),s=require('fs').readFileSync('starter.js','utf8');
const src=s.slice(s.indexOf('  let crystalTable'),s.indexOf('  async function runRarityAutoRecruit'))+
 s.slice(s.indexOf('  async function runRarityAutoTrain'),s.indexOf('  async function ensureRarityPreferredOutbound'));
async function scenario(stock,cap,wait=false,stall=false){
 let calls=0,loops=0,alive=true;
 const row={id:1,isActive:true,lv:0,isMaxStar:()=>true,isMaxLevel:()=>false,getLevelUpCostDataList:()=>[{costId:8,costCount:1}]};
 const g={Config:{KnightsItemConfig:{8:{name:'碎片'},9:{name:'星淬晶'}}},OpenBoxModel:{getItemCountById:id=>id===9?500:stock},RarityModel:{rarityDataMap:{1:row},sendUpgradeRequest(){}}};
 const state={runningFlags:{rarity_auto_recruit:wait},stopReasons:{}};
 const deps={translatedText:x=>x,dailyTaskStillAlive:()=>alive,recruitCapReached:()=>row.lv>=cap,
 artifactDailyNative(){calls++;if(!stall){row.lv++;stock--;}},dailyBatchState:state,
 setDailyStopReason:(k,text)=>state.stopReasons[k]={text},updateDailyRowBadge(){},addLog(){},errorText:String,
 disbandAndExchangeRarityShop(){},ensureRarityPreferredOutbound(){},sleep(ms){
 if(++loops>3000)throw Error('loop');
 if(wait&&ms===1500&&loops===1202)state.runningFlags.rarity_auto_recruit=false;
 if(wait&&ms===600){stock++;wait=false;}
 }};
 const [run,note]=Function(...Object.keys(deps),src+';return [runRarityAutoTrain,rarityProgressNote]')(...Object.values(deps));
 await run(g,1,false);return {calls,note:note(g)};
}
(async()=>{
 assert.equal((await scenario(1500,1205)).calls,1205);
 const late=await scenario(0,2,true);assert.equal(late.calls,1);assert.match(late.note,/星淬晶500.*升级缺碎片 0\/1/);
 const stalled=await scenario(2,2,false,true);assert.equal(stalled.calls,1);assert.match(stalled.note,/未变化/);
 console.log('PASS rarity progress');
})();
