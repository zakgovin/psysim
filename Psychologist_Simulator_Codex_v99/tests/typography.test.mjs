import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {isUtf8} from 'node:buffer';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../../',import.meta.url));
const forbidden=new RegExp([String.fromCodePoint(183), '&(?:middot|centerdot|#0*183|#x0*b7);',String.raw`\\(?:u0{2}b7|u\{0*b7\}|xb7|0{0,4}b7\b)`].join('|'),'i');
function inspect(dir) {
  for (const entry of readdirSync(dir,{withFileTypes:true})) {
    const path=join(dir,entry.name);
    if (entry.isDirectory()) {
      if (!['.git','node_modules','__pycache__'].includes(entry.name)) inspect(path);
    } else if (entry.isFile()) {
      const bytes=readFileSync(path);
      if (bytes.includes(0) || !isUtf8(bytes)) continue;
      assert.ok(!forbidden.test(bytes.toString('utf8')),'Запрещённый разделитель в '+path);
    }
  }
}
inspect(root);
