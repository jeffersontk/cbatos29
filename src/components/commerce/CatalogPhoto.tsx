import Image from "next/image";
export default function CatalogPhoto({src,alt}:{src?:string;alt:string}) {
  if (!src?.startsWith('/demo/')) return null;
  return <div className="relative aspect-[16/9] overflow-hidden rounded-xl"><Image src={src} alt={alt} fill loading="lazy" sizes="(max-width: 768px) 100vw, 420px" className="object-cover" /></div>;
}
