const assert=require('node:assert/strict'),fs=require('fs');
const w={};Function('window',fs.readFileSync('chess-runner.js','utf8'))(w);
const L={getIndexByPos:p=>p.x+8*p.y},pos=i=>({x:i%8,y:Math.floor(i/8)});
const piece=(index,type)=>({index,type,pos:pos(index),side:2});
const board={SelfChessPiece:{...piece(0,6),side:1},EnemyChessPieces:{1:piece(1,7),9:piece(9,6),10:piece(10,6),8:piece(8,1)},
 getShowTipPointData:()=>[1,8].map(i=>({pos:pos(i)})),
 getAimPosByType(p){return p.side===1?[pos(9)]:[]}};
const best=()=>w.YDChessRunner.plan(board,L,{1:8,6:40,7:100},false)[0];
assert.equal(best().future,88);
assert.equal(best().index,1);
board.MoveType=2;
assert.equal(best().value,140);
board.Round=1000;
assert.equal(best().future,0);
board.getAimPosByType=p=>p.side===2?[pos(1)]:[];
assert.equal(best().index,8);
console.log('king cross, last turn, danger avoidance OK');
const {plan,secondStep}=w.YDChessRunner;
const choices={...board,MoveType:8,Round:100,EnemyChessPieces:{1:piece(1,1),9:piece(9,7)},
 getAimPosByType(p){return p.side===1&&p.index===8?[pos(9)]:[]}};
const points={1:8,6:40,7:100},main={checkCanMove:()=>true};
for(const Round of [940,970,997,998,999]){
  const loneKing={...choices,Round,MoveType:1,EnemyChessPieces:{1:piece(1,7)},getAimPosByType:()=>[]};
  assert.equal(plan(loneKing,L,points,false,'max')[0].index,1,'capture lone king at '+Round);
}
assert.equal(plan(choices,L,points,false)[0].index,8);
assert.equal(secondStep(choices,L,points,main).index,1);
choices.EnemyChessPieces[8]=piece(8,6);
assert.equal(secondStep(choices,L,points,main).index,8);
delete choices.EnemyChessPieces[8];
choices.getAimPosByType=p=>p.side===2?[pos(1)]:[];
assert.equal(secondStep(choices,L,points,main).index,8);
const line={...choices,MoveType:1,getShowTipPointData:()=>[{pos:pos(1)}],
 getAimPosByType:p=>p.side===1&&p.index===1?[pos(9)]:[],
 getRampageAimPos:()=>[{pos:pos(9)}],getRamPageRoadIndexs:()=>({enemyIndexs:[1,9]})};
assert.equal(plan(line,L,points,true)[0].skill,16);
line.getRampageAimPos=()=>[];
line.getAimPosByType=p=>p.side===1&&p.index===8?[pos(9)]:[];
line.getAnyWhereAimPos=()=>[{pos:pos(8)}];
assert.equal(plan(line,L,points,true)[0].skill,4);
console.log('second capture, retreat, multi-hit and proactive teleport OK');
assert.throws(()=>secondStep(choices,L,points,{checkCanMove:i=>i===1}),/安全落点/);

const endgame={...line,Round:1000,getAnyWhereAimPos:()=>[],getRampageAimPos:()=>[],
 EnemyChessPieces:{1:piece(1,1),9:piece(9,1),8:piece(8,7)},
 getShowTipPointData:()=>[1,8].map(i=>({pos:pos(i)})),
 getAimPosByType:p=>p.side===1&&p.index===1?[pos(9)]:[]};
const sweep=()=>plan(endgame,L,points,true,true)[0];
assert.equal(plan(endgame,L,points,true)[0].index,8);
assert.equal(sweep().via,1);
assert.equal(sweep().hits,2);
endgame.EnemyChessPieces={1:piece(1,1)};
assert.equal(plan(endgame,L,points,true)[0].skill,1);
assert.equal(sweep().skill,8);
endgame.EnemyChessPieces={63:piece(63,1)};
endgame.getAimPosByType=p=>p.side===1&&p.index===1?[pos(9),pos(33)]:[];
assert.equal(sweep().index,33);
assert.equal(sweep().skill,8);
endgame.getAimPosByType=p=>p.side===2?[pos(33)]:p.index===1?[pos(9),pos(33)]:[];
assert.equal(sweep().index,9);
assert.equal(plan(endgame,L,points,false,true)[0].skill,1);
console.log('sweep vs saving, reposition, unsafe landing, skills off OK');
