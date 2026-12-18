(function (factory) {
  const api=factory();
  if(typeof module==="object"&&module.exports) module.exports=api;
  else globalThis.CueRecover=api;
})(function(){
  "use strict";
  const TOLERANCE=120, MIN_SPAN=10000, MIN_RATE=.97, MAX_RATE=1.03;
  function parseTime(value) {
    const match=/^(?:(\d{2,}):)?([0-5]\d):([0-5]\d)\.(\d{3})$/.exec(value.trim());
    if(!match) throw Error("Use WebVTT time HH:MM:SS.mmm, or MM:SS.mmm: "+value);
    const t=Number(match[1]||0)*3600000+Number(match[2])*60000+Number(match[3])*1000+Number(match[4]);
    if(!Number.isSafeInteger(t)||t>86400000) throw Error("Timestamps must be within 24 hours.");
    return t;
  }
  function formatTime(t) {
    const pad=(v,p)=>String(v).padStart(p,"0");
    return pad(Math.floor(t/3600000),2)+":"+pad(Math.floor(t/60000)%60,2)+":"+pad(Math.floor(t/1000)%60,2)+"."+pad(t%1000,3);
  }
  function parseVtt(raw) {
    if(raw.length>250000) throw Error("Maximum caption input is 250,000 characters.");
    const chunks=raw.replace(/^\uFEFF/,"").replace(/\r\n?/g,"\n").trimEnd().split(/\n[ \t]*\n+/);
    if(chunks.shift()!=="WEBVTT") throw Error("Start with a plain WEBVTT header followed by a blank line.");
    const cues=[]; const names=new Set();
    for(const block of chunks) {
      if(!block.trim()) continue;
      const lines=block.split("\n"), head=lines.shift();
      if(/^(NOTE(?:\s|$)|STYLE(?:\s|$)|REGION(?:\s|$))/.test(head)) throw Error("NOTE, STYLE and REGION blocks are not supported. Nothing was exported.");
      const id=head.includes("-->")?"":head, timing=id?lines.shift():head;
      const m=/^(\S+)[ \t]+-->[ \t]+(\S+)(?:[ \t]+([^\n]+))?$/.exec(timing||"");
      if(!m||!lines.length||!lines.some(s=>s.trim())) throw Error("Cue "+(cues.length+1)+" needs valid timing and caption text.");
      if(m[3]) throw Error("Cue settings are unsupported; nothing was exported.");
      if(lines.some(s=>s.includes("-->")||s.includes("<")||s.includes(">"))) throw Error("Use plain-text captions without WebVTT tags or embedded timestamps.");
      if(id&&names.has(id)) throw Error("Cue identifiers must be unique.");
      if(id) names.add(id);
      const start=parseTime(m[1]),end=parseTime(m[2]);
      if(end<=start||cues.length&&start<cues.at(-1).start) throw Error("Cues must have positive duration and appear in start-time order.");
      cues.push({id,start,end,lines});
    }
    if(!cues.length||cues.length>400) throw Error("Use one to 400 plain-text cues.");
    return cues;
  }
  function parseAnchors(raw) {
    if(raw.length>10000) throw Error("Anchor input is too large.");
    const anchors=raw.trim().split(/\r?\n/).filter(s=>s.trim()).map((s,i)=>{
      const p=s.split(",");
      if(p.length!==2) throw Error("Anchor "+(i+1)+": enter source time, observed show time.");
      return {i:i+1, x:parseTime(p[0]),y:parseTime(p[1])};
    });
    if(anchors.length<4||anchors.length>16) throw Error("Enter four to sixteen anchors so one suspect marker can be checked.");
    if(new Set(anchors.map(a=>a.x)).size!==anchors.length) throw Error("Source times must be unique.");
    return anchors;
  }
  function model(points) {
    const a=[...points].sort((p,q)=>p.x-q.x);
    if(a.at(-1).x-a[0].x<MIN_SPAN||a.some((p,i)=>i&&p.y<=a[i-1].y)) return null;
    let x=0,y=0,n=a.length;
    for(const p of a){x+=p.x;y+=p.y;}
    x/=n;y/=n;
    let num=0,den=0;
    for(const p of a){num+=(p.x-x)*(p.y-y);den+=(p.x-x)**2;}
    const rate=num/den, offset=y-rate*x;
    const f=t=>rate*t+offset;
    if(rate<MIN_RATE-1e-12||rate>MAX_RATE+1e-12||a.some(p=>Math.abs(f(p.x)-p.y)>TOLERANCE)) return null;
    return {rate,offset,f,span:[a[0].x,a.at(-1).x]};
  }
  function recover(cues,anchors){
    let fitted=model(anchors), ignored=null;
    if(!fitted){
      const choices=anchors.flatMap((p,i)=>{
        const f=model(anchors.filter((_,j)=>i!==j));
        return f&&Math.abs(f.f(p.x)-p.y)>TOLERANCE?[{f,p}]:[];
      });
      if(choices.length!==1) throw Error(choices.length?"More than one anchor could be wrong. Verify the marks before exporting.":"No reliable alignment. Check the marks; only one bad anchor can be isolated.");
      fitted=choices[0].f;ignored=choices[0].p.i;
    }
    const endpoints=[...new Set(cues.flatMap(c=>[c.start,c.end]))].sort((a,b)=>a-b);
    if(endpoints[0]<fitted.span[0]||endpoints.at(-1)>fitted.span[1]) throw Error("Trusted anchors must bracket every cue. Add or verify an anchor before the first cue and after the last.");
    const shifted=endpoints.map(t=>Math.round(fitted.f(t)));
    if(shifted.some((t,i)=>t<0||t>86400000||i&&t<=shifted[i-1])) throw Error("Alignment would collapse or invalidate cue boundaries. Nothing was exported.");
    const map=new Map(endpoints.map((t,i)=>[t,shifted[i]]));
    return {rate:fitted.rate,offset:fitted.offset,ignored,rows:anchors.map(a=>({i:a.i,error:Math.round(a.y-fitted.f(a.x))})),
      cues:cues.map(c=>({...c,start:map.get(c.start),end:map.get(c.end)}))};
  }
  function exportVtt(cues){
    return "WEBVTT\n\n"+cues.map(c=>(c.id?c.id+"\n":"")+formatTime(c.start)+" --> "+formatTime(c.end)+"\n"+c.lines.join("\n")).join("\n\n")+"\n";
  }
  const sampleVtt="WEBVTT\n\nrise\n00:00:12.000 --> 00:00:15.500\n[The curtain rises.]\n\nlight\n00:00:29.000 --> 00:00:31.800\nBlue light spills across the floor.\n\ntrain\n00:00:47.800 --> 00:00:50.100\n[A distant train whistle.]\n\nbox\n00:01:06.000 --> 00:01:10.000\nMira: I never opened the box.\n\nfootsteps\n00:01:29.300 --> 00:01:32.000\n[Footsteps fade.]\n\nblackout\n00:01:51.500 --> 00:01:55.000\n[The stage goes dark.]";
  const sampleAnchors="00:00:10.000, 00:00:12.100\n00:00:40.000, 00:00:42.400\n00:01:10.000, 00:01:16.000\n00:01:40.000, 00:01:43.000\n00:02:00.000, 00:02:03.200";
  return {parseTime,formatTime,parseVtt,parseAnchors,recover,exportVtt,sampleVtt,sampleAnchors};
});