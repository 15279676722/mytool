'use strict';
// Both platforms use exactly the same controller up to the HTML panel.
module.exports=function arenaSource(input){
  const src=input.replace(/^\uFEFF/,'').replace(/\r\n/g,'\n');
  const end=src.indexOf('  function openPanel(');
  if(end<0 || !src.slice(0,end).includes('__ARENA_REV__'))throw Error('Arena source boundary missing');
  const revision=require('node:crypto').createHash('sha256').update(src.slice(0,end)).digest('hex').slice(0,12);
  return src.replace('__ARENA_REV__',revision);
};
