/* Static, offline-capable localization. Vietnamese source remains editable in HTML. */
(() => {
  'use strict';
  const dictionary = window.PORTFOLIO_EN || {};
  const sourceText = new WeakMap(), sourceAttributes = new WeakMap();
  const attributes = ['aria-label', 'title', 'placeholder', 'alt', 'content'];
  const storageKey = 'lananh-portfolio-language';
  let language = 'en', applying = false, observer;
  try {const saved = localStorage.getItem(storageKey); if(saved === 'vi' || saved === 'en') language = saved;} catch {}
  const requested = new URLSearchParams(location.search).get('lang');
  if(requested === 'vi' || requested === 'en') language = requested;
  function english(source) {
    if(Object.hasOwn(dictionary, source)) return dictionary[source];
    if(source.startsWith('Phóng to: ')) return 'Enlarge: ' + english(source.slice('Phóng to: '.length));
    const numbered = source.match(/^(\d{2} · )(.*)$/s);
    if(numbered) return numbered[1] + english(numbered[2]);
    const count = source.match(/^(\d+(?:\s*\/\s*\d+)?) game$/);
    if(count) return count[1] + (count[1] === '1' ? ' game' : ' games');
    // Format isolated Vietnamese numeric labels without changing research values.
    if(/^[+−–-]?\d[\d.,]*(?:%|s|\s*(?:DPS|HP|Sun))?$/.test(source)) {
      return source.replace(/\.(?=\d{3}(?:\D|$))/g, '\u0001').replace(/,/g, '.').replace(/\u0001/g, ',');
    }
    return source;
  }
  function translate(source) {
    const core = source.trim();
    if(!core || language === 'vi') return source;
    return source.slice(0, source.indexOf(core)) + english(core) + source.slice(source.indexOf(core) + core.length);
  }
  function excluded(element) {return !element || element.closest('script,style,noscript,[data-no-translate]');}
  function textNode(node) {
    const parent = node.parentElement; if(excluded(parent)) return;
    let record = sourceText.get(node);
    if(!record || node.nodeValue !== record.rendered) {
      // SVG source annotations survive cloning into the full-screen viewer.
      const canAnnotate = parent.namespaceURI === 'http://www.w3.org/2000/svg' || parent.tagName === 'FIGCAPTION';
      const annotated = canAnnotate && parent.getAttribute('data-vi-source');
      record = {source:annotated || node.nodeValue, rendered:node.nodeValue};
      if(canAnnotate && !annotated && parent.childNodes.length === 1) parent.setAttribute('data-vi-source', record.source);
      sourceText.set(node, record);
    }
    const value = translate(record.source); if(node.nodeValue !== value) node.nodeValue = value; record.rendered = value;
  }
  function elementAttributes(element) {
    if(excluded(element)) return;
    let records = sourceAttributes.get(element); if(!records) {records = {}; sourceAttributes.set(element, records);}
    for(const name of attributes) {
      if(!element.hasAttribute(name)) continue;
      const current = element.getAttribute(name);
      if(!records[name] || current !== records[name].rendered) records[name] = {source:current, rendered:current};
      const value = translate(records[name].source); if(current !== value) element.setAttribute(name, value); records[name].rendered = value;
    }
  }
  function translateTree(root = document) {
    if(root.nodeType === Node.TEXT_NODE) {textNode(root);return;}
    if(root.nodeType === Node.ELEMENT_NODE) elementAttributes(root);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    while(walker.nextNode()) {const node = walker.currentNode; if(node.nodeType === Node.TEXT_NODE) textNode(node); else elementAttributes(node);}
  }
  function observe() {observer.observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attributes});}
  function translateChanges(records) {
    if(applying) return;
    observer.disconnect();
    for(const record of records) {
      if(record.type === 'characterData') textNode(record.target);
      else if(record.type === 'attributes') elementAttributes(record.target);
      else record.addedNodes.forEach(node => translateTree(node));
    }
    observe();
  }
  function setLanguage(next, persist = true) {
    if(next !== 'vi' && next !== 'en') return;
    applying = true; observer?.disconnect(); language = next;
    document.documentElement.lang = language;
    translateTree();
    document.querySelectorAll('[data-language]').forEach(button => {
      const active = button.dataset.language === language;
      button.setAttribute('aria-pressed', String(active));
    });
    document.querySelectorAll('[data-cv-link]').forEach(link => link.href = 'cv.html?lang=' + language);
    document.querySelectorAll('[data-portfolio-link]').forEach(link => link.href = (document.body.dataset.portfolioBase || 'index.html') + '?lang=' + language + (link.dataset.project ? '#' + link.dataset.project : '#home'));
    if(persist) {try {localStorage.setItem(storageKey, language);} catch {}}
    // Explicit language URLs must remain reload-safe after changing language.
    if(new URLSearchParams(location.search).has('lang')) {try {const url = new URL(location.href); url.searchParams.set('lang',language); history.replaceState(null,'',url);} catch {}}
    applying = false; if(observer) observe();
    document.dispatchEvent(new CustomEvent('languagechange',{detail:{language}}));
  }
  observer = new MutationObserver(translateChanges);
  window.PortfolioI18n = {get language(){return language;}, setLanguage, translate, translateTree};
  document.querySelectorAll('[data-language]').forEach(button => button.addEventListener('click',() => setLanguage(button.dataset.language)));
  setLanguage(language, false);
  window.addEventListener('storage',event => {if(event.key === storageKey && (event.newValue === 'vi' || event.newValue === 'en')) setLanguage(event.newValue,false);});
})();
