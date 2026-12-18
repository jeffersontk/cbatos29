"use client";
import {useState} from "react";
import Image from "next/image";
import Link from "next/link";
import {Download,Check} from "lucide-react";
import {Button} from "@/components/ui/button";
import {usePwa} from "./PwaProvider";

export default function InstallAppCard(){
 const {canInstall,standalone,installed,isIos,ready,install}=usePwa();
 const [busy,setBusy]=useState(false),[message,setMessage]=useState("");
 async function add(){
  if(busy)return;setBusy(true);setMessage("");
  try{const accepted=await install();setMessage(accepted?"Instalação solicitada. Siga a confirmação do seu navegador.":"Você pode instalar depois, quando preferir.");}
  catch{setMessage("Use a opção Instalar aplicativo ou Adicionar à tela inicial no menu do navegador.");}
  finally{setBusy(false);}
 }
 return <section className="mx-auto w-full max-w-lg space-y-6 rounded-2xl border border-white/20 bg-card p-5 text-foreground shadow-lg sm:p-8" aria-labelledby="install-title">
  <Image src="/pwa/icon-192.png" alt="CB Atos 29" width={72} height={72} className="rounded-2xl" loading="eager" />
  <div className="space-y-3"><h1 id="install-title" className="text-3xl font-bold tracking-tight">Sua comunidade, na tela inicial.</h1><p className="text-muted-foreground">Adicione o Atos 29 para abrir seu portal como aplicativo e acessar células, eventos, EBD e agenda.</p></div>
  {standalone||installed?<p role="status" className="flex items-center gap-2 text-sm"><Check className="size-5 text-primary" aria-hidden="true"/>{standalone?"Você já está usando o aplicativo.":"Aplicativo adicionado. Abra pelo ícone do Atos 29."}</p>:<>
   {canInstall&&<Button onClick={()=>void add()} disabled={busy} className="min-h-12 w-full"><Download className="mr-2 size-4" aria-hidden="true"/>{busy?"Abrindo instalação…":"Instalar aplicativo"}</Button>}
   <div className="space-y-3 rounded-xl border p-4 text-sm">
    <h2 className="font-semibold">{isIos?"No iPhone ou iPad":"Pelo menu do navegador"}</h2>
    {isIos?<p className="leading-relaxed text-muted-foreground">Abra este site no Safari, toque em <strong>Compartilhar</strong> e escolha <strong>Adicionar à Tela de Início</strong>. Depois, confirme em <strong>Adicionar</strong>.</p>:<p className="leading-relaxed text-muted-foreground">Abra o menu do Chrome ou Edge e escolha <strong>Instalar aplicativo</strong> ou <strong>Adicionar à tela inicial</strong>. A opção pode variar conforme o navegador.</p>}
   </div>
  </>}
  {message&&<p role="status" className="text-sm text-muted-foreground">{message}</p>}
  <p className="text-sm leading-relaxed text-muted-foreground">O portal precisa de internet para consultar dados e salvar alterações. {ready?"A tela de reconexão já está pronta para quando a conexão cair.":"Conecte-se à internet para instalar e preparar o aplicativo."}</p>
  <Button asChild variant="outline" className="min-h-11 w-full"><Link href="/portal">Abrir meu portal</Link></Button>
 </section>;
}
