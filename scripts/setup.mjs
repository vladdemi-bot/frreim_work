import {readFile,writeFile} from 'node:fs/promises';import {randomBytes} from 'node:crypto';
const root=new URL('../',import.meta.url);
try{const text=(await readFile(new URL('.env.example',root),'utf8')).replace('GENERATE_JWT_SECRET',randomBytes(32).toString('hex')).replace('GENERATE_WITH_SETUP','pr11:'+randomBytes(12).toString('hex')+':');await writeFile(new URL('.env',root),text,{flag:'wx',mode:0o600});}
catch(e){if(e.code!=='EEXIST')throw e;}
console.log('.env ready; existing settings preserved.');
