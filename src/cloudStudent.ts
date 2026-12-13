import type { StudentViewState } from './shared/types';

type Reply = {ok:boolean; error?:string; state?:StudentViewState; studentId?:string; submittedTexts?:string[]};
type Callback = (result:Reply)=>void;
type JoinCallback = (error:Error|null,result?:Reply)=>void;
type Payload = Record<string,unknown>;
type EventMap = {
  connect:void; disconnect:string; connect_error:void; reconnect_failed:void;
  'session:state':StudentViewState; 'session:count':{participantCount?:number}; 'session:ended':void;
};

// The classroom page keeps the same events and acknowledgements as the local transport.
export class CloudStudent {
  connected = false;
  io = this;
  private listeners = new Map<string,(value:never)=>void>();
  private token:string;
  private publishable = '';
  private state?: StudentViewState;
  private generation = 0;
  private pending = false;
  private refreshing = false;
  private degraded = false;
  private wakeBound = false;
  private timer?: number;
  private failures = 0;
  private onWake = () => {
    if (!this.connected || !this.publishable || this.pending || this.refreshing) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    window.clearTimeout(this.timer);
    void this.refresh();
  };
  constructor(private api:string, private room:string){
    const key = 'soil-guest:'+api+':'+room;
    this.token = localStorage.getItem(key) || crypto.randomUUID();
    localStorage.setItem(key,this.token);
    this.connect();
  }
  on<K extends keyof EventMap>(event:K,fn:(value:EventMap[K])=>void){
    this.listeners.set(event,fn);
  }
  private fire<K extends keyof EventMap>(event:K,value:EventMap[K]){
    this.listeners.get(event)?.(value as never);
  }
  connect(){
    const current = ++this.generation;
    this.connected = true;
    this.degraded = false;
    if (!this.wakeBound) {
      this.wakeBound = true;
      document.addEventListener('visibilitychange', this.onWake);
      window.addEventListener('online', this.onWake);
    }
    queueMicrotask(()=>{ if(current===this.generation) this.fire('connect',undefined); });
    return this;
  }
  disconnect(){
    this.generation++;
    this.connected=false;
    this.refreshing=false;
    this.degraded=false;
    if (this.wakeBound) {
      this.wakeBound = false;
      document.removeEventListener('visibilitychange', this.onWake);
      window.removeEventListener('online', this.onWake);
    }
    window.clearTimeout(this.timer);
    return this;
  }
  private ended(){
    this.disconnect();
    this.fire('session:ended',undefined);
  }
  private schedule(delayMs?:number){
    window.clearTimeout(this.timer);
    if(this.connected && this.publishable){
      const waitMs = delayMs ?? (2800+Math.random()*1400);
      this.timer=window.setTimeout(()=>this.refresh(),waitMs);
    }
  }
  private async refresh(){
    if(this.pending || this.refreshing || !this.connected || !this.publishable) return;
    const current=this.generation;
    this.refreshing=true;
    let nextDelay:number|undefined;
    try{
      const res=await fetch(this.api+'/rest/v1/rpc/soil_view',{
        method:'POST',headers:{apikey:this.publishable,'Content-Type':'application/json'},
        body:JSON.stringify({r:this.room,token:this.token}),signal:AbortSignal.timeout(10000),redirect:'error'
      });
      if(res.status===401 || res.status===403){
        if(current===this.generation){
          this.publishable='';
          this.disconnect();
          this.fire('disconnect','network');
          const retry=this.generation;
          this.timer=window.setTimeout(()=>{if(retry===this.generation)this.connect();},2500);
        }
        return;
      }
      if(!res.ok) throw Error();
      const view=await res.json();
      if(current!==this.generation) return;
      if(view.ended) return this.ended();
      this.failures=0;
      this.degraded=false;
      this.state=view;
      this.fire('session:state',view);
    }catch{
      if(current===this.generation){
        this.failures++;
        if(this.failures>=2 && !this.degraded){
          this.degraded=true;
          this.fire('disconnect','network');
        }
        nextDelay=Math.min(7000,1500*this.failures)+Math.random()*1000;
      }
    }finally{
      if(current===this.generation){
        this.refreshing=false;
        this.schedule(nextDelay);
      }
    }
  }
  private async send(op:'join'|'submit',input:Payload):Promise<Reply>{
    if(this.pending || !this.connected) return {ok:false,error:'請稍候再送出。'};
    const active=this.state?.activeQuestion;
    const {ink,...fields}=input;
    const payload=JSON.stringify({
      room:this.room,request:crypto.randomUUID(),questionId:active?.question.id,roundNumber:active?.roundNumber,...fields
    });
    let body:string|FormData=payload;
    const headers=new Headers({'x-soil-student':this.token});
    if(ink instanceof ArrayBuffer){
      body=new FormData();
      body.set('payload',payload);
      body.set('image',new Blob([ink],{type:'image/png'}),'ink.png');
    }else headers.set('content-type','application/json');
    this.pending=true;
    const current=++this.generation;
    try{
      for(let attempt=0; ;attempt++){
        try{
          const res=await fetch(this.api+'/functions/v1/soil-class/'+op,{
            method:'POST',headers,body,signal:AbortSignal.timeout(12000),redirect:'error'
          });
          if(res.status===429 || res.status>=500) throw Error();
          const data=await res.json();
          if(current!==this.generation) return {ok:false};
          if(data.ended){ this.ended(); return {ok:false,error:'課堂已結束。'}; }
          if(!res.ok) return {ok:false,error:data.error || '無法送出，請重試。'};
          if(op==='join'){
            this.state=data.state;
            this.publishable=data.publishable;
            this.failures=0;
          }
          return {...data,ok:true};
        }catch(e){
          if(current!==this.generation || attempt>=2) throw e;
          await new Promise(resolve=>setTimeout(resolve,(400+Math.random()*600)*2**attempt));
        }
      }
    }finally{
      this.pending=false;
      if(this.publishable && current===this.generation) this.schedule();
    }
  }
  timeout(_ms:number){
    return {
      emit:(_event:string,p:Payload,cb:JoinCallback)=>{
        this.send('join',{roomCode:p.roomCode,name:p.name}).then(v=>cb(null,v),()=>cb(Error('timeout')));
      },
      emitWithAck:(_event:string,p:Payload)=>this.send('submit',p)
    };
  }
  emit(_event:string,p:Payload,cb:Callback){
    this.send('submit',p).then(cb,()=>cb({ok:false,error:'連線中斷，請確認收件狀態。'}));
  }
}
