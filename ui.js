"use strict";
const m=CueRecover, by=id=>document.getElementById(id);
let payload="";
function show(text,error=false){by("message").textContent=text;by("message").classList.toggle("error",error);}
function clear(){payload="";by("result").hidden=true;}
function add(parent,tag,content,cls){
  const x=document.createElement(tag);if(content!==undefined)x.textContent=content;if(cls)x.className=cls;parent.append(x);return x;
}
function compare(){
  clear();
  try {
    const original=m.parseVtt(by("track").value), timing=m.parseAnchors(by("anchors").value), result=m.recover(original,timing);
    by("summary").textContent=result.cues.length+" cues aligned · "+(result.rate*100).toFixed(3)+"% clock rate";
    by("warning").textContent=result.ignored?"Anchor "+result.ignored+" excluded. Verify this mark before using the file.":"All anchors agree within ±120 ms.";
    by("marks").replaceChildren();
    for(const row of result.rows)add(by("marks"),"li","Anchor "+row.i+": "+(row.error>0?"+":"")+row.error+" ms residual"+(row.i===result.ignored?" (excluded)":""));
    by("cues").replaceChildren();
    for(let i=0;i<original.length;i++){
      const li=add(by("cues"),"li",undefined,"compare");
      [original[i],result.cues[i]].forEach((cue,j)=>{
        const box=add(li,"div",undefined,j?"cue correct":"cue");
        add(box,"span",m.formatTime(cue.start)+" → "+m.formatTime(cue.end));
        add(box,"p",cue.lines.join("\n"));
      });
    }
    payload=m.exportVtt(result.cues);
    by("result").hidden=false;
    show("Alignment ready. Compare the original and corrected cues below.");
  } catch(e){show(e.message,true);}
}
function sample(){by("track").value=m.sampleVtt;by("anchors").value=m.sampleAnchors;compare();}
by("form").addEventListener("submit",e=>{e.preventDefault();compare();});
by("form").addEventListener("input",()=>{clear();show("Inputs changed. Align captions to review a fresh result.");});
by("sample").addEventListener("click",sample);
by("export").addEventListener("click",()=>{
  if(!payload)return;
  const url=URL.createObjectURL(new Blob([payload],{type:"text/vtt;charset=utf-8"}));
  const link=document.createElement("a");link.href=url;link.download="captions-corrected.vtt";link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
});
sample();