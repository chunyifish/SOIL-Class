const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
const read = file=>fs.readFileSync(path.join(root,'supabase',file),'utf8');
const source = read('functions/soil-class/index.ts');
const upgrade = read('migrations/20261213000100_soil_class.sql');
const legacy = read('migrations/20261212101720_soil_drawing.sql');
// Only reuse the private bucket and key table from beta.4.
const sql = [
  'create table public.soil_drawing_teacher_keys',
  'alter table public.soil_drawing_teacher_keys',
  'revoke all on public.soil_drawing_teacher_keys',
  'grant select on public.soil_drawing_teacher_keys',
  'insert into storage.buckets',
].map(prefix=>{
  const start = legacy.indexOf(prefix);
  const end = legacy.indexOf(';',start);
  if(start<0 || end<0) throw Error('Missing SQL: '+prefix);
  return legacy.slice(start,end+1);
}).concat(upgrade).join('\n');
const bundle = JSON.stringify({sql,upgrade,source});
if(process.argv.includes('--stdout')) process.stdout.write(bundle);
else fs.writeFileSync(path.join(root,'dist-electron/class-setup.json'),bundle);
