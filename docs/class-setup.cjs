const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
const read = file=>fs.readFileSync(path.join(root,'supabase',file),'utf8');
const source = read('functions/soil-class/index.ts');
const baseClass = read('migrations/20261213000100_soil_class.sql');
const plusSql = read('migrations/20261215000100_soil_plus.sql');
const legacy = read('migrations/20261212101720_soil_drawing.sql');

// 全新空白專案：建立金鑰表 + 私有 Storage Bucket + v0.6 基礎表 + v0.7 加分版表與函式
const baseParts = [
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
});

const sql = baseParts.concat([baseClass, plusSql]).join('\n');
// 從舊 beta.4 手繪專案升級至加分版
const upgrade = [baseClass, plusSql].join('\n');
// 從既有 v0.6.x 大班版無痛升級至加分版
const plusUpgrade = plusSql;

const bundle = JSON.stringify({sql,upgrade,plusUpgrade,source});
if(process.argv.includes('--stdout')) process.stdout.write(bundle);
else fs.writeFileSync(path.join(root,'dist-electron/class-setup.json'),bundle);
