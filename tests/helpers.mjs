import {fileURLToPath} from 'node:url';
export async function installContent(page) {
 for(const file of ['safety.js','dates.js','adapters.js','content.js']) {
  await page.addScriptTag({path:fileURLToPath(new URL('../src/'+file,import.meta.url))});
 }
}
