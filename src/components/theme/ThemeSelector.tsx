"use client";

import {useTheme} from "next-themes";
import {useSyncExternalStore} from "react";
import {Moon, Sun} from "lucide-react";

const subscribe=()=>()=>{};

export default function ThemeSelector() {
  const {resolvedTheme,setTheme}=useTheme();
  const mounted=useSyncExternalStore(subscribe,()=>true,()=>false);
  const dark=mounted?resolvedTheme!=="light":true;
  const Icon=dark?Moon:Sun;
  return <button type="button" role="switch" aria-label="Tema escuro" aria-checked={dark} disabled={!mounted}
    onClick={()=>setTheme(dark?"light":"dark")}
    className="flex min-h-11 w-full min-w-0 items-center gap-3 rounded-lg px-3 py-2 text-sm text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
    <Icon className="size-4 shrink-0" aria-hidden="true" />
    <span className="flex-1 text-left">Tema escuro</span>
    <span aria-hidden="true" className={`inline-flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 ${dark?'border-primary bg-primary':'border-input bg-muted'}`}>
      <span className={`size-4 rounded-full shadow-sm transition-transform motion-reduce:transition-none ${dark?'translate-x-5 bg-primary-foreground':'translate-x-0 bg-foreground'}`} />
    </span>
  </button>;
}
