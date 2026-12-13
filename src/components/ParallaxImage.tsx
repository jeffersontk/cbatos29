"use client";

import Image, { type ImageProps } from "next/image";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

type Props = Omit<ImageProps, "fill" | "className"> & {className?: string; imageClassName?: string};

/** Bounded scroll depth on the photo only; content and layout stay still. */
export default function ParallaxImage({className, imageClassName, alt, ...image}: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const container = frame.current;
    const photo = layer.current;
    if (!container || !photo) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let dispose = () => {};
    function configure() {
      dispose();
      photo!.style.removeProperty("transform");
      if (preference.matches) return;
      let visible = false;
      let pending = 0;
      function update() {
        pending = 0;
        const bounds = container!.getBoundingClientRect();
        const viewport = window.innerHeight;
        const progress = Math.max(-1, Math.min(1, (viewport / 2 - bounds.top - bounds.height / 2) / ((viewport + bounds.height) / 2)));
        const distance = window.innerWidth < 768
          ? Math.min(120, viewport * 0.16)
          : Math.min(260, viewport * 0.3);
        photo!.style.transform = `translate3d(0, ${progress * distance}px, 0)`;
      }
      function schedule() {
        if (visible && !pending) pending = window.requestAnimationFrame(update);
      }
      const observer = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible) schedule();
        else if (pending) { window.cancelAnimationFrame(pending); pending = 0; }
      });
      observer.observe(container!);
      window.addEventListener("scroll", schedule, {passive: true});
      window.addEventListener("resize", schedule);
      dispose = () => {
        observer.disconnect();
        window.removeEventListener("scroll", schedule);
        window.removeEventListener("resize", schedule);
        window.cancelAnimationFrame(pending);
      };
    }
    configure();
    preference.addEventListener("change", configure);
    return () => { dispose(); preference.removeEventListener("change", configure); };
  }, []);
  return <div ref={frame} className={cn("parallax-image absolute inset-0 overflow-hidden", className)}>
    <div ref={layer} className="parallax-image-layer absolute inset-x-0">
      <Image {...image} alt={alt} fill className={cn("object-cover", imageClassName)} />
    </div>
  </div>;
}
