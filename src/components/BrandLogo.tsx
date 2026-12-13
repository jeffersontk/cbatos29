import Image from "next/image";
import { cn } from "@/lib/utils";

/** Official vector lockup; fixed proportions avoid shifts while loading. */
export default function BrandLogo({name = "CB Atos 29", light = false, className, lazy = false}: {name?: string; light?: boolean; className?: string; lazy?: boolean}) {
  return <Image src="/brand/atos29-horizontal.svg" alt={name} width={4899} height={1640} loading={lazy ? "lazy" : "eager"} className={cn("h-auto w-[104px] shrink-0 object-contain", light && "brightness-0 invert", className)} />;
}
