const fs=require('fs'),assert=require('node:assert/strict');
const s=fs.readFileSync('../mytool-dist/loader.js','utf8');
const src=s.slice(s.indexOf('async function newestLoader'),s.indexOf('async function approveUpdate'));
const get=fetch=>Function('fetch',src+';return newestLoader')(fetch);
const version=Number(s.match(/const release = (\d+);/)[1]);
const bases=code=>Function(code.slice(code.indexOf('const base ='),code.indexOf('const controlUrls'))+';return versionBases')();
const sha=s.match(/const base = '.*\/([a-f0-9]{40})'/)[1];
for(const code of [s,s.replace(sha,'a'.repeat(40))]){
 const urls=bases(code);
 assert.equal(urls.length,3);
 assert(urls.every(url=>url.endsWith(urls[2].split('/').pop())));
}
const response=code=>({ok:true,text:async()=>code});
(async()=>{
  for(const values of [[version,version+2],[version+2,version],[version,version,version+2]]){
    const seen=new Set();
    const result=await get(async url=>{
      seen.add(url);
      return response(s.replace('const release = '+version+';', 'const release = '+(values[seen.size-1]||version)+';'));
    })();
    assert.equal(seen.size,3);
    assert.equal(result.version,version+2);
  }
  let timedOut=false;
  const abort=new AbortController();
  const timer=setTimeout(()=>abort.abort(),40);
  const result=await get(async(url,{signal})=>{
    if(url.includes('refs/heads'))return new Promise((_,reject)=>signal.addEventListener('abort',()=>{
      timedOut=true;
      reject(Error('timeout'));
    }));
    return response(s);
  })(abort.signal);
  clearTimeout(timer);
  assert(timedOut);
  assert.equal(result.version,version);
  const invalid='<html>const release = 9999999999999;</html>';
  assert.equal((await get(async url=>response(url.includes('refs/heads')?s:invalid))()).version,version);
  await assert.rejects(get(async()=>response(invalid))());
  await assert.rejects(get(async()=>({ok:false,status:403}))());
  console.log('version order, timeout, invalid HTML, all offline PASS');
})().catch(e=>{console.error(e);process.exitCode=1});
