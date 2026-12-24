import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {getAuth,signInAnonymously,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {getFirestore,doc,setDoc,onSnapshot,runTransaction} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import {firebaseConfig} from './firebase-config.js';
const app=initializeApp(firebaseConfig),auth=getAuth(app),db=getFirestore(app),$=id=>document.getElementById(id);
let uid='',roomId='',room=null,questions=[],off=null;
const show=s=>{$('status').textContent=s};
fetch('./perguntas.json').then(r=>{if(!r.ok)throw Error('Biblioteca indisponivel');return r.json()}).then(q=>{questions=q;show('Biblioteca pronta: '+q.length+' perguntas');if(room)render()}).catch(e=>show(e.message));
onAuthStateChanged(auth,u=>{if(u)uid=u.uid;else signInAnonymously(auth).catch(e=>show(e.message))});
const code=()=>Math.random().toString(36).slice(2,8).toUpperCase(),band=a=>a<10?'6-9':a<14?'10-13':'14+';
function profile(){const name=$('name').value.trim().slice(0,25),age=Number($('age').value);if(!uid||!name||![8,12,16].includes(age))throw Error('Indica nome e faixa etaria');return {name,age,score:0,reads:0}}
function shuffle(a){let b=[...a];for(let i=b.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]]}return b}
function chooseReader(d,p){return Object.keys(d.members).filter(id=>id!==p).sort((a,b)=>(d.members[a].reads-d.members[b].reads)||(a<b?-1:1))[0]}
function next(d){let order=d.order,turn=d.turn+1,round=d.round;if(turn>=order.length){turn=0;round++;order=shuffle(order)}let player=order[turn];return {order,turn,round,player,reader:chooseReader(d,player),phase:'hint',level:null,question:null}}
async function patch(fn){await runTransaction(db,async tx=>{let ref=doc(db,'rooms',roomId),s=await tx.get(ref);if(!s.exists())throw Error('Sala inexistente');tx.update(ref,fn(s.data()))})}
function listen(){if(off)off();$('login').hidden=true;$('game').hidden=false;$('room').textContent='Sala '+roomId;off=onSnapshot(doc(db,'rooms',roomId),s=>{if(s.exists()){room=s.data();render()}},e=>show('Sincronizacao: '+e.message))}
function button(label,fn){let b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){alert(e.message)}finally{b.disabled=false}};$('actions').append(b)}
function text(tag,s){let e=document.createElement(tag);e.textContent=s;$('actions').append(e)}
$('create').onclick=async()=>{try{let me=profile();roomId=code();await setDoc(doc(db,'rooms',roomId),{host:uid,phase:'lobby',mode:$('mode').value,round:0,turn:0,order:[],reader:null,player:null,level:null,question:null,used:[],members:{[uid]:me}});listen()}catch(e){alert(e.message)}};
$('join').onclick=async()=>{try{let me=profile();roomId=$('code').value.trim().toUpperCase();if(!/^[A-Z0-9]{6}$/.test(roomId))throw Error('Codigo de seis caracteres');await runTransaction(db,async tx=>{let ref=doc(db,'rooms',roomId),s=await tx.get(ref);if(!s.exists()||s.data().phase!=='lobby')throw Error('Sala inexistente ou iniciada');if(s.data().members[uid])throw Error('Ja estas na sala');tx.update(ref,{['members.'+uid]:me})});listen()}catch(e){alert(e.message)}};
// The clue is a pure function of synchronized Firestore state. No independent device lottery.
function available(d){return questions.filter(q=>q.faixa===band(d.members[d.player].age)&&!(d.used||[]).includes(q.id))}
const invitations=['O mundo está cheio de surpresas','Um desafio para a família','Será que sabes esta?','Pensa duas vezes!','Uma pergunta inesperada','Conhecimento ou rasteira?','A próxima surpresa está à espera','Vamos pôr a cabeça a trabalhar'];
function clue(d){let seed=`${d.order.join('|')}|${d.round}|${d.turn}|${d.player}|${(d.used||[]).join('|')}`;let h=2166136261;for(let i=0;i<seed.length;i++)h=Math.imul(h^seed.charCodeAt(i),16777619);return invitations[(h>>>0)%invitations.length]}

function render(){if(!room)return;let d=room,m=d.members,ids=Object.keys(m);$('actions').replaceChildren();$('players').textContent=ids.map(id=>m[id].name+': '+m[id].score+' pontos').join(' | ');let host=uid===d.host,reader=uid===d.reader;
if(d.phase==='lobby'){show('A espera de jogadores.');if(host&&ids.length>=2)button('Iniciar partida',()=>patch(x=>{if(x.phase!=='lobby')throw Error('Partida iniciada');let order=shuffle(Object.keys(x.members)),player=order[0];return {order,turn:0,round:0,player,reader:chooseReader(x,player),phase:'hint'}}));return}
if(d.phase==='end'){show('🏆 Fim da partida!');return}if(!m[d.player]||!m[d.reader]){show('A sincronizar jogadores...');return}
show('Ronda '+(d.round+1)+' · Responde: '+m[d.player].name+' · Le: '+m[d.reader].name);
let hint=clue(d);if(d.phase==='hint'){let candidates=available(d);if(!candidates.length){text('p','Nao ha mais perguntas para esta faixa etaria.');return}text('h2','Pista: '+hint);text('p','O jogador escolhe verbalmente um nivel de 1 a 10. A pista tematica aparece depois da escolha.');if(reader){for(let level=1;level<=10;level++){if(!candidates.some(q=>Number(q.nivel)===level))continue;button(String(level),()=>patch(x=>{if(x.phase!=='hint'||x.reader!==uid)throw Error('Jogada alterada');let pool=available(x).filter(q=>Number(q.nivel)===level);if(!pool.length)throw Error('Sem perguntas neste nivel');let q=pool[Math.floor(Math.random()*pool.length)];return {phase:'ask',level,question:q.id,used:[...x.used,q.id]}}))}}return}

if(d.phase==='ask'){let q=questions.find(q=>q.id===d.question);text('h2','Pista: '+(q?.pista||hint||'Desafio'));text('h3','Vale '+d.level+' pontos');if(reader){if(!q){text('p','A carregar pergunta...');return}text('p','Pergunta: '+q.pergunta);text('p','Resposta: '+q.resposta);button('✅ Correto',()=>finish(true));button('❌ Errado',()=>finish(false))}else text('p','O leitor apresenta a pergunta e valida a resposta.')}}
async function finish(ok){await patch(x=>{if(x.phase!=='ask'||x.reader!==uid)throw Error('Nao es o leitor');let members=structuredClone(x.members);members[x.player].score+=ok?x.level:0;members[x.reader].reads++;let last=x.turn===x.order.length-1,done=last&&((x.mode==='50'&&Math.max(...Object.values(members).map(p=>p.score))>=50)||(x.mode!=='50'&&x.mode!=='free'&&x.round+1>=Number(x.mode)));return {...(done?{phase:'end'}:next({...x,members})),members}})}
