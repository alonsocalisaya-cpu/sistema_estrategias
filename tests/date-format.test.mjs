import assert from 'node:assert/strict';
import {dateToISO,dateToDisplay,dateError} from '../src/ui/date-format.js';

assert.equal(dateToISO('04/12/2026'),'2026-12-04');
assert.equal(dateToISO('12/04/2026'),'2026-04-12');
assert.equal(dateToISO('1/2/2026'),'2026-02-01');
assert.equal(dateToDisplay('2026-02-01'),'01/02/2026');
assert.equal(dateToISO('29/02/2024'),'2024-02-29');
for(const invalid of ['29/02/2026','31/04/2026','12/31/2026','00/12/2026','12/00/2026','2026-12-04','', '01/01/0000'])assert.equal(dateToISO(invalid),'');
assert(dateError('04/12/2026',{max:'2026-07-31'}).includes('31/07/2026'));
assert(dateError('01/01/2025',{min:'2025-12-01'}).includes('01/12/2025'));
assert(dateError('',{required:true})); assert.equal(dateError(''), '');
assert.equal(dateError('31/07/2026',{min:'2025-12-01',max:'2026-07-31'}),'');
for(let time=Date.UTC(2024,0,1);time<Date.UTC(2027,0,1);time+=86400000) {
  const value=new Date(time).toISOString().slice(0,10);
  assert.equal(dateToISO(dateToDisplay(value)),value);
}
console.log('Fechas: día/mes/año, fechas ambiguas, bisiestos, límites y conversión reversible de tres años verificados.');
