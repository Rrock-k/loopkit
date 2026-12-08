"use strict";
(() => {
    const slides = [...document.querySelectorAll('.slide')];
    const progress = document.querySelector('.progress span');
    const counter = document.querySelector('.counter');
    const toast = document.querySelector('.toast');
    let index = Number(new URLSearchParams(location.search).get('s') || 0);
    if (index < 0 || index >= slides.length)
        index = 0;
    function cleanText(el) {
        const clone = el.cloneNode(true);
        clone.querySelectorAll('button,.copy-pre').forEach(n => n.remove());
        return clone.innerText.replace(/\n{3,}/g, '\n\n').trim();
    }
    function show(i) {
        index = Math.max(0, Math.min(slides.length - 1, i));
        slides.forEach((s, n) => s.classList.toggle('active', n === index));
        counter.textContent = `${index + 1} / ${slides.length}`;
        progress.style.width = `${((index + 1) / slides.length) * 100}%`;
        history.replaceState(null, '', location.pathname + '?s=' + index);
    }
    function next() { show(index + 1); }
    function prev() { show(index - 1); }
    async function copySlide() {
        const text = cleanText(slides[index]);
        try {
            await navigator.clipboard.writeText(text);
            flash('Слайд скопирован');
        }
        catch (e) {
            fallbackCopy(text);
            flash('Скопировано');
        }
    }
    function fallbackCopy(text) {
        const t = document.createElement('textarea');
        t.value = text;
        document.body.appendChild(t);
        t.select();
        document.execCommand('copy');
        t.remove();
    }
    function flash(msg) { toast.textContent = msg; toast.style.display = 'block'; setTimeout(() => toast.style.display = 'none', 1100); }
    document.querySelector('[data-next]').addEventListener('click', next);
    document.querySelector('[data-prev]').addEventListener('click', prev);
    document.querySelector('[data-copy]').addEventListener('click', copySlide);
    document.addEventListener('keydown', e => {
        if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
            e.preventDefault();
            next();
        }
        if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
            e.preventDefault();
            prev();
        }
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'c' && !String(window.getSelection()).trim()) {
            e.preventDefault();
            copySlide();
        }
        if (e.key.toLowerCase() === 'c' && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName ?? '')) {
            copySlide();
        }
    });
    let touchStartX = 0;
    let touchStartY = 0;
    document.addEventListener('touchstart', e => {
        const touch = e.changedTouches[0];
        touchStartX = touch.clientX;
        touchStartY = touch.clientY;
    }, { passive: true });
    document.addEventListener('touchend', e => {
        const touch = e.changedTouches[0];
        const dx = touch.clientX - touchStartX;
        const dy = touch.clientY - touchStartY;
        if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.4)
            return;
        if (dx < 0)
            next();
        else
            prev();
    }, { passive: true });
    document.querySelectorAll('pre').forEach(pre => {
        const b = document.createElement('button');
        b.className = 'copy-pre';
        b.textContent = '⧉';
        b.title = 'Скопировать код';
        b.addEventListener('click', async () => { try {
            await navigator.clipboard.writeText(pre.innerText);
            flash('Код скопирован');
        }
        catch (e) {
            fallbackCopy(pre.innerText);
            flash('Код скопирован');
        } });
        pre.appendChild(b);
    });
    show(index);
})();
