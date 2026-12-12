import {validateBytes} from 'gltf-validator';
import {readFileSync,writeFileSync} from 'node:fs';
for(const which of ['decor','parc']){
const result=await validateBytes(new Uint8Array(readFileSync('build/'+which+'.glb')),{maxIssues:2000,writeTimestamp:false});
writeFileSync('build/'+(which==='decor'?'glb-validation':'glb-validation-parc')+'.json',JSON.stringify(result,null,2));
const {numErrors,numWarnings,messages}=result.issues;
console.log({numErrors,numWarnings},[...new Set(messages.map(m=>m.code))]);
for(const id of new Set(messages.filter(m=>m.severity<2).map(m=>m.code)))console.log(messages.find(m=>m.code===id));
if(numErrors>0||numWarnings>0)process.exitCode=1;
}
