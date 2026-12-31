// SPDX-License-Identifier: EUPL-1.2
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import vm from "node:vm";

const events = {};
const on = (k,f) => (events[k] ??= []).push(f);
const fire = (k,...args) => (events[k] ?? []).forEach(f => f(...args));
const get = (o,path) => path.split(".").reduce((a,b) => a[b], o);
function set(o,path,value) {
  const keys = path.split(".");
  const k = keys.pop();
  get(o,keys.join("."))[k] = value;
}
class Base {
  static TABS = {primary:{tabs:[{id:"feats"}]}};
  static PARTS = {main:{}};
}
class CharacterSheetPF extends Base {}
class NPCSheetPF extends Base {}
class MetaChange {
  constructor(fields) { Object.assign(this,{priority:0,operator:"add",type:"untyped"},fields); }
  getTargets(actor) { return actor.getChangeTargets(this.target,this.type,this.value); }
  safeEvaluate(actor) {
    const data = actor.getRollData();
    const formula = this.formula.replace(/@([\w.]+)/g,(_,path) => get(data,path));
    assert.match(formula,/^(?:min\()?[-0-9+., )]+$/);
    this.value = Math.min(...formula.replace(/^min\(|\)$/g,"").split(",")
      .map(x=>x.split("+").reduce((n,k)=>n+Number(k),0)));
  }
  _safeApplyChange(actor,paths) { this.applyChange(actor,paths); }
  applyChange(actor,paths) {
    this.safeEvaluate(actor);
    for (const p of paths) {
      assert.ok(actor.changeOverrides[p].add[this.type]);
      set(actor,p,get(actor,p)+this.value);
    }
  }
}
let fractional = false;
const config = {
  abilities:{int:"Intelligence",dex:"Dexterity",wis:"Wisdom"},
  sheetSections:{features:{}},stackingBonusTypes:new Set(["untyped"]),
  buffTargets:{skills:{sort:80000},bab:{sort:111000}},bonusTypes:{base:"Base",untyped:"Untyped"},
  contextNoteTargets:{concentration:{category:"spell"}},
};
const filters = [];
Object.assign(globalThis,{
  Hooks:{on,once:on,callAll:fire,call:fire},
  foundry:{utils:{getProperty:get,setProperty:set,deepClone:structuredClone}},
  CONFIG:{PF1:config, ChatMessage:{documentClass:{getSpeaker:()=>({})}}},
  game:{settings:{get:()=>fractional},modules:new Map([["pf1spheres",{}]]),i18n:{localize:s=>s,format:s=>s}},
  pf1:{config,models:{components:{MetaChange}},dice:{d20Roll:async o=>o},
    applications:{actor:{CharacterSheetPF,NPCSheetPF},compendiumBrowser:{FeatBrowser:{filterClasses:filters},filters:{CheckboxFilter:class {}}}},
    utils:{internal:{callOldHook(){},callHook:fire}}}
});
let apply = actor => {
  const order = ch => config.buffTargets[ch.target].sort;
  for (const ch of actor.changes.sort((a,b)=>order(a)-order(b))) ch.applyChange(actor,ch.getTargets(actor));
};
let targets = function(target,type,value) {
  const result = [];
  fire("pf1.change.targets",target,result,{type,value,actor:this});
  return result;
};
// Optional integration run. Use the official 12.1 source map locally, never bundle PF1.
if (process.env.PF1_MAP) {
  const raw = readFileSync(process.env.PF1_MAP);
  assert.equal(createHash("sha256").update(raw).digest("hex"),"bade7fdfb325c8b8bd6ac162f4fb8432407454146f46c592228db340c19f257a");
  const map = JSON.parse(raw);
  const source = name => map.sourcesContent[map.sources.indexOf("../module/"+name+".mjs")];
  const method = (name,signature) => {
    const code = source(name);
    const start = code.indexOf("\n  "+signature+"(");
    assert.ok(start>0);
    return vm.runInThisContext("({"+code.slice(start,code.indexOf("\n  }",start)+4)+"})")[signature];
  };
  targets = method("documents/actor","getChangeTargets");
  MetaChange.prototype.applyChange = method("models/components/change","applyChange");
  MetaChange.prototype.getTargets = method("models/components/change","getTargets");
  const code = source("utils/apply-changes").split("/**\n * Get data paths")[0];
  apply = vm.runInThisContext("(()=>{"+code.replaceAll("export ","").replaceAll("import.meta.env.DEV","false")+";return applyChanges})()");
  console.log("Running PF1 12.1 target dispatch, change ordering and application");
}

await import("../dist/v14/runtime/pf1spheres.mjs");
fire("init"); fire("i18nInit"); fire("setup");
const cls = (level,casterProgression) => ({type:"class",system:{level},flags:{pf1spheres:{casterProgression}}});
const talent = (sphere,countExcluded=false,disabled=false,subType="magicTalent") =>
  ({type:"feat",system:{subType,disabled},flags:{pf1spheres:{sphere,countExcluded}}});
function make(items,extra=[],type="character") {
  const actor = {type,items,flags:{pf1spheres:{castingAbility:"int",practitionerAbility:"dex",operativeAbility:"wis"}},
    isOwner:true,allNotes:[],enrichContextNotes:async()=>{},_skillTargets:[],_refreshDerivedData(){},
    system:{attributes:{hd:{total:5},bab:{total:3}},abilities:{int:{mod:4},dex:{mod:2},wis:{mod:-1}}},
    getRollData(){const d = structuredClone(this.system); fire("pf1.rollData",this,d); return d},
    getChangeTargets:targets,changeFlags:new Set(),changeOverrides:{},changes:extra};
  fire("pf1.actor.prepareBaseData",actor);
  fire("pf1.change.defaults",actor,actor.changes);
  apply(actor);
  return actor;
}
test("install manifest, six packs, native sheet parts, feat filters and condition",()=>{
  const d = JSON.parse(readFileSync("dist/v14/module.json"));
  assert.equal(d.id,"pf1spheres"); assert.equal(d.packs.length,6);
  for (const p of d.packs) assert.ok(existsSync("dist/v14/"+p.path+"/CURRENT"));
  assert.equal(Base.TABS.primary.tabs.length,1);
  for (const sheet of [CharacterSheetPF,NPCSheetPF]) {
    assert.equal(sheet.TABS.primary.tabs.filter(t=>t.id==="spheres").length,1);
    assert.ok(sheet.PARTS.spheres.template.endsWith("spheres-v14.hbs"));
  }
  assert.equal(config.contextNoteTargets.concentration.category,"spell");
  assert.equal(filters[0].indexField,"flags.pf1spheres.sphere");
  assert.ok(config.stackingBonusTypes.has("sphereCLCap"));
  assert.equal(game.modules.get("pf1spheres").api.config,pf1s.config);
  let cond;
  fire("pf1.register.Conditions",{register:(_,id,data)=>cond=[id,data.mechanics.changes[0].formula]});
  assert.deepEqual(cond,["battered",-2]);
});
test("Hedgewitch 5, roll shortcuts, BAB, MSB, MSD and checks",async()=>{
  const a=make([cls(5,"mid")]);
  const d=a.system.spheres;
  assert.deepEqual([d.cl.total,d.cl.destruction.total,d.msb.total,d.msd.total,d.concentration.total,d.bab.fencing.total],[3,3,5,16,9,3]);
  assert.deepEqual([d.cam,d.pam,d.oam],[4,2,-1]);
  for (const [method,key] of [["rollMsb","msb"],["rollConcentration","concentration"]]) {
    const roll = await a.spheres[method]({chatMessage:false});
    assert.deepEqual(roll.parts,["@spheres."+key+".total"]);
    assert.equal(roll.rollData.spheres[key].total,d[key].total);
  }
});
test("separate general and sphere-specific HD caps plus uncapped bonuses",()=>{
  const ch=(target,formula,type="sphereCLCap")=>new MetaChange({target,formula,type});
  const a=make([cls(5,"low")],[ch("spherecl","1"),ch("spherecl","1"),ch("sphereclDestruction","4"),ch("sphereclDestruction","2","untyped")]);
  const d=a.system.spheres;
  assert.deepEqual([d.cl.total,d.cl.destruction.total,d.cl.alteration.total],[4,7,4]);
});
test("fractional multiclass progression on an NPC",()=>{
  const items=[cls(1,"mid"),cls(1,"low"),cls(3,"high")];
  assert.equal(make(items).system.spheres.cl.total,3);
  fractional=true;
  assert.equal(make(items,[],"npc").system.spheres.cl.total,4);
  fractional=false;
});
test("disabled, excluded, unknown, skill and combat talents; repeat preparation",()=>{
  const a=make([talent("destruction"),talent("destruction",true),talent("destruction",false,true),
    talent("missing"),talent("fencing",false,false,"combatTalent"),talent("study",false,false,"skillTalent")]);
  for(let i=0;i<2;i++) {
    const t=a.system.spheres.talents;
    assert.deepEqual(t.destruction,{total:2,value:1,excluded:1});
    assert.equal(t.study.value,1);assert.equal(t.fencing.total,1);
    fire("pf1.actor.prepareBaseData",a);
  }
});
test("non-character actors receive no changes",()=>{
  for(const type of ["basic","vehicle","trap"]) assert.equal(make([],[],type).system.spheres,undefined);
});
test("every sphere has a packaged emblem or a Foundry core icon",()=>{
  let count = 0;
  for (const kind of ["magicSpheres","combatSpheres","skillSpheres"]) {
    for (const {label,icon} of Object.values(pf1s.config[kind])) {
      assert.ok(icon, label);
      if (icon.startsWith("icons/")) {
        if (process.env.FOUNDRY_PUBLIC) assert.ok(existsSync(process.env.FOUNDRY_PUBLIC+"/"+icon), icon);
      } else {
        assert.ok(icon.startsWith("modules/pf1spheres/assets/"),icon);
        const bytes = readFileSync(icon.replace("modules/pf1spheres/","dist/v14/"));
        assert.equal(bytes.toString("ascii",8,12),"WEBP",icon);
      }
      count++;
    }
  }
  assert.equal(count,64);
});
