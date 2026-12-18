import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "CB Atos 29",
    short_name: "Atos 29",
    description: "Sua comunidade, células, eventos e estudos em um só lugar.",
    lang: "pt-BR",
    start_url: "/portal",
    scope: "/",
    display: "standalone",
    background_color: "#101827",
    theme_color: "#101827",
    prefer_related_applications: false,
    icons: [
      {src:"/pwa/icon-192.png",sizes:"192x192",type:"image/png",purpose:"any"},
      {src:"/pwa/icon-512.png",sizes:"512x512",type:"image/png",purpose:"any"},
      {src:"/pwa/icon-maskable-512.png",sizes:"512x512",type:"image/png",purpose:"maskable"},
    ],
    shortcuts: [
      {name:"Minha agenda",url:"/portal/agenda"},
      {name:"Células",url:"/portal/celulas"},
      {name:"Assistir online",url:"/assistir"},
    ],
  };
}
