import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
execFileSync(process.execPath, ['node_modules/tailwindcss/lib/cli.js', '-i', 'styles.input.css', '-o', 'styles.css', '--minify'], {stdio:'inherit'});
fs.mkdirSync('dist/src', {recursive:true});
for (const file of ['index.html', 'styles.css', 'staff.css']) fs.copyFileSync(file, `dist/${file}`);
for (const file of ['app.js', 'booking.js', 'staff.js']) fs.copyFileSync(`src/${file}`, `dist/src/${file}`);
console.log('Built StudyRoom in dist/');
