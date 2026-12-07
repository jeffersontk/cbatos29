import type { CSSProperties } from "react";

export function landingTheme(color:string):CSSProperties {
  const hex=/^#[0-9a-f]{6}$/i.test(color)?color:"#0D47A1";
  const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
  const max=Math.max(r,g,b),min=Math.min(r,g,b),delta=max-min,light=(max+min)/2;
  const saturation=delta===0?0:delta/(1-Math.abs(2*light-1));
  let hue=delta===0?0:max===r?((g-b)/delta)%6:max===g?(b-r)/delta+2:(r-g)/delta+4;
  hue=(hue*60+360)%360;
  const hsl=`${hue.toFixed(1)} ${(saturation*100).toFixed(1)}% ${(light*100).toFixed(1)}%`;
  return {"--primary":hsl,"--primary-foreground":light > .65 ? "222 55% 13%" : "0 0% 100%","--ring":hsl} as CSSProperties;
}
