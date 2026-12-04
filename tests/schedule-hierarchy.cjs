const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const context=vm.createContext({});
for(const file of ['elements','hierarchy']) vm.runInContext(fs.readFileSync(`src/schedule/${file}.js`,'utf8'),context);
context.list=[
  {id:5,type:'activity',area:'Calidad',start:5,phaseId:1},
  {id:2,type:'activity',area:'Calidad',start:0},
  {id:1,type:'phase',area:'Calidad',start:1},
  {id:3,type:'milestone',area:'Calidad',start:3,phaseId:1},
  {id:4,type:'phase',area:'Digital',start:0},
  {id:6,type:'control',area:'Digital',start:2,phaseId:4},
  {id:7,type:'decision',area:'Marketing',start:0,phaseId:999},
];
const before=JSON.stringify(context.list);
const outline=()=>JSON.parse(vm.runInContext("JSON.stringify(ScheduleHierarchy.build(list,['Calidad','Digital','Marketing'],task=>({start:task.start})).map(({task,code,depth})=>({id:task.id,code,depth})))",context));
assert.deepEqual(outline(),[
  {id:2,code:'1',depth:0},{id:1,code:'2',depth:0},
  {id:3,code:'2.1',depth:1},{id:5,code:'2.2',depth:1},
  {id:4,code:'3',depth:0},{id:6,code:'3.1',depth:1},{id:7,code:'4',depth:0},
]);
assert.equal(JSON.stringify(context.list),before,'Numbering must not change IDs, dates or stored tasks.');
assert.deepEqual(outline().filter(row=>[4,6].includes(row.id)).map(row=>row.code),['3','3.1'],'Area filtering retains global codes.');
context.list=context.list.map(task=>task.id===5?{...task,phaseId:null}:task);
assert.equal(outline().find(row=>row.id===5).depth,0);
context.list=context.list.filter(task=>task.id!==1);
assert.equal(outline().find(row=>row.id===3).depth,0,'Orphaned children remain visible as roots.');
assert.equal(new Set(outline().map(row=>row.code)).size,outline().length);
console.log('Jerarquía: fases con hijos contiguos, orden temporal, códigos únicos, filtros, reasignación y compatibilidad verificados.');
