import { dateToDisplay } from './date-format.js';

const DAY = 86400000;
const iso = date => date.toISOString().slice(0,10);
const monthNames=Array.from({length:12},(_,index)=>new Intl.DateTimeFormat('es-PE',{month:'long',timeZone:'UTC'}).format(new Date(Date.UTC(2026,index,1))));

export function createDateCalendar() {
  const popup = document.createElement('div');
  popup.className='orbita-calendar'; popup.setAttribute('popover','auto');
  popup.setAttribute('role','dialog'); popup.setAttribute('aria-label','Elegir fecha: día, mes y año');
  let active=null, month=null;
  const allowed = value => (!active.min || value>=active.min) && (!active.max || value<=active.max);
  function close() {
    if (!active) return;
    if (popup.matches(':popover-open')) popup.hidePopover();
    else popup.hidden=true;
    active.button.setAttribute('aria-expanded','false'); active=null;
  }
  function choose(value) { const current=active; close(); current.select(value); current.input.focus(); }
  function render(focusDate) {
    popup.replaceChildren();
    const header=document.createElement('div'); header.className='orbita-calendar-header';
    for (const delta of [-1,0,1]) {
      if (!delta) {
        const period=document.createElement('div'); period.className='orbita-calendar-period';
        const monthSelect=document.createElement('select');monthSelect.className='orbita-calendar-select';monthSelect.setAttribute('aria-label','Mes del calendario');
        monthNames.forEach((name,index)=>{const option=document.createElement('option');option.value=index;option.textContent=name[0].toUpperCase()+name.slice(1);option.selected=index===month.getUTCMonth();
          const first=iso(new Date(Date.UTC(month.getUTCFullYear(),index,1))),last=iso(new Date(Date.UTC(month.getUTCFullYear(),index+1,0)));
          option.disabled=!!active.min && last<active.min || !!active.max && first>active.max;monthSelect.append(option);});
        const yearSelect=document.createElement('select');yearSelect.className='orbita-calendar-select orbita-calendar-year';yearSelect.setAttribute('aria-label','Año del calendario');
        const year=month.getUTCFullYear(),minYear=active.min?Number(active.min.slice(0,4)):Math.min(1900,year-100),maxYear=active.max?Number(active.max.slice(0,4)):Math.max(2100,year+30);
        for(let value=minYear;value<=maxYear;value++){const option=document.createElement('option');option.value=value;option.textContent=value;option.selected=value===year;yearSelect.append(option);}
        const change=()=>{let target=new Date(Date.UTC(Number(yearSelect.value),Number(monthSelect.value),1));
          const firstAllowed=active.min?new Date(active.min.slice(0,7)+'-01T00:00:00Z'):null,lastAllowed=active.max?new Date(active.max.slice(0,7)+'-01T00:00:00Z'):null;
          if(firstAllowed && target<firstAllowed)target=firstAllowed;if(lastAllowed && target>lastAllowed)target=lastAllowed;
          month=target;render();};
        monthSelect.onchange=change;yearSelect.onchange=change;period.append(monthSelect,yearSelect);header.append(period);continue;
      }
      const button=document.createElement('button'); button.type='button'; button.textContent=delta<0?'‹':'›'; button.setAttribute('aria-label',delta<0?'Mes anterior':'Mes siguiente');
      const target=new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth()+delta,1));
      button.disabled=delta<0?!!active.min && iso(new Date(Date.UTC(target.getUTCFullYear(),target.getUTCMonth()+1,0)))<active.min:!!active.max && iso(target)>active.max;
      button.onclick=()=>{month=target;render();}; header.append(button);
    }
    popup.append(header);
    const grid=document.createElement('div'); grid.className='orbita-calendar-grid';
    for (const day of ['Lu','Ma','Mi','Ju','Vi','Sá','Do']) { const label=document.createElement('span'); label.textContent=day; grid.append(label); }
    const offset=(month.getUTCDay()+6)%7;
    for(let i=0;i<offset;i++) grid.append(document.createElement('span'));
    const count=new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth()+1,0)).getUTCDate();
    for(let day=1;day<=count;day++) {
      const value=iso(new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth(),day)));
      const button=document.createElement('button'); button.type='button'; button.textContent=day;
      button.dataset.date=value; button.setAttribute('aria-label',dateToDisplay(value));
      button.setAttribute('aria-pressed',String(value===active.value)); button.disabled=!allowed(value);
      button.onclick=()=>choose(value);
      button.onkeydown=event=>{
        const shift={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[event.key];
        if(shift===undefined) return;
        event.preventDefault(); const next=new Date(Date.parse(value+'T00:00:00Z')+shift*DAY), nextISO=iso(next);
        if(!allowed(nextISO))return;
        month=new Date(Date.UTC(next.getUTCFullYear(),next.getUTCMonth(),1));render(nextISO);
      };
      grid.append(button);
    }
    popup.append(grid);
    const actions=document.createElement('div'); actions.className='orbita-calendar-actions';
    for(const [name,action] of [['Borrar',()=>choose('')],['Cerrar',()=>{const input=active.input;close();input.focus();}]]) {
      const button=document.createElement('button'); button.type='button'; button.textContent=name; button.onclick=action; actions.append(button);
    }
    popup.append(actions);
    if(focusDate)popup.querySelector(`[data-date="${focusDate}"]`)?.focus();
  }
  function open(config) {
    close(); active=config;
    const today=new Date().toISOString().slice(0,10);
    const value=config.value || (config.min && today<config.min?config.min:config.max && today>config.max?config.max:today);
    const date=new Date(value+'T00:00:00Z');month=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),1));
    (config.input.closest('dialog') || document.body).append(popup);
    render(); popup.hidden=false;
    if(popup.showPopover)popup.showPopover();
    const rect=config.input.getBoundingClientRect();
    popup.style.left=`${Math.max(8,Math.min(rect.left,innerWidth-304))}px`;
    popup.style.top=`${Math.max(8,Math.min(rect.bottom+6,innerHeight-popup.offsetHeight-8))}px`;
    config.button.setAttribute('aria-expanded','true');
    const target=popup.querySelector(`[data-date="${value}"]:not(:disabled)`) || popup.querySelector('[data-date]:not(:disabled)'); target?.focus();
  }
  popup.addEventListener('toggle',event=>{if(event.newState==='closed' && active){active.button.setAttribute('aria-expanded','false');active=null;}});
  popup.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();const input=active?.input;close();input?.focus();}});
  document.addEventListener('pointerdown',event=>{if(active && !popup.contains(event.target) && !active.button.contains(event.target))close();});
  window.addEventListener('resize',close); document.addEventListener('scroll',close,true);
  return {open,close};
}
