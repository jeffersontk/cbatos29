"use client";

import {ThemeProvider as NextThemeProvider, useTheme} from "next-themes";
import {useEffect} from "react";

function ThemeColor() {
  const {resolvedTheme}=useTheme();
  useEffect(()=>{
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',resolvedTheme==='light'?'#f7f9fc':'#101827');
  },[resolvedTheme]);
  return null;
}

export default function ThemeProvider({children}:{children:React.ReactNode}) {
  return <NextThemeProvider attribute="class" defaultTheme="dark" enableSystem storageKey="atos29-theme" disableTransitionOnChange><ThemeColor />{children}</NextThemeProvider>;
}
