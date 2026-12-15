const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),skills=require('../bulwark-skills.json');
const config={
  KnightsLangConfig:{},
  BulwarkBaseConfig:{maxRow:7,maxCol:5},
  BulwarkHeroConfig:{
    1001:{1:{shapeId:1}},
    1002:{1:{shapeId:8}},
    1003:{1:{shapeId:9}},
    1005:{1:{shapeId:6}},
    1101:{1:{shapeId:2}},
    1004:{1:{shapeId:2}},
    1006:{1:{shapeId:9}}
  },
  BulwarkShapeConfig:{
    1:{shape:[[0,0]]},
    2:{shape:[[0,0],[0,1]]},
    6:{shape:[[0,0],[1,0],[1,1]]},
    8:{shape:[[0,0],[0,1],[1,1]]},
    9:{shape:[[0,0],[0,1],[1,0],[1,1]]}
  },
  BulwarkAbilityConfig:Object.fromEntries(skills.map(a=>[a.id,{...a,param:{id:a.heroId}}]))
};
const source=fs.readFileSync(path.join(root,'bulwark.js'),'utf8');
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>降魔技能优先级配置</title><body style="margin:0;background:#0b151b;color:#d9e8eb;font-family:system-ui"><script>window.GameGlobalYDXZ={Config:${JSON.stringify(config)},BulwarkModel:{}};</script><script>${source.replace(/<\/script/gi,'<\\/script')}</script><script>
document.getElementById('yd_bulwark_launcher').remove();
const p=document.getElementById('yd_bulwark_automation');
p.style.cssText='position:relative;margin:28px auto;width:min(960px,96vw);padding:24px;background:#111e24;color:#d9e8eb;border:1px solid #506d6a;border-radius:16px;font:14px/1.55 system-ui;box-sizing:border-box';
p.querySelector('[data-start]').remove();p.querySelector('[data-stop-run]').remove();p.querySelector('[data-hide]').remove();
p.querySelector('[data-opening-start]').remove();p.querySelector('[data-opening-stop]').remove();
p.querySelector('[data-status]').textContent='全部35个技能 · 修改后可导出，在游戏内控制台导入使用';
p.querySelector('[data-logs]').style.display='none';p.querySelector('[data-skills]').style.maxHeight='none';
</script></body></html>`;
fs.writeFileSync(path.join(root,'降魔技能优先级配置.html'),html);
console.log('Built standalone configuration page with '+skills.length+' skills');
