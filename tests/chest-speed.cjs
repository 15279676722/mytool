const assert=require('node:assert/strict'),fs=require('fs');
const src=fs.readFileSync('starter.js','utf8');
const prefix=src.slice(src.indexOf('  var nextSlowChestAt='),src.indexOf('    chestRequestRunning = true;',src.indexOf('  var nextSlowChestAt=')));
let now=10000,fast=false;
const ob={Rpc(){},getItemCountById:()=>100,getOpenList:()=>[],getBoxTier:()=>1,getChestCount:()=>15};
const open=Function('window','Date','fastOpenEnabled',
 'let chestRequestRunning=false,sellRequestRunning=false,keepEquipRunning=false,OPEN_BOX_ITEM_ID=1,lastKnownBoxTier=1,chestBatchCap=50,lastChestFailure,currentChestOpenStrategy=()=>"normal";'+prefix+'return openCount;}return ()=>openTaskChest(null,null,true,true)')({GameGlobalYDXZ:{OpenBoxModel:ob}},{now:()=>now},()=>fast);
assert.equal(open(),15); now+=1999; assert.equal(open(),false);
now++;assert.equal(open(),15);fast=true;assert.equal(open(),50);
console.log('PASS slow batch, cooldown and fast toggle');
