/* dc-lite: a tiny template runtime for this page.
   Supports {{dotted.path}} interpolation, <sc-if value>, <sc-for list as>,
   onClick-style handlers, and in-place DOM updates so dragging and focus survive re-renders. */
(function () {
  'use strict';

  var BOOL_ATTRS = { disabled: 1, readonly: 1, hidden: 1, checked: 1, selected: 1, required: 1 };
  var EVENT_MAP = {
    onclick: 'click', onchange: 'input', onkeydown: 'keydown', onkeyup: 'keyup', onfocus: 'focus', onblur: 'blur',
    onpointerdown: 'pointerdown', onpointermove: 'pointermove', onpointerup: 'pointerup', onpointercancel: 'pointercancel',
    oninput: 'input'
  };
  var RE_ALL = /\{\{\s*([\w.$]+)\s*\}\}/g;
  var RE_ONE = /^\s*\{\{\s*([\w.$]+)\s*\}\}\s*$/;

  function DCLogic() { this.state = {}; this.props = {}; this.__dirty = false; this.__mount = null; }
  DCLogic.prototype.setState = function (patch) {
    var p = typeof patch === 'function' ? patch(this.state) : patch;
    this.state = Object.assign({}, this.state, p || {});
    this.__schedule();
  };
  DCLogic.prototype.__schedule = function () {
    var self = this;
    if (this.__dirty || !this.__mount) return;
    this.__dirty = true;
    (window.requestAnimationFrame || setTimeout)(function () { self.__dirty = false; self.__mount(); });
  };

  function look(path, scope, vals) {
    var parts = path.split('.');
    var o = Object.prototype.hasOwnProperty.call(scope, parts[0]) ? scope[parts[0]] : vals[parts[0]];
    for (var i = 1; i < parts.length && o != null; i++) o = o[parts[i]];
    return o;
  }
  function interp(str, scope, vals) {
    return str.replace(RE_ALL, function (m, p) { var x = look(p, scope, vals); return x == null ? '' : String(x); });
  }

  /* Build a fresh DOM subtree from the template for the given values. Handlers go on el.__h. */
  function build(src, dst, scope, vals) {
    var kids = src.childNodes;
    for (var i = 0; i < kids.length; i++) {
      var ch = kids[i];
      if (ch.nodeType === 3) {
        dst.appendChild(document.createTextNode(ch.nodeValue.indexOf('{{') >= 0 ? interp(ch.nodeValue, scope, vals) : ch.nodeValue));
        continue;
      }
      if (ch.nodeType !== 1) continue;
      var tag = ch.tagName;
      if (tag === 'SC-IF') {
        var m = RE_ONE.exec(ch.getAttribute('value') || '');
        dst.appendChild(document.createComment('['));
        if (m && look(m[1], scope, vals)) build(ch, dst, scope, vals);
        dst.appendChild(document.createComment(']'));
        continue;
      }
      if (tag === 'SC-FOR') {
        var lm = RE_ONE.exec(ch.getAttribute('list') || '');
        var list = (lm && look(lm[1], scope, vals)) || [];
        var as = ch.getAttribute('as');
        dst.appendChild(document.createComment('['));
        for (var k = 0; k < list.length; k++) {
          var sc = Object.create(null);
          for (var key in scope) sc[key] = scope[key];
          sc[as] = list[k];
          build(ch, dst, sc, vals);
        }
        dst.appendChild(document.createComment(']'));
        continue;
      }
      var el = ch.namespaceURI === 'http://www.w3.org/2000/svg'
        ? document.createElementNS(ch.namespaceURI, ch.localName) : document.createElement(ch.localName);
      var attrs = ch.attributes;
      for (var a = 0; a < attrs.length; a++) {
        var name = attrs[a].name, val = attrs[a].value;
        var ev = EVENT_MAP[name.toLowerCase()];
        if (ev) {
          var hm = RE_ONE.exec(val);
          var fn = hm && look(hm[1], scope, vals);
          if (typeof fn === 'function') { (el.__h || (el.__h = {}))[ev] = fn; }
          continue;
        }
        if (val.indexOf('{{') >= 0) {
          var one = RE_ONE.exec(val);
          if (one && BOOL_ATTRS[name]) {
            var tv = look(one[1], scope, vals);
            if (tv && tv !== 'false') el.setAttribute(name, '');
            continue;
          }
          val = interp(val, scope, vals);
        }
        if (name === 'value' && (ch.localName === 'input' || ch.localName === 'textarea')) { el.__value = val; continue; }
        el.setAttribute(name, val);
      }
      build(ch, el, scope, vals);
      dst.appendChild(el);
    }
  }

  function bindHandlers(live) {
    if (!live.__bound) live.__bound = {};
    var h = live.__h || {};
    for (var ev in h) {
      if (!live.__bound[ev]) {
        live.__bound[ev] = true;
        live.addEventListener(ev, function (e) { var f = this.__h && this.__h[e.type]; if (f) f.call(null, e); });
      }
    }
  }

  function syncAttrs(live, next) {
    var i, n;
    for (i = live.attributes.length - 1; i >= 0; i--) {
      n = live.attributes[i].name;
      if (!next.hasAttribute(n)) live.removeAttribute(n);
    }
    for (i = 0; i < next.attributes.length; i++) {
      n = next.attributes[i].name;
      var v = next.attributes[i].value;
      if (live.getAttribute(n) !== v) live.setAttribute(n, v);
    }
    if (next.__value !== undefined && live.value !== next.__value) live.value = next.__value;
    live.__h = next.__h;
    bindHandlers(live);
  }

  /* Children are compared in groups: every <sc-if>/<sc-for> is wrapped in "[" ... "]" comments, so a block that
     appears or disappears never shifts the elements around it (which would rebuild them and replay animations). */
  function toItems(nodes) {
    var out = [], i = 0;
    while (i < nodes.length) {
      var n = nodes[i];
      if (n.nodeType === 8 && n.data === '[') {
        var depth = 1, j = i + 1;
        while (j < nodes.length && depth > 0) {
          var m = nodes[j];
          if (m.nodeType === 8) { if (m.data === '[') depth++; else if (m.data === ']') depth--; }
          j++;
        }
        out.push({ g: true, start: n, end: nodes[j - 1], inner: nodes.slice(i + 1, j - 1) });
        i = j;
      } else { out.push({ g: false, n: n }); i++; }
    }
    return out;
  }
  function srcNodes(it) { return it.g ? [it.start].concat(it.inner, [it.end]) : [it.n]; }
  function removeItem(parent, it) {
    if (!it.g) { parent.removeChild(it.n); return; }
    var n = it.start;
    while (n) { var nx = n.nextSibling; parent.removeChild(n); if (n === it.end) break; n = nx; }
  }
  function insertClones(parent, nodes, before) {
    for (var i = 0; i < nodes.length; i++) {
      var c = nodes[i].cloneNode(true);
      parent.insertBefore(c, before);
      transplant(c, nodes[i]);
    }
  }
  function morphNode(parent, a, b) {
    if (a.nodeType !== b.nodeType || (a.nodeType === 1 && a.localName !== b.localName)) {
      var c = b.cloneNode(true); parent.replaceChild(c, a); transplant(c, b); return;
    }
    if (a.nodeType === 3) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
    if (a.nodeType !== 1) return;
    syncAttrs(a, b);
    morphChildren(a, b);
  }
  function morphItems(parent, L, N, endRef) {
    var max = Math.max(L.length, N.length);
    for (var i = 0; i < max; i++) {
      var a = L[i], b = N[i];
      if (!b) { removeItem(parent, a); continue; }
      if (!a) { insertClones(parent, srcNodes(b), endRef); continue; }
      if (a.g && b.g) { morphItems(parent, toItems(a.inner), toItems(b.inner), a.end); continue; }
      if (!a.g && !b.g) { morphNode(parent, a.n, b.n); continue; }
      insertClones(parent, srcNodes(b), a.g ? a.start : a.n);
      removeItem(parent, a);
    }
  }
  function morphChildren(live, next) {
    morphItems(live, toItems([].slice.call(live.childNodes)), toItems([].slice.call(next.childNodes)), null);
  }
  var morph = morphChildren;
  /* cloneNode drops our JS properties; copy handlers/values over the cloned subtree. */
  function transplant(clone, src) {
    if (clone.nodeType !== 1) return;
    clone.__h = src.__h;
    if (src.__value !== undefined) clone.value = src.__value;
    bindHandlers(clone);
    for (var i = 0; i < src.childNodes.length; i++) transplant(clone.childNodes[i], src.childNodes[i]);
  }

  window.DCLogic = DCLogic;
  window.dcMount = function (Component, templateEl, host) {
    var inst = new Component();
    var tpl = templateEl.content;
    function render() {
      var vals = inst.renderVals();
      var next = document.createElement('div');
      build(tpl, next, Object.create(null), vals);
      morph(host, next);
    }
    inst.__mount = render;
    try { if (inst.loadFromLocation) inst.loadFromLocation(); } catch (e) { }
    render();
    window.addEventListener('hashchange', function () { if (inst.loadFromLocation) inst.loadFromLocation(); });
    return inst;
  };
})();
