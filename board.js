const ownerHash='2e37085a0f5033a710632d3fff9f5dc24ecc022a24351d12ebdbfe81f1d2945d'
import {createHash, createDecipheriv, generateKeyPairSync, sign} from 'node:crypto'
import {Buffer} from 'node:buffer'

function identify(token,sealed){
  if(typeof token!=='string'||!/^[\w-]{43}$/.test(token))return
  const key=Buffer.from(token,'base64url')
  const box=sealed[createHash('sha256').update(key).digest('hex')]
  if(!box)return
  const b=Buffer.from(box,'base64')
  const d=createDecipheriv('aes-256-gcm',key,b.subarray(0,12))
  d.setAuthTag(b.subarray(-16))
  return JSON.parse(Buffer.concat([d.update(b.subarray(12,-16)),d.final()]).toString())
}
function pushOrigin(endpoint){
  try{
    const u=new URL(endpoint)
    if(u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&
      /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/.test(u.hostname))return u.origin
  }catch{}
}
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url')
async function notify(endpoint,keys){
  const aud=pushOrigin(endpoint)
  if(!aud)return 410
  const body=b64({typ:'JWT',alg:'ES256'})+'.'+b64({aud,sub:'mailto:caleb@erthdot.com',exp:Math.floor(Date.now()/1000)+3600})
  const sig=sign('sha256',Buffer.from(body),{key:keys.privateKey,dsaEncoding:'ieee-p1363'}).toString('base64url')
  const res=await fetch(endpoint,{method:'POST',redirect:'error',headers:{
    Authorization:'vapid t='+body+'.'+sig+', k='+keys.publicKey,TTL:'86400',Urgency:'high'
  },body:new Uint8Array(0)})
  return res.status
}
export class ProjectBoard{
  constructor(ctx,env={}){
    this.env=env
    this.ctx=ctx
    this.sql=ctx.storage.sql
    this.sql.exec('CREATE TABLE IF NOT EXISTS board (id INTEGER PRIMARY KEY, json TEXT)')
  }
  read(){
    const row=this.sql.exec('SELECT json FROM board WHERE id=1').toArray()[0]
    if(row)return JSON.parse(row.json)
    const pair=generateKeyPairSync('ec',{namedCurve:'prime256v1'})
    const pub=pair.publicKey.export({format:'jwk'})
    const keys={publicKey:Buffer.concat([Buffer.from([4]),Buffer.from(pub.x,'base64url'),Buffer.from(pub.y,'base64url')]).toString('base64url'),privateKey:pair.privateKey.export({type:'pkcs8',format:'pem'}).toString()}
    const initial={keys,subs:[],events:[],tasks:{}}
    this.save(initial)
    return initial
  }
  save(s){this.sql.exec('INSERT OR REPLACE INTO board VALUES(1,?)',JSON.stringify(s))}
  async send(sub,keys){
    let status
    try{status=await notify(sub.endpoint,keys)}catch{status=503}
    const s=this.read()
    const found=s.subs.find(x=>x.endpoint===sub.endpoint)
    if(!found)return
    if([404,410].includes(status))s.subs=s.subs.filter(x=>x!==found)
    else found.failed=status<200||status>=300
    this.save(s)
  }
  // Set CAREANNE_WA as a Worker secret only after both participants opt in.
  // Template: CareAnne · {{1}} completed “{{2}}”. {{3}} of {{4}} tasks done.
  // Great teamwork! Check the next step at https://erthdot.com/careanne
  whatsapp(){
    try{
      const c=JSON.parse(this.env.CAREANNE_WA)
      if(!c.token||!/^v\d+\.\d+$/.test(c.version)||!/^\d+$/.test(c.sender)||
         !c.template||!c.language||!Array.isArray(c.numbers)||c.numbers.length!==2||
         new Set(c.numbers).size!==2||!c.numbers.every(n=>typeof n==='string'&&/^[1-9]\d{7,14}$/.test(n)))return
      return c
    }catch{}
  }
  async sendWhatsApp(config,event,all,count){
    const parameters=[event.name,all[event.id],count,all.length].map(value=>({type:'text',text:String(value).replace(/\s+/g,' ').trim()}))
    const results=await Promise.allSettled(config.numbers.map(async to=>{
      const response=await fetch('https://graph.facebook.com/'+config.version+'/'+config.sender+'/messages',{
        method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
        headers:{Authorization:'Bearer '+config.token,'Content-Type':'application/json'},
        body:JSON.stringify({messaging_product:'whatsapp',to,type:'template',
          template:{name:config.template,language:{code:config.language},components:[{type:'body',parameters}]}})
      })
      return response.ok&&!!(await response.json()).messages?.[0]?.id
    }))
    const latest=this.read()
    if(latest.wa?.seq===event.seq){
      latest.wa.status=results.every(r=>r.value)?'Both messages accepted by WhatsApp.':'WhatsApp did not confirm both messages.'
      this.save(latest)
    }
  }
  async fetch(req){
    const reply=(body,status=200,cookie)=>Response.json(body,{status,headers:{'Cache-Control':'no-store',...(cookie?{'Set-Cookie':'__Host-careanne='+cookie+'; Secure; HttpOnly; Path=/; SameSite=Strict; Max-Age=31536000'}:{})}})
    let input
    try{input=await req.json()}catch{return reply({},400)}
    if(!input||typeof input!=='object')return reply({},400)
    const {op,id,done,version,endpoint,token}=input
    const saved=this.sql.exec('SELECT json FROM board WHERE id=2').toArray()[0]
    let sealed=saved?JSON.parse(saved.json):null
    if(!sealed){
      if(typeof token!=='string'||createHash('sha256').update(token).digest('hex')!==ownerHash||!input.boxes)return reply({},428)
      try{
        if(!identify(token,input.boxes)||Object.keys(input.boxes).length!==2)return reply({},400)
      }catch{return reply({},400)}
      sealed=input.boxes
      this.sql.exec('INSERT INTO board VALUES(2,?)',JSON.stringify(sealed))
    }
    const who=identify(token||req.headers.get('Cookie')?.match(/(?:^|; )__Host-careanne=([\w-]+)/)?.[1]||'',sealed)
    if(!who)return reply({},401)
    const {name,data}=who
    // No awaits between reading and writing a change. Compare the individual task version.
    const s=this.read()
    if(op==='tick'){
      if(!Number.isInteger(id)||id<0||id>=data.flatMap(g=>g[2]).length||typeof done!=='boolean')return reply({},400)
      const prev=s.tasks[id]
      if(version!==(prev?.seq||0))return reply({},409)
      if(done!==!!prev?.done){
        const event={id,done,name,at:Date.now(),seq:(s.events[0]?.seq||0)+1}
        s.tasks[id]=event
        s.events=[event,...s.events].slice(0,200)
        const config=done&&this.whatsapp()
        if(config)s.wa={seq:event.seq,status:"Sending completion messages…"}
        this.save(s)
        if(config)this.ctx.waitUntil(this.sendWhatsApp(config,event,data.flatMap(g=>g[2]),Object.values(s.tasks).filter(t=>t.done).length))
        for(const sub of s.subs)this.ctx.waitUntil(this.send(sub,s.keys))
      }
    }else if(op==='subscribe'){
      if(typeof endpoint!=='string'||endpoint.length>2048||!pushOrigin(endpoint))return reply({},400)
      s.subs=s.subs.filter(x=>x.endpoint!==endpoint)
      if(s.subs.filter(x=>x.name===name).length>=6)return reply({},429)
      s.subs.push({name,endpoint})
      this.save(s)
    }else if(op!=='state')return reply({},400)
    return reply({wa:this.whatsapp()?(s.wa?.status||"Completion messages enabled for both members."):"WhatsApp is not connected yet.",name,data,events:s.events,tasks:s.tasks,key:s.keys.publicKey,
      active:[...new Set(s.subs.filter(x=>!x.failed).map(x=>x.name))],
      subscribed:s.subs.some(x=>x.name===name&&x.endpoint===endpoint&&!x.failed)},200,token)
  }
}
