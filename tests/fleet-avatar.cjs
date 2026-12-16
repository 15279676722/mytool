const fs=require('fs'),assert=require('node:assert/strict');
const source=fs.readFileSync('starter.js','utf8');
const g={actorModel:{actorID:'role_12'},OpenBoxModel:{info:{headid:1}},SettingModel:{getNormalHeadIds:()=>[1,2],getSpecHeadDataList:()=>[{title:'extra'},{headIdList:[2,3]}]},Config:{HeadIconConfig:{1:{icon:'a'},2:{icon:'b'},3:{icon:'c'}}}};
const window={GameGlobalYDXZ:g,UserInfo:{ServerID:9000},RES:{getRes:key=>({bitmapData:{source:{}},$bitmapWidth:64,$bitmapHeight:64})}};
const document={createElement:()=>({getContext:()=>({drawImage(){}}),toDataURL:()=>'data:image/png;base64,AA=='})};
let calls=0,success=false;
g.OpenBoxModel.sendSwitchHeadId=function(id){
 assert.equal(id,3);calls++;
 if(success){this.info.headid=id;this.info.headurl='';this.info.headSwitched=true}
};
const command=Function('window','document','islandCharacterOnline',source.slice(source.indexOf('  const avatarImages='),source.indexOf('  function getFleetSnapshot()'))+';return avatarCommand')(window,document,()=>true);
(async()=>{
 const list=await command('avatar_list',{});
 assert.deepEqual(list.choices.map(a=>a.id),[1,2,3]);assert(list.current.avatarImage);
 const p={id:3,server:list.server,actor:list.actor,previous:1,custom:0},change=p=>command('avatar_set',p);
 await assert.rejects(change({...p,id:4}),/未解锁/);
 await assert.rejects(change({...p,actor:'13'}),/变化/);
 assert.equal(calls,0);
 await assert.rejects(change(p),/当前头像未更新/);assert.equal(g.OpenBoxModel.info.headid,1);
 success=true;
 const first=change(p);await assert.rejects(change(p),/重复/);
 const result=await first;assert(result.submitted);assert.equal(result.current.avatarId,3);assert.equal(calls,2);
 console.log('PASS avatar preview, unlocked, identity, refusal, duplicate and success');
})();
