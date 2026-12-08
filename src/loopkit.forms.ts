(function(){
  'use strict';

  const VERSION = '0.1.0-forms';
  const FORM = '[data-loop-form]';
  const FIELD = '[data-loop-field]';
  const SUBMIT = '[data-loop-submit]';

  if (window.LoopKitForms && window.LoopKitForms.__installed) return;

  type FieldElement = HTMLElement & { name?: string; value?: string; checked?: boolean; type?: string };

  const ready = (fn: () => void) => {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn, { once: true });
    else fn();
  };

  ready(() => waitForLoopKit(bindForms));

  function waitForLoopKit(fn: () => void, tries = 80) {
    if (window.LoopKit && window.LoopKit.__installed) return fn();
    if (tries <= 0) return;
    setTimeout(() => waitForLoopKit(fn, tries - 1), 50);
  }

  function bindForms() {
    document.querySelectorAll<HTMLElement>(FORM).forEach(bindForm);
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

  function bindForm(form: HTMLElement) {
    if (!form || form.dataset.loopFormBound === '1') return;
    form.dataset.loopFormBound = '1';
    form.querySelectorAll<HTMLElement>(SUBMIT).forEach((button) => {
      button.addEventListener('click', (event) => {
        event.preventDefault();
        submitForm(form, button);
      });
    });
  }

  function onNativeSubmit(event: SubmitEvent) {
    const form = (event.target as Element | null)?.closest<HTMLElement>(FORM);
    if (!form) return;
    event.preventDefault();
    submitForm(form, event.submitter as HTMLElement | null);
  }

  function submitForm(form: HTMLElement, submitter: HTMLElement | null = null) {
    const data = collectForm(form);
    const event: LoopKitFormEvent = {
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

    window.LoopKit!.saveEvent(event);
    form.dataset.loopSubmittedAt = new Date().toISOString();
    if (submitter) flashSubmitter(submitter);
    document.dispatchEvent(new CustomEvent('loopkit:form-submit', { detail: event }));
    return event;
  }

  function collectForm(form: HTMLElement): LoopKitFormData {
    const formId = form.dataset.loopForm || form.id || `form.${hash(pathOf(form))}`;
    const formTitle = form.dataset.loopTitle
      || form.dataset.loopFormTitle
      || form.querySelector('[data-loop-form-title]')?.textContent?.trim()
      || form.querySelector('h1,h2,h3,legend')?.textContent?.trim()
      || formId;
    const formPrompt = form.dataset.loopPrompt
      || form.querySelector('[data-loop-prompt]')?.textContent?.trim()
      || '';

    const fields: Record<string, LoopKitFieldValue> = {};
    const fieldLabels: Record<string, string> = {};
    const fieldValuesText: Record<string, LoopKitFieldValue> = {};
    const fieldsMeta: Record<string, LoopKitFieldMeta> = {};
    const seen = new Set();

    form.querySelectorAll<FieldElement>(FIELD).forEach((field) => {
      const name = field.dataset.loopField || field.name || field.id;
      if (!name || seen.has(name)) return;
      seen.add(name);

      const group = Array.from(form.querySelectorAll<FieldElement>(`${FIELD}[data-loop-field="${escapeCss(name)}"],${FIELD}[name="${escapeCss(name)}"]`));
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

  function valueOf(field: FieldElement, group: FieldElement[]): LoopKitFieldValue {
    const type = fieldType(field);
    if (type === 'checkbox') return group.filter((item) => item.checked).map((item) => item.value!);
    if (type === 'radio') return group.find((item) => item.checked)?.value || '';
    if (isSelect(field) && field.multiple) return Array.from(field.selectedOptions).map((option) => option.value);
    return field.value ?? '';
  }

  function valueTextOf(field: FieldElement, group: FieldElement[], value: LoopKitFieldValue): LoopKitFieldValue {
    const type = fieldType(field);
    if (type === 'checkbox') {
      return group.filter((item) => item.checked).map((item) => optionLabel(item));
    }
    if (type === 'radio') return optionLabel(group.find((item) => item.checked)) || '';
    if (isSelect(field)) {
      if (field.multiple) return Array.from(field.selectedOptions).map((option) => option.textContent!.trim());
      return field.selectedOptions?.[0]?.textContent?.trim() || String(value ?? '');
    }
    return String(value ?? '');
  }

  function metaOf(field: FieldElement, group: FieldElement[], label: string) {
    const type = fieldType(field);
    const meta: LoopKitFieldMeta = { name: field.dataset.loopField || field.name || field.id, label, type };
    if (type === 'checkbox' || type === 'radio') {
      meta.options = group.map((item) => ({ value: item.value!, label: optionLabel(item) }));
    } else if (isSelect(field)) {
      meta.options = Array.from(field.options).map((option) => ({ value: option.value, label: option.textContent!.trim() }));
      meta.multiple = !!field.multiple;
    }
    return meta;
  }

  function isSelect(field: HTMLElement): field is HTMLSelectElement { return field.tagName === 'SELECT'; }

  function fieldType(field: FieldElement) {
    if (!field) return 'text';
    if (field.tagName === 'TEXTAREA') return 'textarea';
    if (isSelect(field)) return 'select';
    return (field.type || field.tagName || 'text').toLowerCase();
  }

  function labelOf(field: FieldElement, fallback: string) {
    return field.dataset.loopLabel
      || field.getAttribute('aria-label')
      || field.closest('label')?.querySelector('[data-loop-label]')?.textContent?.trim()
      || field.closest('[data-loop-field-wrap]')?.querySelector('[data-loop-label]')?.textContent?.trim()
      || field.closest('label')?.textContent?.replace(field.value || '', '')?.trim()
      || fallback;
  }

  function optionLabel(item: FieldElement | undefined): string {
    if (!item) return '';
    return item.dataset.loopValueLabel
      || item.closest('label')?.querySelector('[data-loop-option-label]')?.textContent?.trim()
      || item.closest('label')?.textContent?.trim()
      || item.getAttribute('aria-label')
      || item.value!;
  }

  function pathOf(el: Element) {
    const parts = [];
    let n: Element | null = el;
    while (n && n.nodeType === 1 && n !== document.documentElement) {
      const tagName = n.tagName;
      let part = tagName.toLowerCase();
      if (n.id) { part += `#${n.id}`; parts.unshift(part); break; }
      const parent: HTMLElement | null = n.parentElement;
      if (parent) {
        const same = Array.from(parent.children).filter((child) => child.tagName === tagName);
        if (same.length > 1) part += `:nth-of-type(${same.indexOf(n) + 1})`;
      }
      parts.unshift(part);
      n = parent;
    }
    return parts.join(' > ');
  }

  function hash(value: string) {
    let h = 2166136261;
    const text = String(value || '');
    for (let i = 0; i < text.length; i += 1) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36);
  }

  function escapeCss(value: string) {
    return typeof window.CSS?.escape === "function" ? CSS.escape(value) : String(value).replace(/[^a-zA-Z0-9_-]/g, '\\$&');
  }

  function flashSubmitter(button: HTMLElement & {disabled?: boolean}) {
    const previous = button.textContent;
    button.textContent = button.dataset.loopSubmitSavedText || 'Saved';
    button.disabled = true;
    setTimeout(() => {
      button.textContent = previous;
      button.disabled = false;
    }, 900);
  }
})();
