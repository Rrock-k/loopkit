"use strict";
(() => {
    document.getElementById('js').textContent = 'JavaScript запустился ✅';
    document.getElementById('btn').addEventListener('click', () => { document.getElementById('js').textContent = 'Клик работает ✅'; });
})();
