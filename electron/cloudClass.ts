import { randomInt, randomUUID } from 'node:crypto';
import { ActiveQuestionState, Question, SessionSnapshot } from '../src/shared/types';

const studentPage = 'https://soil-class-drawing-pilot.chunyifish.chatgpt.site/';
const empty = (): SessionSnapshot => ({
  isRunning:false, courseName:'', roster:[], participants:[], activeQuestion:null, historyCount:0,
  connection:{port:0,roomCode:'',lanUrl:'',publicUrl:null,tunnelStatus:'idle',activeUrlMode:'public'}
});
type Remote = Pick<SessionSnapshot,'participants'|'activeQuestion'|'courseName'|'roster'|'historyCount'> & {
  revision:number; ended?:boolean; answers:unknown[];
};

export class CloudClass {
  private snapshot = empty();
  private room = '';
  private api = '';
  private teacher = '';
  private revision = 0;
  private timer?: NodeJS.Timeout;
  private generation = 0;
  private busy = false;
  constructor(private broadcast:(s: SessionSnapshot)=>void) {}
  getSnapshot(){ return this.snapshot; }
  hasActiveResources(){ return Boolean(this.room); }
  private reset(){
    clearTimeout(this.timer);
    this.generation++;
    this.room = this.teacher = this.api = '';
    this.snapshot = empty();
    this.broadcast(this.snapshot);
    return this.snapshot;
  }
  async startSession(title:string, roster:string[], profile:string){
    if(this.room) throw Error('請先結束上一堂課。');
    if(!/^https:\/\/[a-z0-9]{20}\.supabase\.co\n[a-f0-9]{64}$/.test(profile)) throw Error('請填寫正確的 Project URL 與教師授權碼。');
    [this.api,this.teacher] = profile.split('\n');
    this.room = randomUUID();
    this.revision = 0;
    const code = String(randomInt(1000,10000));
    const link = new URL(studentPage);
    link.search = new URLSearchParams({session:this.room,api:this.api,code}).toString();
    this.snapshot.connection = {...empty().connection,roomCode:code,publicUrl:link.href,tunnelStatus:'ready'};
    try { return await this.command('start',{title,roster,code}); }
    catch(e){ this.reset(); throw e; }
  }
  private async request(op:string, params:object, screenshot?:string):Promise<Remote>{
    const payload = JSON.stringify({room:this.room,revision:this.revision,...params});
    const headers = new Headers({'x-soil-teacher':this.teacher});
    let body:string|FormData = payload;
    if(screenshot){
      if(!/^data:image\/(jpeg|png);base64,/.test(screenshot)) throw Error('截圖格式不符。');
      body = new FormData();
      body.set('payload',payload);
      body.set('image',new Blob([Buffer.from(screenshot.split(',')[1],'base64')]),'slide.jpg');
    } else headers.set('content-type','application/json');
    const response = await fetch(this.api+'/functions/v1/soil-class/'+op,{
      method:'POST',body,headers,redirect:'error',signal:AbortSignal.timeout(op==='read'?8000:20000)
    });
    const data = await response.json() as Remote & {error?:string};
    if(!response.ok || (!data.ended && !Array.isArray(data.answers))) throw Error(data.error || '請確認已安裝新版 soil-class 雲端服務。');
    return data;
  }
  private async command(op:string,params:object={},screenshot?:string):Promise<SessionSnapshot>{
    if(!this.room) return this.snapshot;
    if(this.busy && op!=='stop') throw Error('上一個課堂操作仍在處理。');
    clearTimeout(this.timer);
    const current = ++this.generation;
    this.busy = op!=='read';
    try {
      const data = await this.request(op,params,screenshot);
      if(current!==this.generation) return this.snapshot;
      if(data.ended) return this.reset();
      const {activeQuestion,answers,revision,...details} = data;
      this.revision = revision;
      let active: ActiveQuestionState|null = null;
      if(activeQuestion){
        const type = activeQuestion.question.type;
        const field = type==='wordcloud'||type==='short_answer'?'textResponses':type+'Responses';
        active = {...activeQuestion,mcqResponses:[],pinResponses:[],drawingResponses:[],textResponses:[],[field]:answers};
      }
      this.snapshot = {...details,isRunning:true,activeQuestion:active,connection:{...this.snapshot.connection,tunnelStatus:'ready',tunnelError:undefined}};
      this.broadcast(this.snapshot);
      return this.snapshot;
    } catch(e){
      if(current===this.generation && this.snapshot.isRunning){
        this.snapshot.connection.tunnelError = op==='read'?'雲端同步中斷，正在重試。':'操作未確認，請核對最新課堂狀態。';
        this.broadcast(this.snapshot);
      }
      throw e;
    } finally {
      if(current===this.generation){
        this.busy=false;
        this.timer=setTimeout(()=>this.command('read').catch(()=>{}),1750);
      } else if(!this.room) this.busy=false;
    }
  }
  stopSession(){ return this.command('stop'); }
  launchQuestion(question:Question,screenshot?:string){ return this.command('launch',{question},screenshot); }
  rerunActiveQuestion(){ return this.command('rerun'); }
  closeQuestion(){ return this.command('close'); }
  reopenQuestion(){ return this.command('reopen'); }
  clearActiveQuestion(){ return this.command('clear'); }
  toggleShowCorrectAnswer(){ return this.command('reveal'); }
}
