// Reduced checks are opt-in, never release certification. Unknown scope fails closed.
import {appendFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
export function classify({event,branch,message,comparison}){
 if(event!=="push"||branch==="main"||String(message||"").startsWith("Request private preview: "))return "full";
 const requested=branch.startsWith("study/")?"feature":branch.startsWith("integration-fast/")?"integration":"full";
 if(requested==="full")return "full";
 const allowed=new Set(["integration/index.html","integration/readers.test.mjs","docs/DEVELOPMENT-ROADMAP.md"]);
 if(!comparison||!["ahead","diverged"].includes(comparison.status)||!Number.isInteger(comparison.total_commits)||comparison.total_commits<1||comparison.total_commits>250||!Array.isArray(comparison.files)||!comparison.files.length||comparison.files.length>=300)return "full";
 if(!comparison.files.every(f=>f&&allowed.has(f.filename)&&["added","modified"].includes(f.status)&&!f.previous_filename))return "full";
 return requested;
}
export async function main(env=process.env){
 const event=env.GITHUB_EVENT_NAME||"",branch=env.GITHUB_REF_NAME||"",message=env.DB_HEAD_MESSAGE||"";
 let comparison=null;
 if(event==="push"&&(branch.startsWith("study/")||branch.startsWith("integration-fast/"))&&!message.startsWith("Request private preview: ")){
  try{
   if(!/^[a-f0-9]{40}$/.test(env.GITHUB_SHA||"")||!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(env.GITHUB_REPOSITORY||"")||!env.DB_COMPARE_TOKEN)throw Error("Missing comparison inputs");
   const response=await fetch("https://api.github.com/repos/"+env.GITHUB_REPOSITORY+"/compare/main..."+env.GITHUB_SHA,{headers:{Authorization:"Bearer "+env.DB_COMPARE_TOKEN,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"},signal:AbortSignal.timeout(15000)});
   if(!response.ok)throw Error("Comparison HTTP "+response.status);
   comparison=await response.json();
  }catch(error){console.warn("Comparison unavailable; using full verification:",error.message)}
 }
 const level=classify({event,branch,message,comparison});
 console.log("Verification tier: "+level);
 if(env.GITHUB_OUTPUT)appendFileSync(env.GITHUB_OUTPUT,"level="+level+"\n");
 if(env.GITHUB_STEP_SUMMARY)appendFileSync(env.GITHUB_STEP_SUMMARY,"## Verification tier: "+level+"\n\n"+(level==="full"?"Full integration checks (publication requests force complete editorial audit).":"Development checks only. No installable release artifacts or publication; full verification still required before release.")+"\n");
 return level;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
