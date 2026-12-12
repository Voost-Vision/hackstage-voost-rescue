import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

export async function openSet(width=1280, height=720, file='index.html',capture=true) {
  const browser = await chromium.launch({
    executablePath:process.env.CHROME || (process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':'/usr/bin/google-chrome'),
    headless:true, args:['--enable-gpu',...(process.platform==='win32'?['--use-angle=d3d11','--disable-direct-composition','--disable-gpu-compositing','--disable-features=DirectComposition,CalculateNativeWinOcclusion']:process.env.SOFTWARE_GL?['--use-angle=swiftshader']:
        process.env.VULKAN_GL==='1'?['--use-gl=angle','--use-angle=vulkan','--enable-features=Vulkan','--disable-vulkan-surface','--ozone-platform=headless']:[]),'--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader',
      '--disable-background-networking','--disable-extensions','--disable-sync','--no-first-run']
  });
  const page=await browser.newPage({viewport:{width,height},offline:true});
  // Randarea software împărțită cu alte capturi poate întârzia primul cadru.
  if(process.env.SOFTWARE_GL)page.setDefaultTimeout(120000);
  const errors=[];
  page.on('pageerror', e=>{console.error(e.message);errors.push(e.message)});
  page.on('console', m=>{if(m.type()==='error')errors.push(m.text()); if(m.type()!=='debug')console.log(m.text().slice(0,600))});
  page.on('request', r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  try {
    await page.goto(pathToFileURL(resolve(file)).href+(capture?'?capture=1':''));
    console.log(await page.evaluate(()=>{
      const gl=document.querySelector('canvas')?.getContext('webgl2') || document.createElement('canvas').getContext('webgl2');
      const ext=gl?.getExtension('WEBGL_debug_renderer_info');return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'Context indisponibil';
    }));
    return {browser,page,errors};
  } catch(e) {await browser.close();throw e}
}
