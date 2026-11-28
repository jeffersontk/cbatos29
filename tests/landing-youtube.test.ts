import assert from "node:assert/strict";
import { test } from "node:test";
import { youtubeEmbed,youtubeArchive } from "../src/lib/landing/youtube";

test("YouTube accepts links and iframe sources without returning arbitrary HTML or permissions",()=>{
  const expected="https://www.youtube-nocookie.com/embed/abcdefghijk";
  for(const value of ["https://youtu.be/abcdefghijk","https://www.youtube.com/watch?v=abcdefghijk&si=tracking","https://www.youtube.com/live/abcdefghijk",'<iframe src="https://www.youtube.com/embed/abcdefghijk?autoplay=1" onload="alert(1)"></iframe>']) assert.equal(youtubeEmbed(value),expected);
  for(const value of ["javascript:alert(1)","https://youtube.com.evil.test/embed/abcdefghijk","https://user:pass@youtube.com/embed/abcdefghijk",'<iframe src="https://evil.test"></iframe>',"https://youtube.com/watch?v=bad","http://youtube.com/watch?v=abcdefghijk"]) assert.equal(youtubeEmbed(value),null);
});

test("recent services preserve administrator order and parse individual titles",()=>{
  const records=youtubeArchive("Culto de domingo | https://youtu.be/abcdefghijk\n\nCulto da família | https://www.youtube.com/watch?v=12345678901");
  assert.deepEqual(records.map(item=>item.title),["Culto de domingo","Culto da família"]);
  assert.ok(records.every(item=>item.embed?.startsWith("https://www.youtube-nocookie.com/embed/")));
});
