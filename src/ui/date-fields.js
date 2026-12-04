import {dateToISO,dateToDisplay,dateError} from './date-format.js';
import {createDateCalendar} from './date-calendar.js';

const calendar=createDateCalendar(), fields=new Map();
let sequence=0;
function enhance(original) {
  if(fields.has(original))return;
  const label=original.getAttribute('aria-label') || original.labels?.[0]?.firstChild?.textContent?.trim() || 'Fecha';
  const wrapper=document.createElement('span');wrapper.className='orbita-date-field';
  const input=document.createElement('input');input.type='text';input.placeholder='dd/mm/aaaa';input.inputMode='numeric';input.autocomplete='off';input.maxLength=10;
  input.setAttribute('aria-label',label);input.dataset.dateDisplay=original.name || original.id || String(++sequence);
  input.id=`orbita-date-${++sequence}`;
  for(const linked of original.labels || []) if(linked.htmlFor===original.id)linked.htmlFor=input.id;
  const button=document.createElement('button');button.type='button';button.className='orbita-date-trigger';button.setAttribute('aria-label',`Abrir calendario: ${label}`);button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-expanded','false');
  button.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 11h18m-14 4h2m4 0h2m-8 3h2"/></svg>';
  original.before(wrapper);original.type='hidden';wrapper.append(original,input,button);
  const limits=()=>({min:original.min,max:original.max,required:original.required});
  const validate=()=>{const error=original.disabled?'':dateError(input.value,limits());input.setCustomValidity(error);return !error;};
  const write=(notify)=>{
    original.value=dateToISO(input.value); validate();
    original.dispatchEvent(new Event('input',{bubbles:true}));
    if(notify && input.validity.valid) {input.value=dateToDisplay(original.value);original.dispatchEvent(new Event('change',{bubbles:true}));}
  };
  input.addEventListener('input',()=>write(false));input.addEventListener('change',()=>write(true));
  button.onclick=()=>calendar.open({input,button,value:original.value,...limits(),select:value=>{original.value=value;input.value=dateToDisplay(value);validate();original.dispatchEvent(new Event('input',{bubbles:true}));original.dispatchEvent(new Event('change',{bubbles:true}));}});
  fields.set(original,{input,button,validate});
}
export function syncDateFields(root=document) {
  root.querySelectorAll('input[type="date"]').forEach(enhance);
  for(const [original,{input,button,validate}] of fields) {
    if(root!==document && !root.contains(original))continue;
    input.value=dateToDisplay(original.value); input.disabled=original.disabled;button.disabled=original.disabled;input.required=original.required && !original.disabled;validate();
  }
}
document.addEventListener('reset',event=>{calendar.close();queueMicrotask(()=>syncDateFields(event.target));});
document.addEventListener('close',()=>calendar.close(),true);
window.OrbitaDateFields={sync:syncDateFields};
syncDateFields();
