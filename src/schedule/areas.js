(() => {
  if (!window.ORBITA_PROJECT) return;
  const project = window.ORBITA_PROJECT;
  const button = document.createElement('button');
  button.type = 'button'; button.className = 'button secondary'; button.textContent = 'Gestionar áreas';
  document.getElementById('area').after(button);
  const dialog = document.createElement('dialog');
  dialog.className = 'areas-dialog';
  dialog.setAttribute('aria-labelledby', 'areas-title');
  dialog.innerHTML = `<header><div><small>CONFIGURACIÓN DEL PROYECTO</small><h2 id="areas-title">Áreas del proyecto</h2></div><button type="button" data-close aria-label="Cerrar">×</button></header>
    <p>Organiza las actividades por área y asígnales un color. También puedes dejarlas sin área.</p>
    <form class="areas-create"><label>Nombre del área<input name="name" maxlength="80" required placeholder="Ej. Producción"></label><label>Color<input name="color" type="color" value="#8b78ca"></label><button class="button primary" type="submit">Añadir área</button></form>
    <div class="areas-list"></div><p class="areas-error" role="alert"></p>`;
  document.body.append(dialog);
  const error = dialog.querySelector('.areas-error'), list = dialog.querySelector('.areas-list');
  const options = selected => '<option value="Sin área">Sin área</option>' + project.areas.filter(item => item.id !== selected.id).map(item => `<option value="${safe(item.nombre)}">${safe(item.nombre)}</option>`).join('');
  function render() {
    list.innerHTML = project.areas.length ? project.areas.map(item => `<form class="area-row" data-id="${safe(item.id)}"><div class="area-edit"><label>Nombre<input name="name" maxlength="80" required value="${safe(item.nombre)}"></label><label>Color<input type="color" name="color" value="${safe(item.color)}"></label><button type="submit" class="button secondary">Guardar</button></div><div class="area-remove"><label>Al eliminar, reasignar actividades a <select name="reassign">${options(item)}</select></label><button type="button" class="button secondary" data-delete>Eliminar área</button></div></form>`).join('') : '<p class="areas-empty">Aún no hay áreas. Puedes crear una o trabajar sin área.</p>';
  }
  async function send(payload) {
    error.textContent = '';
    const response = await fetch(`/api/projects/${encodeURIComponent(project.project.id)}/areas`, {method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
    const result = await response.json();
    if (!response.ok) throw Error(result.error || 'No se pudo guardar el área.');
    location.reload();
  }
  dialog.querySelector('.areas-create').onsubmit = async event => {
    event.preventDefault();
    const form = event.currentTarget, values = new FormData(form), submit = form.querySelector('button');
    submit.disabled = true;
    try { await send({action:'create',name:values.get('name'),color:values.get('color')}); }
    catch (err) { error.textContent = err.message; submit.disabled = false; }
  };
  list.addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.target, values = new FormData(form), submit = form.querySelector('[type=submit]');
    submit.disabled = true;
    try { await send({action:'update',id:form.dataset.id,name:values.get('name'),color:values.get('color')}); }
    catch (err) { error.textContent = err.message; submit.disabled = false; }
  });
  list.addEventListener('click', async event => {
    const remove = event.target.closest('[data-delete]'); if (!remove) return;
    const form = remove.closest('form'), target = form.elements.reassign.value;
    if (!confirm(`¿Eliminar esta área y reasignar sus actividades a «${target}»?`)) return;
    remove.disabled = true;
    try { await send({action:'delete',id:form.dataset.id,reassign:target}); }
    catch (err) { error.textContent = err.message; remove.disabled = false; }
  });
  button.onclick = () => { render(); error.textContent = ''; dialog.showModal(); };
  dialog.querySelector('[data-close]').onclick = () => dialog.close();
})();
