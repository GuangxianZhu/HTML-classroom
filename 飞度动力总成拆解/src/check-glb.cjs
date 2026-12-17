const fs=require('fs');
const validator=require('gltf-validator');
validator.validateBytes(new Uint8Array(fs.readFileSync('out/FIT-eHEV.glb')), {maxIssues:60}).then(report=>{
  const k=report.issues;
  console.log('GLB validation',k.numErrors,k.numWarnings,k.numInfos);console.log(k.messages.slice(0,4));
  if(k.numErrors)process.exitCode=1
})
