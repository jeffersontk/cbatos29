"use client";
import { useCallback, useRef, useState } from "react";
import { useUnsavedChanges } from "./useUnsavedChanges";

const serialize = (form:HTMLFormElement) => JSON.stringify([...form.querySelectorAll<HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement>("input,select,textarea")].map(element=>[element.name,element.type,element instanceof HTMLInputElement&&(element.type==="checkbox"||element.type==="radio")?element.checked:element.value]));

/** Compares actual form values so restoring the initial values clears the warning. */
export function useFormChanges() {
  const baseline = useRef("");
  const form = useRef<HTMLFormElement | null>(null);
  const [dirty, setDirty] = useState(false);
  const ref = useCallback((node: HTMLFormElement | null) => {
    form.current = node;
    if (node) baseline.current = serialize(node);
  }, []);
  const confirmDiscard = useUnsavedChanges(dirty);
  return {
    attachForm: ref,
    "data-dirty": dirty ? "true" : undefined,
    onChange: () => { if (form.current) setDirty(serialize(form.current) !== baseline.current); },
    onClick: () => { queueMicrotask(() => { if (form.current) setDirty(serialize(form.current) !== baseline.current); }); },
    dirty,
    confirmDiscard,
    reset: () => { if (form.current) baseline.current = serialize(form.current); setDirty(false); },
  };
}
