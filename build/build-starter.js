#!/usr/bin/env node
// 起号脚本发布：mytool/starter.js -> mytool-dist/starter.protected.js
//
// 用法（在 mytool/build 目录）：
//   node build-starter.js --label soul-inlay-01          只构建，不提交
//   node build-starter.js --label soul-inlay-01 --push   构建 + 两次提交 + 推送 mytool-dist
//
// 发布流程与历史保持一致：
//   1) build: <label>                       只更新 starter.protected.js
//   2) chore: bump loader to <版本> (<label>) 把 starter_loader.js 的 commit 指向第 1 步
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { execFileSync } = require("child_process");
const JavaScriptObfuscator = require("javascript-obfuscator");

const SOURCE = path.resolve(__dirname, "..", "starter.js");
const DIST_DIR = path.resolve(__dirname, "..", "..", "mytool-dist");
const OUTPUT = path.join(DIST_DIR, "starter.protected.js");
const LOADER = path.join(DIST_DIR, "starter_loader.js");

function arg(name) {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const push = process.argv.includes("--push");
const label = arg("--label") || "build";

const {version}=require('../scripts/release-time.cjs');
function git(args, cwd) {
  return execFileSync("git", args, { cwd: cwd || DIST_DIR, encoding: "utf8" }).trim();
}

// ---------- 1. 构建 ----------
const prior = push && fs.readFileSync(LOADER,'utf8').match(/const loaderVersion = "(\d+)"/)?.[1];
if(push && !prior)throw Error('无法读取旧版起号版本号');
const buildId = version(prior);
const [assembled] = require('../scripts/assemble.cjs').assemble(['starter']);
let source = fs.readFileSync(SOURCE, "utf8");
new vm.Script(source, { filename: "starter.js" }); // 源码语法检查

const banner =
  "(function(w){try{w.__YD_STARTER_BUILD__=w.__YD_RUNTIME_BUILD__=" + JSON.stringify(buildId) +
  ";}catch(e){}})(typeof window!=='undefined'?window:this);\n";

const result = JavaScriptObfuscator.obfuscate(banner + source, {
  target: "browser",
  compact: true,
  simplify: true,
  identifierNamesGenerator: "hexadecimal",
  renameGlobals: false,
  stringArray: true,
  stringArrayEncoding: ["base64"],
  stringArrayThreshold: 0.75,
  stringArrayRotate: true,
  stringArrayShuffle: true,
  stringArrayIndexShift: true,
  stringArrayWrappersCount: 1,
  stringArrayWrappersType: "variable",
  splitStrings: false,
  unicodeEscapeSequence: false,
  controlFlowFlattening: false,
  deadCodeInjection: false,
  selfDefending: false,
  debugProtection: false,
  transformObjectKeys: false,
  numbersToExpressions: false
});
const output = result.getObfuscatedCode();
new vm.Script(output, { filename: "starter.protected.js" }); // 产物语法检查

// ---------- 2. 冒烟测试：在空壳 window 中执行到首次触碰 DOM ----------
(function smoke() {
  const touched = [];
  const make = (name) => new Proxy(function () {}, {
    get(t, k) {
      if (typeof k === "symbol") return undefined;
      const key = String(k);
      touched.push(name + "." + key);
      if (touched.length > 2000) throw new Error("smoke: too many accesses");
      if (name === "window" && /^__YD/.test(key)) return undefined;
      return make(name + "." + key);
    },
    set() { return true; },
    apply() { return make(name + "()"); },
    construct() { return make("new " + name); }
  });
  const ctx = {
    window: make("window"), document: make("document"),
    localStorage: make("localStorage"), navigator: make("navigator"),
    location: make("location"), console: { log() {}, warn() {}, error() {}, info() {} },
    setTimeout: () => 0, setInterval: () => 0, clearTimeout() {}, clearInterval() {},
    Date, Math, JSON, Promise
  };
  try {
    vm.runInNewContext(output, ctx, { timeout: 5000 });
  } catch (e) {
    // 空壳环境里后续 DOM 操作失败属于正常，只要求顶层能正常启动
    if (!touched.some((x) => x.startsWith("document."))) {
      throw new Error("smoke test failed before touching DOM: " + e.message);
    }
  }
  if (!touched.includes("window.__YD_STARTER_LOADED__")) {
    throw new Error("smoke test: starter did not run its load guard");
  }
})();

fs.writeFileSync(OUTPUT, output, "utf8");
console.log("[build] " + buildId);
console.log("[build] source " + source.length + " bytes -> " + output.length + " bytes");
console.log("[build] wrote " + OUTPUT);

if (!push) {
  console.log("[build] 未指定 --push，仅生成文件。");
  process.exit(0);
}

// ---------- 3. 提交 + 更新加载器 + 推送 ----------
const dirty = git(["status", "--porcelain", "--", "starter.protected.js", "starter_loader.js"]);
if (!dirty) {
  console.log("[publish] 运行包没有变化，跳过发布。");
  process.exit(0);
}
git(["add", "starter.protected.js"]);
git(["commit", "-m", "build: " + label]);
const sha = git(["rev-parse", "HEAD"]);

const loaderVersion = buildId;
let loader = fs.readFileSync(LOADER, "utf8");
const before = loader;
loader = loader
  .replace(/const loaderVersion = "[^"]*";/, 'const loaderVersion = "' + loaderVersion + '";')
  .replace(/const commit = "[^"]*";/, 'const commit = "' + sha + '";');
if (loader === before) throw new Error("starter_loader.js 未找到 loaderVersion/commit 字段");
fs.writeFileSync(LOADER, loader, "utf8");
git(["add", "starter_loader.js"]);
git(["commit", "-m", "chore: bump loader to " + loaderVersion + " (" + label + ")"]);

git(["push", "origin", "HEAD:master"]);
fs.writeFileSync(path.resolve(__dirname,'../modules/published-starter.json'),JSON.stringify({version:buildId,digest:assembled.digest},null,2)+"\n");
console.log("[publish] 运行包 commit " + sha.slice(0, 7) + "，加载器版本 " + loaderVersion);
console.log("[publish] 已推送 mytool-dist/master");
