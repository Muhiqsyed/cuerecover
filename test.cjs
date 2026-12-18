const test=require("node:test"), a=require("node:assert/strict"), c=require("./core.js");
const cues=()=>c.parseVtt(c.sampleVtt), marks=()=>c.parseAnchors(c.sampleAnchors);
test("one bad clock mark is identified and all six cues align",()=>{
  const r=c.recover(cues(),marks());a.equal(r.ignored,3);a.equal(r.rate,1.01);a.equal(r.cues[0].start,14120);a.equal(r.cues.length,6);a.equal(r.rows[2].error,3300);
});
test("all good anchors fit without excluding any",()=>{
  const m=marks().map(p=>({...p,y:Math.round(1.01*p.x+2000)}));a.equal(c.recover(cues(),m).ignored,null);
});
test("two contradictory, distant clock marks are rejected",()=>{
  const m=marks();m[1].y+=5000;a.throws(()=>c.recover(cues(),m),/No reliable alignment/);
});
test("more than one plausible exclusion fails closed",()=>{
  const m=[10000,30000,50000,70000].map((x,j)=>({x,y:x+[0,0,-240,0][j],i:j+1}));
  a.throws(()=>c.recover(cues(),m),/More than one anchor could be wrong/);
});
test("anchors without full cue coverage prevent uncontrolled extrapolation",()=>{
  const m=marks().filter(p=>p.i!==5);a.throws(()=>c.recover(cues(),m),/bracket/);
});
test("duplicate and malformed anchors are rejected",()=>{
  a.throws(()=>c.parseAnchors(c.sampleAnchors+"\n00:00:10.000, 00:00:12.100"),/unique/);
  a.throws(()=>c.parseAnchors("00:61.000, 00:00.100\n"+c.sampleAnchors),/Use WebVTT time/);
});
test("unsupported metadata is not dropped silently",()=>{
  a.throws(()=>c.parseVtt("WEBVTT\n\nNOTE preserve me\n"),/not supported/);
  a.throws(()=>c.parseVtt("WEBVTT\n\n00:00.000 --> 00:01.000 line:60%\nHello"),/settings/);
  a.throws(()=>c.parseVtt("WEBVTT\n\n00:00.000 --> 00:01.000\n<00:00.500>Hello"),/plain-text/);
});
test("round-trip VTT retains cue IDs and original caption text",()=>{
  const r=c.recover(cues(),marks()), out=c.parseVtt(c.exportVtt(r.cues));
  a.deepEqual(out,r.cues);a.deepEqual(out.map(x=>x.lines),cues().map(x=>x.lines));
});
test("a sub-frame collapse must not become a zero-length cue",()=>{
  const m=[0,10000,20000,30000].map((x,j)=>({x,y:x*.97,i:j+1}));
  let collapsed=false;
  for(let i=0;i<40;i++){try{c.recover([{start:i,end:i+1,lines:["word"],id:""}],m);}catch(e){a.match(e.message,/collapse/);collapsed=true;}}
  a.equal(collapsed,true);
});