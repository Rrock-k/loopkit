"use strict";
(function () {
    'use strict';
    const VERSION = '0.4.8-readable';
    const ROOT_ID = 'loopkit-root';
    const META = 'script[type="application/loopkit+json"],script[type="application/loopkit+meta"]';
    const $doc = (s) => document.querySelector(s);
    const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] ?? c));
    const css = (v) => typeof window.CSS?.escape === "function" ? CSS.escape(v) : String(v).replace(/[^a-zA-Z0-9_-]/g, '\\$&');
    const compact = (v, n = 700) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, n);
    const uid = (p) => p + '_' + Math.random().toString(36).slice(2, 8) + '_' + Date.now().toString(36);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const icons = {
        m: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M4 4l7.5 17 2.2-7.2L21 11.5 4 4z"/></svg>',
        c: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z"/></svg>',
        sl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M2 14h4M10 8h4M18 16h4"/></svg>',
        copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
        up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="m18 15-6-6-6 6"/></svg>',
        menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M4 8h16M4 16h16"/></svg>',
        trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M3 6h18M8 6V4h8v2m3 2-1 14H6L5 6M10 11v6M14 11v6"/></svg>',
        x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M18 6 6 18M6 6l12 12"/></svg>'
    };
    if (window.LoopKit?.__installed)
        return;
    const rawMeta = (() => { try {
        return JSON.parse($doc(META)?.textContent || '{}');
    }
    catch {
        return {};
    } })();
    const meta = { artifactId: rawMeta.artifactId || rawMeta.artifact_id || document.title || 'artifact', artifactVersion: rawMeta.artifactVersion || rawMeta.artifact_version || 'v1', title: rawMeta.title || document.title || 'Artifact', description: rawMeta.description || '' };
    const decisions = ($doc('#loopkit-decisions')?.textContent || '').trim();
    const agentInstructions = ($doc('#loopkit-agent-instructions')?.textContent || '').trim();
    const key = `loopkit:v0:${meta.artifactId}:${meta.artifactVersion}`;
    const uikey = `loopkit:ui:${meta.artifactId}:${meta.artifactVersion}`;
    let events = read(key, []);
    let collapsed = read(uikey, {}).collapsed || false;
    let mode = null, target = null, targetPseudo = null;
    let approximateTargets = null, point = null;
    let history = [], dirty = false, pendingDelete = null, drag = null;
    let toastTimer;
    let host, root;
    if (document.readyState === 'loading')
        document.addEventListener('DOMContentLoaded', init);
    else
        init();
    function init() {
        if (document.getElementById(ROOT_ID))
            return;
        host = document.createElement('div');
        host.id = ROOT_ID;
        host.setAttribute('data-loop-ignore', '');
        host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none';
        document.documentElement.appendChild(host);
        root = host.attachShadow({ mode: 'open' });
        root.innerHTML = `<style>
 :host,*{box-sizing:border-box}:host{all:initial}.lk{font-family:Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif;color:#171717;--bg:rgba(255,255,255,.94);--text:#171717;--muted:#737373;--line:rgba(23,23,23,.13);--soft:rgba(23,23,23,.055);--accent:#111827;--border:rgba(56,189,248,.78);--shadow:0 18px 60px rgba(0,0,0,.18)}
 button,textarea{font:inherit}svg{width:15px;height:15px;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
 .bar{position:fixed;top:14px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:4px;height:42px;padding:4px;border:1px solid var(--border);border-radius:999px;background:var(--bg);backdrop-filter:blur(18px);box-shadow:0 10px 32px rgba(0,0,0,.16);pointer-events:auto;transition:.16s ease}
 :host(.collapsed) .bar{opacity:0;pointer-events:none;transform:translateX(-50%) translateY(-12px)}
 .btn,.edge{border:0;color:var(--muted);padding:0 11px;font-size:13px;font-weight:700;white-space:nowrap}
 .btn{height:32px;border-radius:999px;background:transparent;display:inline-flex;align-items:center;gap:7px;cursor:pointer}.btn:hover,.edge:hover{background:var(--soft);color:var(--text)}.btn.active,.fb.active{background:var(--accent);color:#fff}.btn.icon{width:32px;padding:0;justify-content:center}
 .edge{position:fixed;right:14px;top:14px;display:none;align-items:center;justify-content:center;gap:8px;min-width:98px;height:32px;border:1px solid var(--border);border-radius:999px;background:var(--bg);backdrop-filter:blur(18px);box-shadow:0 10px 26px rgba(0,0,0,.14);color:#171717;pointer-events:auto;cursor:grab;user-select:none;transition:opacity .16s,box-shadow .16s}
 :host(.collapsed) .edge{display:inline-flex}.edge:hover{opacity:1;box-shadow:0 14px 34px rgba(0,0,0,.18)}.edge-grip{width:20px;height:4px;border-radius:999px;background:currentColor;opacity:.42}.edge-l{font-size:12px;font-weight:800}.edge-k{position:absolute;left:50%;bottom:calc(100% + 8px);transform:translateX(-50%) translateY(3px);opacity:0;pointer-events:none;white-space:nowrap;padding:6px 9px;border-radius:999px;border:1px solid var(--line);background:rgba(255,255,255,.96);font-size:11px;font-weight:800;box-shadow:0 10px 26px rgba(0,0,0,.14);transition:.14s}.edge:hover .edge-k{opacity:1;transform:translateX(-50%) translateY(0)}
 :host([data-pos=top-notch]) .edge{left:50%;top:-14px;right:auto;bottom:auto;width:76px;min-width:76px;height:30px;padding:0;transform:translateX(-50%)}:host([data-pos=top-notch]) .edge-l,:host([data-pos=top-notch]) .edge-k{display:none!important}:host([data-pos=top-notch]) .edge-grip{width:42px;opacity:.62}:host([data-pos=top-notch]) .edge:hover{top:-8px}
 :host([data-pos=top-left]) .edge{left:14px;top:14px;right:auto;bottom:auto;transform:none}:host([data-pos=top-mid-left]) .edge{left:25%;top:14px;right:auto;bottom:auto;transform:translateX(-50%)}:host([data-pos=top-center]) .edge{left:50%;top:14px;right:auto;bottom:auto;transform:translateX(-50%)}:host([data-pos=top-mid-right]) .edge{left:75%;top:14px;right:auto;bottom:auto;transform:translateX(-50%)}:host([data-pos=top-right]) .edge{right:14px;top:14px;left:auto;bottom:auto;transform:none}
 :host([data-pos=right-top]) .edge{right:14px;top:25%;left:auto;bottom:auto;transform:translateY(-50%)}:host([data-pos=right-center]) .edge{right:14px;top:50%;left:auto;bottom:auto;transform:translateY(-50%)}:host([data-pos=right-bottom]) .edge{right:14px;top:75%;left:auto;bottom:auto;transform:translateY(-50%)}
 :host([data-pos=bottom-right]) .edge{right:14px;bottom:14px;left:auto;top:auto;transform:none}:host([data-pos=bottom-mid-right]) .edge{left:75%;bottom:14px;right:auto;top:auto;transform:translateX(-50%)}:host([data-pos=bottom-center]) .edge{left:50%;bottom:14px;right:auto;top:auto;transform:translateX(-50%)}:host([data-pos=bottom-mid-left]) .edge{left:25%;bottom:14px;right:auto;top:auto;transform:translateX(-50%)}:host([data-pos=bottom-left]) .edge{left:14px;bottom:14px;right:auto;top:auto;transform:none}
 :host([data-pos=left-bottom]) .edge{left:14px;top:75%;right:auto;bottom:auto;transform:translateY(-50%)}:host([data-pos=left-center]) .edge{left:14px;top:50%;right:auto;bottom:auto;transform:translateY(-50%)}:host([data-pos=left-top]) .edge{left:14px;top:25%;right:auto;bottom:auto;transform:translateY(-50%)}
 .edge.drag{left:var(--dx)!important;top:var(--dy)!important;right:auto!important;bottom:auto!important;transform:translate(-50%,-50%)!important;min-width:98px!important;width:auto!important;height:32px!important;padding:0 12px!important;cursor:grabbing;transition:none!important}.edge.drag .edge-l{display:inline!important}.edge.snap{left:var(--sx)!important;top:var(--sy)!important;right:auto!important;bottom:auto!important;transform:translate(-50%,-50%)!important;transition:left .22s cubic-bezier(.2,.8,.2,1),top .22s cubic-bezier(.2,.8,.2,1)!important}
 .zone{position:fixed;left:-9999px;top:-9999px;width:98px;height:32px;border:1.5px solid rgba(56,189,248,.85);border-radius:999px;background:rgba(56,189,248,.10);box-shadow:0 0 0 4px rgba(56,189,248,.13);pointer-events:none;opacity:0;transform:translate(-50%,-50%) scale(.94);transition:opacity .12s ease,transform .12s ease;z-index:2}.zone.show{opacity:1;transform:translate(-50%,-50%) scale(1)}.zone[data-pos=top-notch]{width:76px;height:30px}
 .outline{position:fixed;display:none;border:2px solid #38bdf8;border-radius:12px;pointer-events:none;box-shadow:0 0 0 4px rgba(56,189,248,.15)}.outline.show{display:block}.outline span{position:absolute;left:0;top:-27px;max-width:320px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:5px 8px;border-radius:999px;background:#0f172a;color:#fff;font-size:11px;box-shadow:0 8px 20px rgba(0,0,0,.22)}
 .composer,.panel{border:1px solid var(--line);border-radius:18px;background:#fff;box-shadow:var(--shadow);pointer-events:auto;color:var(--text)}
 .composer{position:fixed;display:none;width:min(370px,calc(100vw - 28px));overflow:hidden}.composer.show{display:block}.head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:13px 14px 10px;border-bottom:1px solid rgba(23,23,23,.08)}.head>div:first-child{min-width:0;flex:1 1 auto;overflow:hidden}.title{min-width:0;font-size:13px;font-weight:800;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.sub{min-width:0;margin-top:2px;font-size:11px;color:var(--muted);overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.head-actions{display:flex;gap:4px;flex:0 0 auto}.x,.navbtn{width:28px;height:28px;padding:0;border-radius:999px;background:transparent;border:0;color:var(--muted);cursor:pointer}.x:hover,.navbtn:hover:not(:disabled){background:var(--soft);color:var(--text)}.navbtn:disabled{opacity:.28;cursor:default}.body{padding:12px 14px 14px}
 textarea{width:100%;min-height:96px;resize:vertical;border:1px solid rgba(23,23,23,.14);border-radius:14px;padding:10px 11px;outline:none;font-size:13px;line-height:1.35}textarea:focus{border-color:rgba(15,23,42,.45);box-shadow:0 0 0 4px rgba(15,23,42,.07)}.actions{display:flex;justify-content:flex-end;gap:8px;margin-top:10px}.action{height:32px;border:1px solid rgba(23,23,23,.14);background:#fff;border-radius:999px;padding:0 12px;cursor:pointer;font-size:12px;font-weight:700}.action.primary{background:#111827;color:#fff;border-color:#111827}
 .pin{position:fixed;min-width:22px;height:22px;border-radius:999px;background:#111827;color:#fff;border:2px solid #fff;box-shadow:0 10px 24px rgba(0,0,0,.25);display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;pointer-events:auto;cursor:pointer;transform:translate(-50%,-50%)}.pin.free{background:#0ea5e9}
 .fb{height:32px;border:0;border-radius:999px;background:transparent;color:var(--muted);padding:0 10px;display:inline-flex;align-items:center;gap:7px;cursor:pointer;font-size:13px;font-weight:700}.fb:hover{background:var(--soft);color:var(--text)}.fb.has:not(.active){background:rgba(56,189,248,.12);color:#171717}.count{min-width:18px;height:18px;padding:0 5px;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;background:#111827;color:#fff;font-size:11px;font-weight:800}
 .panel{position:fixed;top:62px;left:50%;width:min(430px,calc(100vw - 28px));max-height:min(560px,calc(100vh - 82px));overflow:hidden;opacity:0;visibility:hidden;transform:translateX(-50%) translateY(-10px) scale(.985);transition:.18s cubic-bezier(.2,.8,.2,1)}.panel.show{opacity:1;visibility:visible;transform:translateX(-50%) translateY(0) scale(1)}.list{max-height:min(410px,calc(100vh - 190px));overflow:auto;padding:10px;display:grid;gap:8px}.empty,.item{border:1px solid rgba(23,23,23,.10);border-radius:14px;background:rgba(23,23,23,.025);padding:10px}.empty{color:#737373;text-align:center;padding:18px;font-size:12px}.item{position:relative;padding-right:42px}.item small{display:block;color:#737373;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;margin-bottom:5px}.item-text{white-space:pre-wrap;font-size:12px;line-height:1.35}.del{position:absolute;right:7px;top:7px}.icon{width:28px;height:28px;border:0;border-radius:999px;background:transparent;color:#737373;display:inline-flex;align-items:center;justify-content:center;cursor:pointer}.icon:hover{background:rgba(23,23,23,.055);color:#dc2626}.confirm{display:flex;gap:5px;align-items:center}.confirm button{height:24px;border:0;border-radius:999px;background:transparent;font-size:11px;font-weight:800}.confirm .yes{background:#dc2626;color:#fff}
 .toast{position:fixed;left:50%;bottom:16px;transform:translateX(-50%) translateY(8px);opacity:0;border-radius:999px;background:#111827;color:#fff;padding:9px 13px;font-size:12px;font-weight:800;box-shadow:0 14px 34px rgba(0,0,0,.22);pointer-events:none;transition:.16s}.toast.show{opacity:1;transform:translateX(-50%) translateY(0)}.shake{animation:shake .22s ease-in-out 0s 2}@keyframes shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}
 @media(max-width:760px){.bar{max-width:calc(100vw - 12px);gap:2px}.bar [data-mode=tweaks] span,.fbl{display:none}.fb{width:32px;padding:0;justify-content:center;position:relative}.count{position:absolute;right:-2px;top:-4px;min-width:15px;height:15px;font-size:10px}.panel{top:58px;width:calc(100vw - 16px)}}
 </style><div class="lk">
 <div class="bar"><button class="btn" data-mode="markup">${icons.m}<span>Mark up</span></button><button class="btn" data-mode="comments">${icons.c}<span>+ Comment</span></button><button class="btn" data-mode="tweaks">${icons.sl}<span>Tweaks</span></button><button class="fb">${icons.c}<span class="fbl">Feedback</span><span class="count">0</span></button><button class="btn icon" data-copy>${icons.copy}</button><button class="btn icon" data-collapse>${icons.up}</button></div>
 <button class="edge"><span class="edge-grip"></span><span class="edge-l">LoopKit</span><span class="edge-k">Ctrl/⌘⇧L</span></button><div class="zone"></div><div class="outline"><span></span></div>
 <div class="composer"><div class="head"><div><div class="title">Feedback</div><div class="sub"></div></div><div class="head-actions"><button class="navbtn" data-nav="parent" title="Parent">↑</button><button class="navbtn" data-nav="back" title="Back">↩</button><button class="x" data-cancel>${icons.x}</button></div></div><div class="body"><textarea placeholder="Напиши фидбэк..."></textarea><div class="actions"><button class="action" data-cancel>Cancel</button><button class="action primary" data-save>Save</button></div></div></div>
 <div class="panel"><div class="head"><div><div class="title">Feedback</div><div class="sub">Одноразовый bundle для этой версии</div></div><button class="x" data-panel-close>${icons.x}</button></div><div class="list"></div><div class="body"><div class="actions"><button class="action" data-clear>Clear</button><button class="action primary" data-copy>Copy for AI</button></div></div></div>
 <div class="pins"></div><div class="toast"></div></div>`;
        bind();
        setCollapsed(collapsed);
        setPosition(read(`loopkit:pos:${meta.artifactId}`, 'top-right'));
        render();
        window.LoopKit = { __installed: true, version: VERSION, meta, getEvents: () => events.slice(), saveEvent(e) { events.push(Object.assign(base(e.type || 'custom', e.message || ''), e)); persist(); render(); }, clearEvents, deleteEvent, exportBundle, exportMarkdown, copyBundle, collapse: () => setCollapsed(true), expand: () => setCollapsed(false) };
        console.info('[LoopKit] initialized', VERSION, meta);
    }
    function bind() {
        root.addEventListener('pointerdown', e => e.stopPropagation(), false);
        root.addEventListener('click', e => e.stopPropagation(), false);
        root.addEventListener('keydown', e => onLoopKey(e), true);
        root.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', e => { stop(e); setMode(mode === b.dataset.mode ? null : b.dataset.mode); }));
        root.querySelectorAll('[data-copy]').forEach(b => b.addEventListener('click', e => { stop(e); copyBundle(); }));
        root.querySelectorAll('[data-cancel]').forEach(b => b.addEventListener('click', e => { stop(e); closeComposer(); releaseFocus(); }));
        $('[data-save]').addEventListener('click', e => { stop(e); saveDraft(); });
        $('[data-collapse]').addEventListener('click', e => { stop(e); setCollapsed(true); });
        $('.edge').addEventListener('pointerdown', edgeDown, true);
        $('.edge').addEventListener('pointermove', edgeMove, true);
        $('.edge').addEventListener('pointerup', edgeUp, true);
        $('.edge').addEventListener('click', e => { if (e.currentTarget.dataset.suppress) {
            stop(e);
            delete e.currentTarget.dataset.suppress;
        }
        else
            setCollapsed(false); }, true);
        $('.fb').addEventListener('click', e => { stop(e); if ($('.panel').classList.contains('show'))
            closePanel();
        else
            openPanel(); });
        $('[data-panel-close]').addEventListener('click', e => { stop(e); closePanel(); });
        $('[data-clear]').addEventListener('click', e => { stop(e); clearEvents(); });
        root.querySelectorAll('[data-nav]').forEach(b => b.addEventListener('click', e => { stop(e); navigate(b.dataset.nav); }));
        $('textarea').addEventListener('input', e => dirty = !!e.target.value.trim());
        document.addEventListener('pointermove', onMove, true);
        document.addEventListener('pointerdown', onDown, true);
        document.addEventListener('pointerup', block, true);
        document.addEventListener('click', block, true);
        document.addEventListener('keydown', onKey, true);
        window.addEventListener('scroll', renderPins, true);
        window.addEventListener('resize', renderPins);
    }
    // These nodes are guaranteed by the shadow-root template installed by init().
    function $(s) {
        return root.querySelector(s);
    }
    function stop(e) { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation?.(); }
    function onKey(e) { const k = e.key.toLowerCase(); if ((e.ctrlKey || e.metaKey) && e.shiftKey && k === 'l') {
        stop(e);
        setCollapsed(!collapsed);
        return;
    } if ((e.ctrlKey || e.metaKey) && e.shiftKey && k === 'e') {
        stop(e);
        copyBundle();
        return;
    } if (!isActive())
        return; if (isInput(e)) {
        e.stopPropagation();
        e.stopImmediatePropagation?.();
        return;
    } e.stopPropagation(); e.stopImmediatePropagation?.(); if ([' ', 'Enter', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', 'Backspace', 'Delete'].includes(e.key))
        e.preventDefault(); if (e.key === 'Escape') {
        closeComposer();
        closePanel();
        setMode(null);
    } }
    function onLoopKey(e) { if (isInput(e)) {
        e.stopPropagation();
        if (e.key === 'Escape') {
            e.preventDefault();
            e.stopImmediatePropagation?.();
            closeComposer();
            closePanel();
            setMode(null);
            releaseFocus();
        }
    } }
    function isInput(e) { const n = (e.composedPath?.()[0] || e.target); return ['TEXTAREA', 'INPUT'].includes(n?.tagName ?? '') || n?.isContentEditable; }
    function isActive() { return !!mode || $('.composer').classList.contains('show') || $('.panel').classList.contains('show'); }
    function setCollapsed(v) { collapsed = !!v; host.classList.toggle('collapsed', collapsed); localStorage.setItem(uikey, JSON.stringify({ collapsed })); if (collapsed) {
        setMode(null);
        closeComposer();
        closePanel();
    }
    else
        releaseFocus(); }
    function setMode(v) { mode = v; closePanel(); closeComposer(); hideOutline(); setCommentCursor(mode === 'comments'); root.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('active', b.dataset.mode === mode)); if (mode === 'tweaks')
        openComposer(null, null, innerWidth / 2 - 180, 64, 'tweak.request', 'Tweaks request'); }
    function onMove(e) { if (mode !== 'markup' || isLK(e))
        return; const h = hit(e.clientX, e.clientY, e); if (h)
        showOutline(h.el, h.pseudo);
    else
        hideOutline(); }
    function onDown(e) { if (!mode || isLK(e))
        return; stop(e); if ($('.composer').classList.contains('show') && dirty) {
        shake($('.composer'));
        return;
    } if (mode === 'comments') {
        const h = hit(e.clientX, e.clientY, e);
        history = [];
        target = null;
        targetPseudo = null;
        approximateTargets = approxList(h);
        point = { x: Math.round(e.clientX), y: Math.round(e.clientY) };
        openComposer(null, null, e.clientX + 12, e.clientY + 12, 'comment.pin', 'Comment');
        return;
    } const h = hit(e.clientX, e.clientY, e); if (!h) {
        toast('Не удалось выбрать DOM-элемент');
        return;
    } history = []; target = h.el; targetPseudo = h.pseudo; approximateTargets = null; point = null; openComposer(target, targetPseudo, e.clientX + 12, e.clientY + 12, 'markup.comment', titleOf(target, targetPseudo)); }
    function block(e) { if (mode && !isLK(e))
        stop(e); }
    function isLK(e) { return e.composedPath?.().includes(host); }
    function hit(x, y, e) { let old = host.style.display; host.style.display = 'none'; const stack = document.elementsFromPoint ? document.elementsFromPoint(x, y) : [document.elementFromPoint(x, y)].filter(Boolean); const dom = stackTarget(stack); const pseudo = pseudoTarget(x, y); host.style.display = old; if (e?.altKey && pseudo)
        return pseudo; if (dom) {
        if (pseudo && pseudo.el === dom)
            return pseudo;
        return { el: dom, pseudo: null };
    } return pseudo || null; }
    function stackTarget(stack) { for (const el of stack || []) {
        const t = normalize(el);
        if (t)
            return t;
    } return null; }
    function normalize(el) { let n = el; while (n && n.nodeType === 1) {
        if (selectable(n))
            return n;
        n = n.parentElement;
    } return null; }
    function selectable(el) { if (!el || el === host)
        return false; const tag = el.tagName?.toLowerCase(); if (!tag || ['html', 'script', 'style', 'meta', 'link', 'title'].includes(tag))
        return false; if (el.closest?.('[data-loop-ignore]'))
        return false; const r = el.getBoundingClientRect(); return r.width >= 2 && r.height >= 2; }
    function pseudoTarget(x, y) { const scope = document.querySelector('.slide.active,[aria-current="true"],[data-loop-active="true"]') || document.body; const nodes = [scope, ...Array.from(scope.querySelectorAll?.('*') || [])]; let best = null; for (const el of nodes) {
        if (!selectable(el))
            continue;
        for (const pseudo of ['::before', '::after']) {
            const r = pseudoRect(el, pseudo);
            if (!r)
                continue;
            const m = Math.max(4, Math.min(12, Math.max(r.width, r.height) * .12));
            if (x >= r.left - m && x <= r.right + m && y >= r.top - m && y <= r.bottom + m) {
                const area = Math.max(1, r.width * r.height);
                if (!best || area < best.area)
                    best = { el, pseudo, area };
            }
        }
    } return best; }
    function pseudoRect(el, pseudo) { let s; try {
        s = getComputedStyle(el, pseudo);
    }
    catch {
        return null;
    } if (!s || !s.content || s.content === 'none' || s.content === 'normal' || s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0')
        return null; const p = el.getBoundingClientRect(), w = px(s.width), h = px(s.height); if (!isFinite(w) || !isFinite(h) || w <= 0 || h <= 0)
        return null; const l = s.left !== 'auto' ? p.left + px(s.left) : (s.right !== 'auto' ? p.right - px(s.right) - w : p.left); const t = s.top !== 'auto' ? p.top + px(s.top) : (s.bottom !== 'auto' ? p.bottom - px(s.bottom) - h : p.top); return { left: l, top: t, right: l + w, bottom: t + h, width: w, height: h, x: l, y: t }; }
    function px(v) { const n = parseFloat(v); return isFinite(n) ? n : 0; }
    function showOutline(el, pseudo) { const r = pseudo ? pseudoRect(el, pseudo) : el.getBoundingClientRect(); if (!r)
        return hideOutline(); const o = $('.outline'); o.style.left = Math.round(r.left) + 'px'; o.style.top = Math.round(r.top) + 'px'; o.style.width = Math.round(r.width) + 'px'; o.style.height = Math.round(r.height) + 'px'; o.querySelector('span').textContent = titleOf(el, pseudo); o.classList.add('show'); }
    function hideOutline() { $('.outline')?.classList.remove('show'); }
    function openComposer(el, pseudo, x, y, type, title) { const c = $('.composer'), ta = c.querySelector('textarea'); setCommentCursor(false); c.dataset.type = type; c.dataset.title = title || 'Feedback'; c.style.left = clamp(x, 14, innerWidth - 390) + 'px'; c.style.top = clamp(y, 54, innerHeight - 240) + 'px'; ta.value = ''; dirty = false; c.classList.add('show'); if (el)
        showOutline(el, pseudo); updateTargetHeader(); setTimeout(() => ta.focus(), 0); }
    function closeComposer() { const c = $('.composer'); c.classList.remove('show'); c.querySelector('textarea').value = ''; dirty = false; target = null; targetPseudo = null; approximateTargets = null; history = []; point = null; updateTargetHeader(); }
    function updateTargetHeader() { const c = $('.composer'), vis = c.classList.contains('show') && target; const p = root.querySelector('[data-nav=parent]'), b = root.querySelector('[data-nav=back]'); if (!vis) {
        c.querySelector('.title').textContent = c.dataset.title || 'Feedback';
        c.querySelector('.sub').textContent = c.dataset.type === 'comment.pin' ? (approximateTargets?.length ? 'free pin · approx targets: ' + approximateTargets.length + ' · not anchored' : 'free pin · not anchored') : '';
        if (p)
            p.disabled = true;
        if (b)
            b.disabled = true;
        return;
    } const inf = info(vis, targetPseudo); c.querySelector('.title').textContent = titleOf(target, targetPseudo); c.querySelector('.sub').textContent = inf.stability === 'data-loop-id' ? inf.id : inf.stability + ' · ' + (inf.pseudo || inf.tag); if (p)
        p.disabled = targetPseudo ? false : !parent(target); if (b)
        b.disabled = !history.length; }
    function navigate(dir) { let next = null, np = null; if (dir === 'parent') {
        next = targetPseudo ? target : parent(target);
        np = null;
    }
    else if (dir === 'back') {
        const h = history.pop();
        if (h) {
            next = h.el;
            np = h.pseudo || null;
        }
    } if (!next) {
        shake($('.composer'));
        return;
    } if (dir !== 'back' && target)
        history.push({ el: target, pseudo: targetPseudo }); target = next; targetPseudo = np; if (point) {
        const r = targetPseudo ? pseudoRect(target, targetPseudo) : target.getBoundingClientRect();
        if (r)
            point = { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), relX: .5, relY: .5 };
    } showOutline(target, targetPseudo); updateTargetHeader(); }
    function parent(el) { let n = el?.parentElement; while (n && n !== document.documentElement) {
        if (selectable(n))
            return n;
        n = n.parentElement;
    } return null; }
    function saveDraft() { const msg = $('textarea').value.trim(); if (!msg) {
        shake($('.composer'));
        return;
    } const type = $('.composer').dataset.type || 'markup.comment'; const ev = base(type, msg); if (type === 'comment.pin') {
        ev.point = point;
        if (approximateTargets?.length)
            ev.approximateTargets = approximateTargets;
    }
    else if (type !== 'tweak.request')
        ev.target = info(target, targetPseudo); events.push(ev); persist(); closeComposer(); setMode(null); render(); releaseFocus(); toast('Saved'); }
    function approxList(h) { if (!h)
        return []; const out = [], seen = new Set(); const add = (el, pseudo) => { const raw = info(el, pseudo); if (!raw || seen.has(raw.id))
        return; seen.add(raw.id); out.push({ rank: out.length + 1, id: raw.id, kind: raw.kind, title: raw.title, selector: raw.selector, stability: 'approximate-' + raw.stability, accuracy: 'approximate', anchoring: 'none' }); }; add(h.el, h.pseudo); let n = h.el; while (n && out.length < 6) {
        n = parent(n);
        if (n)
            add(n, null);
    } return out; }
    // SVG targets also expose dataset; other Element implementations may not.
    function datasetOf(el) {
        return el?.dataset;
    }
    function titleOf(el, pseudo) { const data = datasetOf(el); if (pseudo && el)
        return (data?.loopTitle || data?.loopId || el.tagName.toLowerCase()) + pseudo; return data?.loopTitle || el?.getAttribute('aria-label') || compact(el?.textContent, 80) || data?.loopId || 'Feedback'; }
    function selectorOf(el) { if (!el || el === document.documentElement)
        return ''; const a = []; let n = el; while (n && n.nodeType === 1 && n !== document.documentElement) {
        const tagName = n.tagName, tag = tagName.toLowerCase();
        if (n.id) {
            a.unshift(tag + '#' + css(n.id));
            break;
        }
        let part = tag;
        const p = n.parentElement;
        if (p) {
            const same = Array.from(p.children).filter(c => c.tagName === tagName);
            if (same.length > 1)
                part += `:nth-of-type(${same.indexOf(n) + 1})`;
        }
        a.unshift(part);
        n = p;
        if (a.length > 8 && n === document.body)
            break;
    } return a.join(' > '); }
    function hash(v) { let h = 2166136261; for (let i = 0; i < v.length; i++) {
        h ^= v.charCodeAt(i);
        h = Math.imul(h, 16777619);
    } return (h >>> 0).toString(36); }
    function info(el, pseudo) { if (!el)
        return null; const r = (pseudo && pseudoRect(el, pseudo)) || el.getBoundingClientRect(), loop = datasetOf(el)?.loopId, sel = loop ? `[data-loop-id="${css(loop)}"]` : selectorOf(el), id = loop || ('dom.' + hash(sel)); return { id: pseudo ? id + pseudo : id, kind: pseudo || datasetOf(el)?.loopKind || el.tagName.toLowerCase(), title: titleOf(el, pseudo), selector: pseudo ? sel + pseudo : sel, stability: loop ? (pseudo ? 'pseudo-data-loop-id' : 'data-loop-id') : (pseudo ? 'pseudo-dom-generated' : 'dom-generated'), pseudo: pseudo || undefined, tag: el.tagName.toLowerCase(), classes: Array.from(el.classList || []).slice(0, 8), text: compact(el.textContent, 700), rect: { x: Math.round(r.left), y: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) } }; }
    function activeScope() { return document.querySelector('.slide.active,[aria-current="true"],[data-loop-active="true"]') || document.querySelector('[data-loop-id]'); }
    function render() { renderPill(); renderPanel(); renderPins(); }
    function renderPill() { const n = events.length; $('.fb').classList.toggle('has', n > 0); $('.count').textContent = String(n); }
    function renderPanel() { const list = $('.list'); if (!list)
        return; list.innerHTML = ''; if (!events.length) {
        list.innerHTML = '<div class="empty">Пока нет фидбэка.</div>';
        return;
    } events.forEach((ev, i) => { const row = document.createElement('div'); row.className = 'item'; row.innerHTML = `<small>${i + 1}. ${esc(ev.type)}${ev.target ? ' · ' + esc(ev.target.id) : (ev.approximateTargets?.length ? ' · approx ' + esc(ev.approximateTargets.map(t => t.title).join(' / ')) : '')}</small><div class="item-text"></div><div class="del"></div>`; row.querySelector('.item-text').textContent = ev.message || ''; const d = row.querySelector('.del'); if (pendingDelete === ev.id) {
        d.innerHTML = '<div class="confirm"><button class="yes">Yes</button><button>No</button></div>';
        d.querySelector('.yes').onclick = (e) => { stop(e); deleteEvent(ev.id); };
        d.querySelector('button:not(.yes)').onclick = (e) => { stop(e); pendingDelete = null; renderPanel(); };
    }
    else {
        const b = document.createElement('button');
        b.className = 'icon';
        b.innerHTML = icons.trash;
        b.onclick = (e) => { stop(e); pendingDelete = ev.id; renderPanel(); };
        d.appendChild(b);
    } list.appendChild(row); }); }
    function renderPins() { const box = $('.pins'); box.innerHTML = ''; events.forEach((ev, i) => { const p = pinPos(ev); if (!p)
        return; const b = document.createElement('button'); b.className = 'pin' + (ev.type === 'comment.pin' ? ' free' : ''); b.textContent = String(i + 1); b.style.left = p.x + 'px'; b.style.top = p.y + 'px'; b.onclick = e => { stop(e); toast(ev.message); }; box.appendChild(b); }); }
    function pinPos(ev) { let t = null; if (ev.target?.selector && !ev.target.pseudo) {
        try {
            t = document.querySelector(ev.target.selector);
        }
        catch { }
    } if (t && ev.point?.relX != null) {
        const r = t.getBoundingClientRect();
        return { x: Math.round(r.left + r.width * ev.point.relX), y: Math.round(r.top + r.height * (ev.point.relY ?? NaN)) };
    } if (ev.point)
        return { x: ev.point.x, y: ev.point.y }; return null; }
    function openPanel() { setMode(null); $('.fb').classList.add('active'); $('.panel').classList.add('show'); renderPanel(); }
    function closePanel() { $('.fb').classList.remove('active'); $('.panel').classList.remove('show'); pendingDelete = null; }
    function deleteEvent(id) { events = events.filter(e => e.id !== id); pendingDelete = null; persist(); render(); toast('Deleted'); }
    function clearEvents() { events = []; persist(); render(); toast('Cleared'); }
    function base(type, message) { return { id: uid('fb'), type, artifactId: meta.artifactId, artifactVersion: meta.artifactVersion, createdAt: new Date().toISOString(), message, url: location.href }; }
    function exportBundle() { return { protocol: 'loopkit.feedback_bundle.v0', runtimeVersion: VERSION, artifact: { id: meta.artifactId, version: meta.artifactVersion, title: meta.title, description: meta.description, url: location.href, feedback_policy: 'single-use' }, decisions, agent_instructions: agentInstructions, items: events.slice() }; }
    function exportMarkdown() { const b = exportBundle(), a = ['# LoopKit feedback bundle', '', `Artifact: ${b.artifact.title}`, `ID: ${b.artifact.id}`, `Version: ${b.artifact.version}`, 'Policy: feedback is single-use and applies only to this artifact version.', '']; if (decisions)
        a.push('## DECISIONS', decisions, ''); a.push('## Feedback items'); events.forEach((ev, i) => { a.push('', `### ${i + 1}. ${ev.type}`); if (ev.target)
        a.push(`Target: ${ev.target.id} — ${ev.target.title}`); if (ev.approximateTargets?.length) {
        a.push('Approximate targets (inferred only, not anchored):');
        ev.approximateTargets.forEach(t => a.push(`${t.rank}. ${t.kind} — ${t.title}`));
    } if (ev.point)
        a.push(`Point: x=${ev.point.x}, y=${ev.point.y}`); a.push(`Message: ${ev.message}`); }); a.push('', '## Machine-readable JSON', '```json', JSON.stringify(b, null, 2), '```'); return a.join('\n'); }
    async function copyBundle() { const t = exportMarkdown(); try {
        await navigator.clipboard.writeText(t);
    }
    catch {
        const a = document.createElement('textarea');
        a.value = t;
        document.body.appendChild(a);
        a.select();
        document.execCommand('copy');
        a.remove();
    } toast('Feedback bundle copied'); }
    function setCommentCursor(on) { const id = 'loopkit-comment-cursor-style'; let s = document.getElementById(id); if (on) {
        if (!s) {
            s = document.createElement('style');
            s.id = id;
            s.textContent = '*{cursor:url("data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A//www.w3.org/2000/svg%27%20width%3D%2728%27%20height%3D%2728%27%20viewBox%3D%270%200%2028%2028%27%3E%3Cpath%20d%3D%27M4%203%20L21%2010%20L14%2013%20L11%2021%20Z%27%20fill%3D%27white%27%20stroke%3D%27black%27%20stroke-width%3D%272%27%20stroke-linejoin%3D%27round%27/%3E%3Cpath%20d%3D%27M14%204.5%20h8%20a3%203%200%200%201%203%203%20v6%20a3%203%200%200%201-3%203%20h-4%20l-4%204%20v-4%20h-1%27%20fill%3D%27white%27%20stroke%3D%27black%27%20stroke-width%3D%271.8%27%20stroke-linejoin%3D%27round%27/%3E%3Ccircle%20cx%3D%2717.5%27%20cy%3D%2710.5%27%20r%3D%271%27%20fill%3D%27black%27/%3E%3Ccircle%20cx%3D%2721%27%20cy%3D%2710.5%27%20r%3D%271%27%20fill%3D%27black%27/%3E%3C/svg%3E") 3 3, crosshair!important}';
            document.head.appendChild(s);
        }
    }
    else if (s)
        s.remove(); }
    function edgeDown(e) { if (!collapsed)
        return; const el = e.currentTarget, r = el.getBoundingClientRect(), t = performance.now(); drag = { sx: e.clientX, sy: e.clientY, px: e.clientX, py: e.clientY, cx: r.left + r.width / 2, cy: r.top + r.height / 2, ox: e.clientX - (r.left + r.width / 2), oy: e.clientY - (r.top + r.height / 2), vx: 0, vy: 0, time: t, pos: nearest(e.clientX, e.clientY), moved: false }; el.setPointerCapture?.(e.pointerId); }
    function edgeMove(e) { if (!drag)
        return; const el = e.currentTarget, now = performance.now(), dt = Math.max(8, now - drag.time), vx = (e.clientX - drag.px) / dt, vy = (e.clientY - drag.py) / dt; drag.vx = drag.vx * .55 + vx * .45; drag.vy = drag.vy * .55 + vy * .45; drag.px = e.clientX; drag.py = e.clientY; drag.time = now; if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 5)
        return; drag.moved = true; el.dataset.suppress = '1'; el.classList.add('drag'); const x = e.clientX - drag.ox, y = e.clientY - drag.oy; el.style.setProperty('--dx', x + 'px'); el.style.setProperty('--dy', y + 'px'); drag.cx = x; drag.cy = y; const p = projected(drag, e.clientX, e.clientY); drag.pos = nearest(p.x, p.y); showZone(drag.pos, el); stop(e); }
    function edgeUp(e) { if (!drag)
        return; const el = e.currentTarget, m = drag.moved, p = projected(drag, e.clientX, e.clientY), pos = nearest(p.x, p.y), fx = drag.cx, fy = drag.cy; drag = null; el.classList.remove('drag'); if (m) {
        snapEdge(el, pos, fx, fy);
        stop(e);
        setTimeout(() => delete el.dataset.suppress, 120);
    }
    else
        setCollapsed(false); }
    function projected(d, x, y) { const age = performance.now() - d.time, speed = Math.hypot(d.vx, d.vy); if (age > 220 || speed < .035)
        return { x: clamp(x, 0, innerWidth || 1), y: clamp(y, 0, innerHeight || 1) }; const fade = age <= 60 ? 1 : Math.max(0, 1 - (age - 60) / 160), ms = 210, max = 330, dx = clamp(d.vx * ms * fade, -max, max), dy = clamp(d.vy * ms * fade, -max, max); return { x: clamp(x + dx, 0, innerWidth || 1), y: clamp(y + dy, 0, innerHeight || 1) }; }
    function showZone(pos, edge) { const z = $('.zone'), p = posPoint(edge, pos); z.dataset.pos = pos; z.style.left = p.x + 'px'; z.style.top = p.y + 'px'; z.classList.add('show'); }
    function hideZone() { $('.zone').classList.remove('show'); }
    function snapEdge(edge, pos, fx, fy) { const p = posPoint(edge, pos); edge.style.setProperty('--sx', fx + 'px'); edge.style.setProperty('--sy', fy + 'px'); edge.classList.add('snap'); showZone(pos, edge); requestAnimationFrame(() => { edge.style.setProperty('--sx', p.x + 'px'); edge.style.setProperty('--sy', p.y + 'px'); }); setTimeout(() => { setPosition(pos); edge.classList.remove('snap'); edge.style.removeProperty('--sx'); edge.style.removeProperty('--sy'); hideZone(); }, 240); }
    function setPosition(pos) { host.dataset.pos = pos; localStorage.setItem(`loopkit:pos:${meta.artifactId}`, pos); }
    function posPoint(edge, pos) { const r = edge.getBoundingClientRect(), w = r.width || 98, h = r.height || 32, pad = 14, W = innerWidth, H = innerHeight, top = -14; const m = { 'top-notch': { x: W / 2, y: top + 15 }, 'top-left': { x: pad + w / 2, y: pad + h / 2 }, 'top-mid-left': { x: W * .25, y: pad + h / 2 }, 'top-center': { x: W / 2, y: pad + h / 2 }, 'top-mid-right': { x: W * .75, y: pad + h / 2 }, 'top-right': { x: W - pad - w / 2, y: pad + h / 2 }, 'right-top': { x: W - pad - w / 2, y: H * .25 }, 'right-center': { x: W - pad - w / 2, y: H / 2 }, 'right-bottom': { x: W - pad - w / 2, y: H * .75 }, 'bottom-right': { x: W - pad - w / 2, y: H - pad - h / 2 }, 'bottom-mid-right': { x: W * .75, y: H - pad - h / 2 }, 'bottom-center': { x: W / 2, y: H - pad - h / 2 }, 'bottom-mid-left': { x: W * .25, y: H - pad - h / 2 }, 'bottom-left': { x: pad + w / 2, y: H - pad - h / 2 }, 'left-bottom': { x: pad + w / 2, y: H * .75 }, 'left-center': { x: pad + w / 2, y: H / 2 }, 'left-top': { x: pad + w / 2, y: H * .25 } }; return m[pos] || m['top-right']; }
    function nearest(x, y) { const W = innerWidth, H = innerHeight; if (y <= 34 && x > W * .18 && x < W * .82)
        return 'top-notch'; const ds = [['top', y], ['right', W - x], ['bottom', H - y], ['left', x]].sort((a, b) => a[1] - b[1])[0][0]; return ds === 'top' ? hb('top', x, W) : ds === 'bottom' ? hb('bottom', x, W) : vb(ds, y, H); }
    function hb(edge, x, W) { const p = x / (W || 1); if (edge === 'top') {
        if (p < .16)
            return 'top-left';
        if (p < .38)
            return 'top-mid-left';
        if (p < .62)
            return 'top-center';
        if (p < .84)
            return 'top-mid-right';
        return 'top-right';
    } if (p < .16)
        return 'bottom-left'; if (p < .38)
        return 'bottom-mid-left'; if (p < .62)
        return 'bottom-center'; if (p < .84)
        return 'bottom-mid-right'; return 'bottom-right'; }
    function vb(edge, y, H) { const p = y / (H || 1); if (edge === 'right') {
        if (p < .34)
            return 'right-top';
        if (p < .66)
            return 'right-center';
        return 'right-bottom';
    } if (p < .34)
        return 'left-top'; if (p < .66)
        return 'left-center'; return 'left-bottom'; }
    function persist() { localStorage.setItem(key, JSON.stringify(events)); }
    function read(k, d) { try {
        return JSON.parse(localStorage.getItem(k) ?? JSON.stringify(d));
    }
    catch {
        return d;
    } }
    function releaseFocus() { try {
        root?.activeElement?.blur?.();
    }
    catch { } if (document.body) {
        if (!document.body.hasAttribute('tabindex'))
            document.body.setAttribute('tabindex', '-1');
        try {
            document.body.focus({ preventScroll: true });
        }
        catch { }
    } }
    function toast(m) { const t = $('.toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 1300); }
    function shake(el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
})();
(function () {
    'use strict';
    const VERSION = '0.1.0-forms';
    const FORM = '[data-loop-form]';
    const FIELD = '[data-loop-field]';
    const SUBMIT = '[data-loop-submit]';
    if (window.LoopKitForms && window.LoopKitForms.__installed)
        return;
    const ready = (fn) => {
        if (document.readyState === 'loading')
            document.addEventListener('DOMContentLoaded', fn, { once: true });
        else
            fn();
    };
    ready(() => waitForLoopKit(bindForms));
    function waitForLoopKit(fn, tries = 80) {
        if (window.LoopKit && window.LoopKit.__installed)
            return fn();
        if (tries <= 0)
            return;
        setTimeout(() => waitForLoopKit(fn, tries - 1), 50);
    }
    function bindForms() {
        document.querySelectorAll(FORM).forEach(bindForm);
        document.addEventListener('submit', onNativeSubmit, true);
        window.LoopKitForms = {
            __installed: true,
            version: VERSION,
            bind: bindForms,
            collect: collectForm,
            submit: submitForm
        };
        if (window.LoopKit) {
            window.LoopKit.forms = window.LoopKitForms;
        }
    }
    function bindForm(form) {
        if (!form || form.dataset.loopFormBound === '1')
            return;
        form.dataset.loopFormBound = '1';
        form.querySelectorAll(SUBMIT).forEach((button) => {
            button.addEventListener('click', (event) => {
                event.preventDefault();
                submitForm(form, button);
            });
        });
    }
    function onNativeSubmit(event) {
        const form = event.target?.closest(FORM);
        if (!form)
            return;
        event.preventDefault();
        submitForm(form, event.submitter);
    }
    function submitForm(form, submitter = null) {
        const data = collectForm(form);
        const event = {
            type: 'form.submit',
            message: data.formTitle || data.formId,
            formId: data.formId,
            formTitle: data.formTitle,
            formPrompt: data.formPrompt,
            fields: data.fields,
            fieldLabels: data.fieldLabels,
            fieldValuesText: data.fieldValuesText,
            fieldsMeta: data.fieldsMeta,
            source: {
                url: location.href,
                hash: location.hash || null
            }
        };
        window.LoopKit.saveEvent(event);
        form.dataset.loopSubmittedAt = new Date().toISOString();
        if (submitter)
            flashSubmitter(submitter);
        document.dispatchEvent(new CustomEvent('loopkit:form-submit', { detail: event }));
        return event;
    }
    function collectForm(form) {
        const formId = form.dataset.loopForm || form.id || `form.${hash(pathOf(form))}`;
        const formTitle = form.dataset.loopTitle
            || form.dataset.loopFormTitle
            || form.querySelector('[data-loop-form-title]')?.textContent?.trim()
            || form.querySelector('h1,h2,h3,legend')?.textContent?.trim()
            || formId;
        const formPrompt = form.dataset.loopPrompt
            || form.querySelector('[data-loop-prompt]')?.textContent?.trim()
            || '';
        const fields = {};
        const fieldLabels = {};
        const fieldValuesText = {};
        const fieldsMeta = {};
        const seen = new Set();
        form.querySelectorAll(FIELD).forEach((field) => {
            const name = field.dataset.loopField || field.name || field.id;
            if (!name || seen.has(name))
                return;
            seen.add(name);
            const group = Array.from(form.querySelectorAll(`${FIELD}[data-loop-field="${escapeCss(name)}"],${FIELD}[name="${escapeCss(name)}"]`));
            const value = valueOf(field, group);
            const valueText = valueTextOf(field, group, value);
            const label = labelOf(field, name);
            fields[name] = value;
            fieldLabels[name] = label;
            fieldValuesText[name] = valueText;
            fieldsMeta[name] = metaOf(field, group, label);
        });
        return {
            formId,
            formTitle,
            formPrompt,
            fields,
            fieldLabels,
            fieldValuesText,
            fieldsMeta
        };
    }
    function valueOf(field, group) {
        const type = fieldType(field);
        if (type === 'checkbox')
            return group.filter((item) => item.checked).map((item) => item.value);
        if (type === 'radio')
            return group.find((item) => item.checked)?.value || '';
        if (isSelect(field) && field.multiple)
            return Array.from(field.selectedOptions).map((option) => option.value);
        return field.value ?? '';
    }
    function valueTextOf(field, group, value) {
        const type = fieldType(field);
        if (type === 'checkbox') {
            return group.filter((item) => item.checked).map((item) => optionLabel(item));
        }
        if (type === 'radio')
            return optionLabel(group.find((item) => item.checked)) || '';
        if (isSelect(field)) {
            if (field.multiple)
                return Array.from(field.selectedOptions).map((option) => option.textContent.trim());
            return field.selectedOptions?.[0]?.textContent?.trim() || String(value ?? '');
        }
        return String(value ?? '');
    }
    function metaOf(field, group, label) {
        const type = fieldType(field);
        const meta = { name: field.dataset.loopField || field.name || field.id, label, type };
        if (type === 'checkbox' || type === 'radio') {
            meta.options = group.map((item) => ({ value: item.value, label: optionLabel(item) }));
        }
        else if (isSelect(field)) {
            meta.options = Array.from(field.options).map((option) => ({ value: option.value, label: option.textContent.trim() }));
            meta.multiple = !!field.multiple;
        }
        return meta;
    }
    function isSelect(field) { return field.tagName === 'SELECT'; }
    function fieldType(field) {
        if (!field)
            return 'text';
        if (field.tagName === 'TEXTAREA')
            return 'textarea';
        if (isSelect(field))
            return 'select';
        return (field.type || field.tagName || 'text').toLowerCase();
    }
    function labelOf(field, fallback) {
        return field.dataset.loopLabel
            || field.getAttribute('aria-label')
            || field.closest('label')?.querySelector('[data-loop-label]')?.textContent?.trim()
            || field.closest('[data-loop-field-wrap]')?.querySelector('[data-loop-label]')?.textContent?.trim()
            || field.closest('label')?.textContent?.replace(field.value || '', '')?.trim()
            || fallback;
    }
    function optionLabel(item) {
        if (!item)
            return '';
        return item.dataset.loopValueLabel
            || item.closest('label')?.querySelector('[data-loop-option-label]')?.textContent?.trim()
            || item.closest('label')?.textContent?.trim()
            || item.getAttribute('aria-label')
            || item.value;
    }
    function pathOf(el) {
        const parts = [];
        let n = el;
        while (n && n.nodeType === 1 && n !== document.documentElement) {
            const tagName = n.tagName;
            let part = tagName.toLowerCase();
            if (n.id) {
                part += `#${n.id}`;
                parts.unshift(part);
                break;
            }
            const parent = n.parentElement;
            if (parent) {
                const same = Array.from(parent.children).filter((child) => child.tagName === tagName);
                if (same.length > 1)
                    part += `:nth-of-type(${same.indexOf(n) + 1})`;
            }
            parts.unshift(part);
            n = parent;
        }
        return parts.join(' > ');
    }
    function hash(value) {
        let h = 2166136261;
        const text = String(value || '');
        for (let i = 0; i < text.length; i += 1) {
            h ^= text.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        return (h >>> 0).toString(36);
    }
    function escapeCss(value) {
        return typeof window.CSS?.escape === "function" ? CSS.escape(value) : String(value).replace(/[^a-zA-Z0-9_-]/g, '\\$&');
    }
    function flashSubmitter(button) {
        const previous = button.textContent;
        button.textContent = button.dataset.loopSubmitSavedText || 'Saved';
        button.disabled = true;
        setTimeout(() => {
            button.textContent = previous;
            button.disabled = false;
        }, 900);
    }
})();
(function () {
    'use strict';
    const VERSION = '0.1.0-ui-state';
    if (window.LoopKitUiState && window.LoopKitUiState.__installed)
        return;
    const ready = (fn) => {
        if (document.readyState === 'loading')
            document.addEventListener('DOMContentLoaded', fn, { once: true });
        else
            fn();
    };
    ready(() => waitForLoopKit(install));
    function waitForLoopKit(fn, tries = 80) {
        if (window.LoopKit && window.LoopKit.__installed)
            return fn();
        if (tries <= 0)
            return;
        setTimeout(() => waitForLoopKit(fn, tries - 1), 50);
    }
    function install() {
        const api = window.LoopKit;
        if (!api || api.__uiStatePatched)
            return;
        const originalExportBundle = api.exportBundle?.bind(api);
        const originalCopyBundle = api.copyBundle?.bind(api);
        api.getUiState = getUiState;
        api.ensureUiStateEvent = ensureUiStateEvent;
        if (originalExportBundle) {
            api.exportBundle = function exportBundleWithUiState() {
                ensureUiStateEvent();
                return originalExportBundle();
            };
        }
        if (originalCopyBundle) {
            api.copyBundle = async function copyBundleWithUiState() {
                ensureUiStateEvent();
                return originalCopyBundle();
            };
        }
        patchShadowCopyButtons();
        window.LoopKitUiState = {
            __installed: true,
            version: VERSION,
            get: getUiState,
            ensureEvent: ensureUiStateEvent
        };
        api.__uiStatePatched = true;
    }
    function patchShadowCopyButtons() {
        const root = document.getElementById('loopkit-root')?.shadowRoot;
        if (!root)
            return;
        root.querySelectorAll('[data-copy]').forEach((button) => {
            if (button.dataset.loopUiStatePatched === '1')
                return;
            button.dataset.loopUiStatePatched = '1';
            button.addEventListener('click', () => ensureUiStateEvent(), true);
        });
    }
    function ensureUiStateEvent() {
        const api = window.LoopKit;
        if (!api || !api.getEvents || !api.saveEvent)
            return null;
        const current = api.getEvents().filter((event) => event.type === 'ui.state' && event.source === 'loopkit-runtime');
        current.forEach((event) => {
            try {
                api.deleteEvent?.(event.id);
            }
            catch { }
        });
        const event = {
            type: 'ui.state',
            message: 'LoopKit UI state',
            source: 'loopkit-runtime',
            ui: getUiState()
        };
        api.saveEvent(event);
        return event;
    }
    function getUiState() {
        const meta = window.LoopKit?.meta || {};
        const artifactId = meta.artifactId || meta.artifact_id || document.title || 'artifact';
        const artifactVersion = meta.artifactVersion || meta.artifact_version || 'v1';
        const ui = read(`loopkit:ui:${artifactId}:${artifactVersion}`, {});
        const position = read(`loopkit:pos:${artifactId}`, 'top-right');
        return {
            schema: 'loopkit.ui_state.v0',
            capturedAt: new Date().toISOString(),
            artifactId,
            artifactVersion,
            loopkit: {
                collapsed: !!ui.collapsed,
                position
            },
            viewport: {
                width: window.innerWidth,
                height: window.innerHeight
            }
        };
    }
    function read(key, fallback) {
        try {
            return JSON.parse(localStorage.getItem(key) ?? JSON.stringify(fallback));
        }
        catch {
            return fallback;
        }
    }
})();
