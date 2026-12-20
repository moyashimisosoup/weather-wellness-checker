// Evaluation package only; never enables Pages or publishes.
import {readFile,copyFile,mkdir,lstat,readdir} from "node:fs/promises";
import {resolve,dirname,sep} from "node:path";
import {pathToFileURL} from "node:url";
export async function stage(root,out){
 root=resolve(root);out=resolve(out);
 if(root===out||root.startsWith(out+sep))throw Error("unsafe output directory");
 const sw=await readFile(resolve(root,"sw.js"),"utf8"),m=sw.match(/const FILES=([\s\S]*?);/);if(!m)throw Error("missing shell list");
 const files=[...JSON.parse(m[1]),"sw.js"];
 if(new Set(files).size!==files.length)throw Error("duplicate path");
 for(const path of files){if(!/^(index\.html|manifest\.webmanifest|sw\.js|assets\/(?:icon-g(?:-192|-512)?\.png|icons\/[a-z0-9-]+\.svg)|src\/[a-z0-9-]+\.(?:mjs|css)|evaluation\/(?:ai-bridge|reflection-model|reflection-storage-contract|reflection-timeline|reflection-draft)\.mjs)$/.test(path))throw Error("non-distributable path");const info=await lstat(resolve(root,path));if(!info.isFile()||info.isSymbolicLink())throw Error("invalid file")}
 await mkdir(out,{recursive:false}); // refuse existing paths; never delete anything
 for(const path of files){const dest=resolve(out,path);await mkdir(dirname(dest),{recursive:true});await copyFile(resolve(root,path),dest)}
 return files.sort()
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){if(process.argv.length!==3)throw Error("usage: node scripts/stage-evaluation.mjs NEW_OUTPUT_DIR");console.log((await stage(".",process.argv[2])).join("\n"))}
