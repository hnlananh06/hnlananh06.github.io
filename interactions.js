(() => {
  'use strict';
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Keep route feedback brief and preserve the existing navigation/content model.
  function routeFeedback() {
    const hash = location.hash || '#home';
    document.querySelectorAll('.navlinks a').forEach(a => {
      if (a.getAttribute('href') === hash || (a.hash === '#projects' && ['#cube', '#pvz', '#letter'].includes(hash))) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    const view = document.querySelector('#homeView:not([hidden]), .detail:not([hidden]), #libraryView:not([hidden])');
    if (view && !reduced()) {view.classList.remove('view-arrive'); requestAnimationFrame(() => view.classList.add('view-arrive'));}
  }
  window.addEventListener('hashchange', routeFeedback); routeFeedback();
  // Respect the OS preference for existing programmatic scroll controls as well.
  if (reduced()) {
    const scrollIntoView = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function(options) {
      return scrollIntoView.call(this, typeof options === 'object' ? {...options, behavior:'instant'} : options);
    };
  }
  let modal = null, restoreFocus = null;
  function openDiagram(figure) {
    if (!modal) {
      modal = document.createElement('dialog'); modal.className = 'diagram-modal'; modal.setAttribute('aria-labelledby', 'diagram-modal-title');
      modal.innerHTML = '<header class="diagram-modal-head"><h2 id="diagram-modal-title"></h2><button type="button" class="diagram-close" aria-label="Đóng sơ đồ">×</button></header>';
      document.body.append(modal);
      modal.querySelector('button').addEventListener('click', () => modal.close());
      modal.addEventListener('close', () => {modal.querySelector('figure')?.remove(); document.body.style.overflow = ''; restoreFocus?.focus();});
      modal.addEventListener('click', e => {if(e.target === modal) modal.close();});
      window.addEventListener('hashchange', () => {if(modal.open) modal.close();});
    }
    restoreFocus = figure.querySelector('.diagram-expand');
    const copy = document.createElement('figure'); copy.className = 'sourcefigure vector-figure';
    const canvas = document.createElement('div'); canvas.className = 'diagram-canvas';
    const svg = figure.querySelector('svg').cloneNode(true);
    // IDs must remain unique even when the same diagram is present in two views.
    const ids = new Map(); svg.querySelectorAll('[id]').forEach(el => {const old = el.id; el.id = old + '-modal'; ids.set(old, el.id);});
    svg.querySelectorAll('*').forEach(el => {for(const attr of [...el.attributes]) {let val = attr.value; ids.forEach((next, old) => {val = val.replaceAll(`url(#${old})`, `url(#${next})`);}); if(val !== attr.value) el.setAttribute(attr.name, val);}});
    const titleId = svg.getAttribute('aria-labelledby'); if(ids.has(titleId)) svg.setAttribute('aria-labelledby', ids.get(titleId));
    canvas.append(svg); copy.append(canvas);
    const caption = figure.querySelector('figcaption'); if(caption) copy.append(caption.cloneNode(true));
    modal.querySelector('h2').textContent = svg.querySelector('title')?.textContent || 'Sơ đồ';
    modal.append(copy); setupDiagram(copy, true); modal.showModal(); document.body.style.overflow = 'hidden';
  }
  function setupDiagram(figure, expanded = false) {
    const canvas = figure.querySelector('.diagram-canvas');
    const viewport = document.createElement('div'); viewport.className = 'diagram-viewport'; viewport.tabIndex = 0;
    viewport.setAttribute('role', 'region'); viewport.setAttribute('aria-label', 'Sơ đồ có thể phóng to. Dùng phím cộng, trừ và 0; kéo để di chuyển sau khi phóng to.');
    canvas.before(viewport); viewport.append(canvas);
    const toolbar = document.createElement('div'); toolbar.className = 'diagram-toolbar';
    toolbar.innerHTML = '<span class="diagram-toolbar-label">SVG · Kéo để di chuyển khi zoom</span><div class="diagram-tools"><button type="button" data-zoom="out" aria-label="Thu nhỏ sơ đồ">−</button><output aria-live="polite" aria-label="Mức phóng to">100%</output><button type="button" data-zoom="in" aria-label="Phóng to sơ đồ">+</button><button type="button" data-zoom="reset" aria-label="Đặt lại sơ đồ vừa khung">↺</button>' + (expanded ? '' : '<button type="button" class="diagram-expand" aria-label="Mở sơ đồ toàn màn hình">⛶</button>') + '</div>';
    viewport.before(toolbar);
    const output = toolbar.querySelector('output'), minus = toolbar.querySelector('[data-zoom=out]'), plus = toolbar.querySelector('[data-zoom=in]');
    let zoom = 1, drag = null, moved = false;
    function setZoom(value, anchor) {
      const next = Math.min(4, Math.max(.5, Math.round(value * 100) / 100));
      const ax = anchor?.x ?? viewport.clientWidth / 2, ay = anchor?.y ?? viewport.clientHeight / 2;
      const px = (viewport.scrollLeft + ax) / zoom, py = (viewport.scrollTop + ay) / zoom;
      const old = zoom; zoom = next;
      canvas.style.width = (Math.max(1, zoom) * 100) + '%';
      canvas.querySelector('svg').style.width = (zoom < 1 ? zoom * 100 : 100) + '%';
      viewport.dataset.zoomed = String(zoom > 1);
      output.value = Math.round(zoom * 100) + '%'; output.textContent = output.value;
      minus.disabled = zoom <= .5; plus.disabled = zoom >= 4;
      if(next === 1) {viewport.scrollLeft = 0; viewport.scrollTop = 0;}
      else if(next !== old) {viewport.scrollLeft = px * zoom - ax; viewport.scrollTop = py * zoom - ay;}
    }
    toolbar.querySelectorAll('[data-zoom]').forEach(button => button.addEventListener('click', () => {
      const action = button.dataset.zoom; setZoom(action === 'reset' ? 1 : zoom * (action === 'in' ? 1.25 : .8));
    }));
    toolbar.querySelector('.diagram-expand')?.addEventListener('click', () => openDiagram(figure));
    viewport.addEventListener('keydown', event => {
      if (event.target !== viewport) return;
      if (['+', '=', '-', '0'].includes(event.key)) {event.preventDefault(); setZoom(event.key === '0' ? 1 : zoom * (event.key === '-' ? .8 : 1.25));}
    });
    viewport.addEventListener('wheel', event => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault(); const rect = viewport.getBoundingClientRect();
      setZoom(zoom * (event.deltaY < 0 ? 1.1 : 1 / 1.1), {x:event.clientX - rect.left,y:event.clientY - rect.top});
    }, {passive:false});
    viewport.addEventListener('pointerdown', event => {
      if (event.button !== 0 || zoom <= 1) return;
      drag = {id:event.pointerId,x:event.clientX,y:event.clientY,left:viewport.scrollLeft,top:viewport.scrollTop}; moved = false;
      viewport.setPointerCapture(event.pointerId); viewport.classList.add('dragging');
    });
    viewport.addEventListener('pointermove', event => {
      if (!drag || drag.id !== event.pointerId) return;
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
      if(Math.abs(dx) + Math.abs(dy) > 4) moved = true;
      viewport.scrollLeft = drag.left - dx; viewport.scrollTop = drag.top - dy;
    });
    function release(){drag = null; viewport.classList.remove('dragging');}
    viewport.addEventListener('pointerup',release); viewport.addEventListener('pointercancel',release); viewport.addEventListener('lostpointercapture',release);
    viewport.addEventListener('dblclick', event => {if(!moved) {event.preventDefault();setZoom(zoom > 1 ? 1 : 2);}});
    setZoom(1);
  }
  document.querySelectorAll('.vector-figure').forEach(figure => setupDiagram(figure));
})();
// Rebuild generated navigation from the newly localized headings.
document.addEventListener('languagechange', () => {
  if(typeof buildCaseSideIndex === 'function') document.querySelectorAll('.detail').forEach(buildCaseSideIndex);
  if(typeof viewer !== 'undefined' && viewer.open && typeof displayImage === 'function') displayImage(current);
});
