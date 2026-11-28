/** Extract only supported YouTube URLs; never render pasted iframe HTML. */
export function youtubeEmbed(input:string):string|null {
  const text=input.trim();
  if(!text) return null;
  const source=text.startsWith("<") ? text.match(/\bsrc\s*=\s*["']([^"']+)["']/i)?.[1]?.replace(/&amp;/g,"&") : text;
  if(!source) return null;
  let url:URL;
  try {url=new URL(source);} catch {return null;}
  if(url.protocol!=="https:" || url.username || url.password) return null;
  const host=url.hostname.toLowerCase();
  if(!["youtube.com","www.youtube.com","m.youtube.com","youtube-nocookie.com","www.youtube-nocookie.com","youtu.be"].includes(host)) return null;
  if(url.pathname==="/embed/live_stream") {
    const channel=url.searchParams.get("channel");
    return channel && /^UC[\w-]{22}$/.test(channel) ? `https://www.youtube-nocookie.com/embed/live_stream?channel=${channel}` : null;
  }
  const id=host==="youtu.be" ? url.pathname.slice(1) : url.pathname==="/watch" ? url.searchParams.get("v") : url.pathname.match(/^\/(?:embed|live|shorts)\/([\w-]+)\/?$/)?.[1];
  return id && /^[\w-]{11}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
}

export function youtubeArchive(input:string) {
  return input.split("\n").map(line=>line.trim()).filter(Boolean).map((line,index)=>{
    const separator=line.indexOf("|");
    const title=separator<0 ? `Culto ${index+1}` : line.slice(0,separator).trim();
    const source=separator<0 ? line : line.slice(separator+1).trim();
    return {title,embed:youtubeEmbed(source)};
  });
}
