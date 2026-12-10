import {readFile,writeFile} from 'node:fs/promises';
import {dirname,join,resolve} from 'node:path';

const input=resolve(process.argv[2]??'dist/index.html');
const output=resolve(process.argv[3]??join(dirname(input),'只奶-群岛世界地图.html'));
const html=await readFile(input,'utf8');
if(!/<html\s[^>]*>/i.test(html)||!html.includes('地表世界地图')||/<script\b[^>]*\bsrc=/i.test(html))
  throw new Error('需要带有群岛航图的单文件离线构建。');
if(input===output)throw new Error('航图入口需要单独的输出文件。');
const atlas=html.replace(/<html\s/i,'<html data-entry="world" ').replace(/<title>[^<]*<\/title>/,'<title>群岛世界地图｜只奶：蛙去何从</title>');
await writeFile(output,atlas);
