"use strict";
(() => {
    const result = document.querySelector('#result');
    if (!result)
        throw new Error('Missing test output');
    const legacy = new URLSearchParams(location.search).has('legacy');
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    function assert(condition, message) {
        if (!condition)
            throw new Error(message);
    }
    function load(src) {
        return new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = src;
            script.onload = () => resolve();
            script.onerror = () => reject(new Error(`Could not load ${src}`));
            document.head.append(script);
        });
    }
    function click(root, selector) {
        const node = root.querySelector(selector);
        assert(node instanceof HTMLElement, `Missing control ${selector}`);
        node.click();
    }
    async function run() {
        // Optional plugins target the legacy toolbar. Without this flag the loader
        // starts the current runtime itself, exercising its deferred script path.
        if (legacy)
            await load('../../loopkit.js');
        await load('../../dist/loopkit.stable.js');
        await load('../feedback-in-toolbar.js');
        await load('../floating-collapse.js');
        await load('../notch-collapse.js');
        await wait(200);
        const host = document.querySelector('#loopkit-root');
        const shadow = host?.shadowRoot;
        const runtime = window.LoopKit;
        assert(host && shadow && runtime && Object.hasOwn(runtime, 'stableLoaderVersion') &&
            shadow.getElementById('loopkit-stable-drag-override'), 'Stable loader did not load the runtime');
        if (!legacy) {
            assert(document.querySelector('script[data-loopkit-stable-runtime]'), 'Stable loader did not inject a script');
            return;
        }
        assert(shadow.getElementById('loopkit-feedback-panel-style'), 'Feedback toolbar did not install');
        assert(shadow.getElementById('loopkit-floating-collapse-style'), 'Floating edge did not install');
        assert(shadow.getElementById('loopkit-notch-collapse-style'), 'Notch edge did not install');
        runtime.clearEvents();
        runtime.saveEvent({ type: 'custom', message: 'Plugin compilation smoke test' });
        click(shadow, '[data-toolbar-feedback]');
        const panel = shadow.querySelector('[data-toolbar-feedback-panel]');
        assert(panel?.classList.contains('is-open') && panel.textContent?.includes('Plugin compilation smoke test'), 'Saved feedback not rendered');
        assert(panel, 'Missing feedback panel');
        click(panel, '.tf-icon');
        click(panel, '.yes');
        assert(!runtime.getEvents().some((entry) => entry.message === 'Plugin compilation smoke test'), 'Feedback deletion did not reach the runtime');
        runtime.collapse();
        const edge = shadow.querySelector('.edge,[data-expand]');
        assert(edge instanceof HTMLElement, 'Missing collapse control');
        edge.dispatchEvent(new PointerEvent('pointerenter'));
        await wait(1300);
        assert(host.classList.contains('is-edge-ready'), 'Notch did not expand on hover');
        edge.click();
        assert(!host.classList.contains('is-collapsed'), 'Notch click did not expand runtime');
    }
    void run().then(() => {
        result.textContent = 'PASS';
    }, (error) => {
        result.textContent = 'FAIL: ' + (error instanceof Error ? error.message : String(error));
    });
})();
