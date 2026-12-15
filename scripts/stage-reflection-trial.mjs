// Explicit extra page allowlist, separate from offline app cache.
import {copyFile,lstat,mkdir,readFile} from "node:fs/promises";
import {resolve,dirname} from "node:path";
import {pathToFileURL} from "node:url";
export const TRIAL_FILES=Object.freeze([
 "evaluation/reflection-trial.html","evaluation/reflection-trial.mjs","evaluation/reflection-idb.mjs",
 "evaluation/reflection-storage-contract.mjs","evaluation/reflection-model.mjs",
 "evaluation/reflection-timeline.mjs","evaluation/reflection-draft.mjs"
]);
export async function stageTrial(root,out){
 root=resolve(root);out=resolve(out);
 if(root===out)throw Error("unsafe output");
 for(const path of TRIAL_FILES){const from=resolve(root,path),to=resolve(out,path),info=await lstat(from);if(!info.isFile()||info.isSymbolicLink())throw Error("invalid file");await mkdir(dirname(to),{recursive:true});try{await copyFile(from,to,1)}catch(e){if(e.code!=="EEXIST")throw e;const existing=await lstat(to);if(!existing.isFile()||existing.isSymbolicLink()||!(await readFile(from)).equals(await readFile(to)))throw Error("staged module differs") }}
 return [...TRIAL_FILES]
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){if(process.argv.length!==3)throw Error("usage: node scripts/stage-reflection-trial.mjs STAGED_SITE");console.log((await stageTrial(".",process.argv[2])).join("\n"))}
