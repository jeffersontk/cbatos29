"use client";
import { useState, type ComponentProps } from "react";
import { Input } from "@/components/ui/input";
export default function PasswordInput(props: ComponentProps<typeof Input>) {
  const [visible, setVisible] = useState(false);
  return <div className="relative"><Input {...props} type={visible ? "text" : "password"} className={`pr-24 ${props.className ?? ""}`} /><button type="button" aria-controls={props.id} aria-pressed={visible} aria-label={visible ? "Ocultar senha" : "Mostrar senha"} onClick={() => setVisible(value => !value)} className="absolute inset-y-0 right-0 min-w-20 rounded-r-lg px-3 text-sm focus-visible:ring-2 focus-visible:ring-primary">{visible ? "Ocultar" : "Mostrar"}</button></div>;
}
