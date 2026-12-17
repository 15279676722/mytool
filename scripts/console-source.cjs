'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.resolve(root, file),'utf8').replace(/\r\n/g,'\n');
const core = read('shared/console-core.js');
const hash = crypto.createHash('sha256').update(core).digest('hex').slice(0,12);
const shared = 'window.YDConsoleDigest=' + JSON.stringify(hash) + ';\n' + core + '\n;';
function androidSource(file) {
  const overlay = read(file);
  if (!overlay.includes('YDAndroidConsole')) throw Error('Android panel integration missing');
  const ctx = {window:{}};
  vm.runInNewContext(read('../mytool-dist/feature_control.js'), ctx, {timeout:1000});
  const {controlVersion,enabled,allowedServerIds,features} = ctx.window.YDFeatureControl;
  if (!Array.isArray(allowedServerIds) || !features || !controlVersion) throw Error('Invalid feature policy');
  const policy = JSON.stringify({controlVersion,enabled,allowedServerIds,features});
  return shared+'\nwindow.YDAppPolicy='+policy+';\n'+read('android/console-host.js')+'\n;'+overlay;
}
module.exports={shared,hash,androidSource};
