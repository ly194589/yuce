import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const base = fileURLToPath(new URL('../', import.meta.url));
const read = filename => fs.readFileSync(path.join(base,filename),'utf8').replace(/^\uFEFF/,'');
const svg = name => 'data:image/svg+xml;base64,'+Buffer.from(read(name)).toString('base64');
const style = read('style.css').replace('banner.svg',svg('banner.svg'));
const html = read('index.html').replaceAll('logo.svg',svg('logo.svg'))
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+style+'</style>')
  .replace(/<script src="([\w/.-]+)\.js"><\/script>/g,(_,file)=>'<script>\n'+read(file+'.js').replace(/<\/script/gi,'<\\/script')+'\n</script>')
  .replace('</body>',()=>`<!--\nSource archive: https://github.com/ahbencat/futurefortune\n${read('data/UPSTREAM_LICENSE')}\n-->\n</body>`);
if(html.includes('<script src=')||html.includes('href="style.css"')) throw new Error('Unexpected external dependency');
fs.writeFileSync(path.join(base,'彩数研究所.html'),html);
console.log('已生成彩数研究所.html，'+Math.round(Buffer.byteLength(html)/1024)+' KB');
