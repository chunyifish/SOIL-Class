from pathlib import Path
from hashlib import sha256
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True)
    page=browser.new_page()
    page.goto(Path('outputs/SOIL-Class-0.6.0-教師設定助手.html').resolve().as_uri())
    project='https://abcdefghijklmnopqrst.supabase.co'
    page.locator('[data-mode=move]').click()
    page.fill('#project',project+'.invalid')
    assert page.locator('#finish').is_hidden()
    page.fill('#project','https://supabase.com/dashboard/project/abcdefghijklmnopqrst/settings/general')
    assert page.input_value('#url')==project
    assert page.locator('#finish').is_visible() and page.locator('#service').is_hidden()
    assert page.locator('#database').is_hidden() and page.locator('#newKey').is_hidden()
    page.locator('[data-mode=upgrade]').click()
    assert page.locator('#existing').is_visible() and page.locator('#fresh').is_hidden()
    assert page.locator('#newKey').is_hidden() and page.locator('#again').is_hidden()
    assert page.locator('#editor').get_attribute('href').endswith('/abcdefghijklmnopqrst/sql/new')
    assert page.locator('#functions').get_attribute('href').endswith('/abcdefghijklmnopqrst/functions')
    page.locator('[data-mode=new]').click()
    page.fill('#project',project+'/')
    assert page.locator('#database').is_hidden()
    page.locator('#generate').click()
    assert page.locator('#fresh').is_visible() and page.locator('#existing').is_hidden()
    page.wait_for_selector('#key', state='visible')
    key=page.locator('#key').input_value()
    sql=page.locator('#sql').input_value()
    assert len(key)==64 and key not in sql and sha256(key.encode()).hexdigest() in sql
    upgrade=page.locator('#upgrade').input_value()
    assert 'create table public.soil_classes' in upgrade and 'insert into public.soil_drawing_teacher_keys' not in upgrade
    assert 'create table public.soil_classes' in sql
    assert page.locator('#edge').input_value().strip()==Path('supabase/functions/soil-class/index.ts').read_text(encoding='utf8').strip()
    assert 'soil_drawing_rooms' not in sql and 'soil_drawing_submissions' not in sql
    import subprocess
    subprocess.run(['node','--input-type=module','-e',"""
import {PGlite} from './outputs/setup-test/node_modules/@electric-sql/pglite/dist/index.js';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const db=new PGlite();
await db.exec("create role anon; create role authenticated; create role service_role; create schema storage; create table storage.buckets(id text primary key,name text,public bool,file_size_limit int,allowed_mime_types text[])");
await db.exec(fs.readFileSync(0,'utf8'));
assert.equal((await db.query('select count(*) n from public.soil_drawing_teacher_keys')).rows[0].n,1);
assert.equal((await db.query('select public from storage.buckets')).rows[0].public,false);
assert.equal((await db.query('select count(*) n from public.soil_classes')).rows[0].n,0);
await db.close();
"""],input=sql,encoding='utf8',check=True)
    browser.close()
    print('setup OK')
