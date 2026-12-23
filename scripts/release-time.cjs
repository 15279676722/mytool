'use strict';
// Public IDs use China standard time. JQA1 and existing loaders require 12 digits.
function stamp(ms=Date.now()) {
  return new Date(Number(ms)+8*3600000).toISOString().slice(0,16).replace(/\D/g,'');
}
function epoch(id) {
  const parts=/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)$/.exec(id);
  if(!parts)throw Error('版本格式应为 YYYYMMDDHHmm');
  const [,y,m,d,h,i]=parts;
  const ms=Date.UTC(+y,+m-1,+d,+h-8,+i);
  if(stamp(ms)!==String(id))throw Error('无效的北京时间 '+id);
  return ms;
}
function version(previous='',id=stamp()) {
  epoch(id);
  if(previous && Number(id)<=Number(previous))throw Error('版本 '+id+' 必须晚于 '+previous+'，请检查系统时间或等到下一分钟');
  return id;
}
module.exports={stamp,epoch,version};
if(require.main===module)console.log(stamp());
