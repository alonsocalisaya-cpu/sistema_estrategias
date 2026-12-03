const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const context=vm.createContext({document:{addEventListener(){}},console});
vm.runInContext(fs.readFileSync('src/schedule/elements.js','utf8'),context);
vm.runInContext(fs.readFileSync('project.js','utf8'),context);
const run=code=>vm.runInContext(code,context);
run(`const model=ScheduleElements; const base={id:1,type:'activity',title:'Trabajo',area:'Calidad',start:0,duration:1,status:'done',dependencies:[]}; const bounds={start:PLAN_START,end:PLAN_END}; const check=(task,list)=>model.assertValid(task,list,(item,all)=>datesForSchedule(item,all),bounds);`);
assert.equal(run("model.typeOf({})"),'activity');
assert.doesNotThrow(()=>run('check({...base,type:undefined},[])'));
for(const type of ['milestone','decision','control']) {
  assert.equal(run(`projectGeometry([{...base,type:'${type}',duration:0}],22)[0].width`),0);
  assert.equal(run(`datesForSchedule({...base,type:'${type}',duration:0},[]).end-PLAN_START`),86400000);
  assert.equal(run(`check({...base,type:'${type}',duration:0},[]).type`),type);
}
run(`const phase={...base,id:3,type:'phase',title:'Fase',status:'pending'};const child={...base,id:2,start:2,duration:1,phaseId:3};const list=[phase,child];`);
assert.equal(run('dateISO(datesForSchedule(phase,list).start)'),'2026-02-01');
assert.equal(run('dateISO(datesForSchedule(phase,list).end)'),'2026-03-01');
assert.equal(run('model.progress(phase,list)'),100);
assert.throws(()=>run("check({...base,start:1,duration:1,dependencies:[{taskId:2}]},[base,{...base,id:2,start:2}])"),/empezar después/);
assert.throws(()=>run("check({...base,dependencies:[{taskId:2}]},[base,{...base,id:2,dependencies:[{taskId:1}]}])"),/ciclo/);
assert.throws(()=>run("check({...base,phaseId:3},[base,{...phase,area:'Digital'}])"),/misma área/);
assert.throws(()=>run("check({...base,start:8},[])"),/fechas/);
assert.doesNotThrow(()=>run("check({...base,start:1,dependencies:[{taskId:2,outcome:'Aprobado'}]},[{...base,id:2,type:'decision',start:1,duration:0}])"));
console.log('Cronograma: compatibilidad, marcadores sin duración, fases, progreso, límites, dependencias y ciclos verificados.');
