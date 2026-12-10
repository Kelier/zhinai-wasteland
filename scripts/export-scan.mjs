import {readFile,writeFile} from 'node:fs/promises';
import {dirname,join,resolve} from 'node:path';

const input=resolve(process.argv[2]??'dist/index.html');
const output=resolve(process.argv[3]??join(dirname(input),'只奶-十八层立体扫描图.html'));
const html=await readFile(input,'utf8');
if(!/<html\s[^>]*>/i.test(html)||!html.includes('扫描楼层索引')||/<script\b[^>]*\bsrc=/i.test(html))
  throw new Error('需要带有立体扫描台的单文件离线构建。');
if(input===output)throw new Error('扫描入口需要单独的输出文件。');
const scan=html.replace(/<html\s/i,'<html data-entry="scan" ').replace(/<title>[^<]*<\/title>/,'<title>深井立体扫描图｜只奶：蛙去何从</title>');
await writeFile(output,scan);
