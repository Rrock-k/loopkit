/** LoopKit's browser globals and feedback protocol. */
export {};

declare global {
  interface LoopKitArtifact {
    artifactId: string;
    artifactVersion: string;
    title: string;
    description: string;
    artifact_id?: string;
    artifact_version?: string;
  }

  type LoopKitPseudo = '::before' | '::after';
  interface LoopKitPoint { x: number; y: number; relX?: number; relY?: number }
  interface LoopKitTarget {
    id: string;
    kind: string;
    title: string;
    selector: string;
    stability: 'data-loop-id' | 'pseudo-data-loop-id' | 'dom-generated' | 'pseudo-dom-generated';
    pseudo?: LoopKitPseudo;
    tag: string;
    classes: string[];
    text: string;
    rect: { x: number; y: number; width: number; height: number };
  }
  interface LoopKitApproximateTarget {
    rank: number;
    id: string;
    kind: string;
    title: string;
    selector: string;
    stability: string;
    accuracy: 'approximate';
    anchoring: 'none';
  }

  interface LoopKitEventInput {
    type?: string;
    message?: string;
    target?: LoopKitTarget | null;
    approximateTargets?: LoopKitApproximateTarget[];
    point?: LoopKitPoint | null;
    [field: string]: unknown;
  }
  interface LoopKitEvent extends LoopKitEventInput {
    id: string;
    type: string;
    message: string;
    artifactId: string;
    artifactVersion: string;
    createdAt: string;
    url: string;
  }
  interface LoopKitFeedbackBundle {
    protocol: 'loopkit.feedback_bundle.v0';
    runtimeVersion: string;
    artifact: { id: string; version: string; title: string; description: string; url: string; feedback_policy: 'single-use' };
    decisions: string;
    agent_instructions: string;
    items: LoopKitEvent[];
  }

  type LoopKitFieldValue = string | string[];
  interface LoopKitFieldMeta {
    name: string;
    label: string;
    type: string;
    options?: { value: string; label: string }[];
    multiple?: boolean;
  }
  interface LoopKitFormData {
    formId: string;
    formTitle: string;
    formPrompt: string;
    fields: Record<string, LoopKitFieldValue>;
    fieldLabels: Record<string, string>;
    fieldValuesText: Record<string, LoopKitFieldValue>;
    fieldsMeta: Record<string, LoopKitFieldMeta>;
  }
  interface LoopKitFormEvent extends LoopKitFormData, LoopKitEventInput {
    type: 'form.submit';
    message: string;
    source: { url: string; hash: string | null };
  }
  interface LoopKitFormsApi {
    __installed: true;
    version: string;
    bind(): void;
    collect(form: HTMLElement): LoopKitFormData;
    submit(form: HTMLElement, submitter?: HTMLElement | null): LoopKitFormEvent;
  }
  interface LoopKitUiState {
    schema: 'loopkit.ui_state.v0';
    capturedAt: string;
    artifactId: string;
    artifactVersion: string;
    loopkit: { collapsed: boolean; position: string };
    viewport: { width: number; height: number };
  }
  interface LoopKitUiStateEvent extends LoopKitEventInput {
    type: 'ui.state';
    message: string;
    source: 'loopkit-runtime';
    ui: LoopKitUiState;
  }
  interface LoopKitUiStateApi {
    __installed: true;
    version: string;
    get(): LoopKitUiState;
    ensureEvent(): LoopKitUiStateEvent | null;
  }
  interface LoopKitApi {
    __installed: true;
    __uiStatePatched?: boolean;
    version: string;
    meta: LoopKitArtifact;
    getEvents(): LoopKitEvent[];
    saveEvent(event: LoopKitEventInput): void;
    clearEvents(): void;
    deleteEvent(id: string): void;
    exportBundle(): LoopKitFeedbackBundle;
    exportMarkdown(): string;
    copyBundle(): Promise<void>;
    collapse(): void;
    expand(): void;
    forms?: LoopKitFormsApi;
    getUiState?(): LoopKitUiState;
    ensureUiStateEvent?(): LoopKitUiStateEvent | null;
  }

  interface Window {
    LoopKit?: LoopKitApi;
    LoopKitForms?: LoopKitFormsApi;
    LoopKitUiState?: LoopKitUiStateApi;
  }
  interface DocumentEventMap {
    'loopkit:form-submit': CustomEvent<LoopKitFormEvent>;
  }
}
