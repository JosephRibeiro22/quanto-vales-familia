import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {getAuth,signInAnonymously,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {getFirestore,doc,setDoc,onSnapshot,runTransaction} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import {firebaseConfig} from './firebase-config.js';
const fb=initializeApp(firebaseConfig),auth=getAuth(fb),db=getFirestore(fb);
const $=id=>document.getElementById(id);let uid='',roomId='',room=null,questions=[],unsubscribe=null;
const show=t=>{if($('status'))$('status').textContent=t};
fetch('./perguntas.json').then(r=>{if(!r.ok)throw Error('Biblioteca indisponível');return r.json()}).then(a=>{questions=a;show('Biblioteca pronta: '+a.length+' perguntas')}).catch(e=>show('Erro na biblioteca: '+e.message));
onAuthStateChanged(auth,u=>{if(u)uid=u.uid;else signInAnonymously(auth).catch(e=>show('Autenticação: '+e.message))});
const code=()=>Math.random().toString(36).slice(2,8).toUpperCase();
function profile(){let name=$('name').value.trim().slice(0,25),age=Number($('age').value);if(!uid||!name||![8,12,16].includes(age))throw Error('Indica nome e faixa etária.');return {name,age,score:0,reads:0}}
function band(age){return age<10?'6-9':age<14?'10-13':'14+'}
function shuffle(a){let b=[...a];for(let i=b.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]]}return b}
function chooseReader(d,player){return Object.keys(d.members).filter(id=>id!==player).sort((a,b)=>(d.members[a].reads-d.members[b].reads)||(a<b?-1:1))[0]}
function next(d){let order=d.order,turn=d.turn+1,round=d.round;if(turn>=order.length){turn=0;round++;order=shuffle(order)}let player=order[turn];return {order,turn,round,player,reader:chooseReader(d,player),phase:'hint',level:null,question:null}}
async function patch(fn){await runTransaction(db,async t=>{let ref=doc(db,'rooms',roomId),s=await t.get(ref);if(!s.exists())throw Error('Sala inexistente');let d=s.data();t.update(ref,fn(d))})}
function listen(){if(unsubscribe)unsubscribe();$('login').hidden=true;$('game').hidden=false;$('room').textContent='Sala '+roomId;unsubscribe=onSnapshot(doc(db,'rooms',roomId),s=>{if(!s.exists())return;room=s.data();render()},e=>show('Erro de sincronização: '+e.message))}
function button(text,fn){let b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){alert(e.message)}finally{b.disabled=false}};$('actions').append(b)}
$('create').onclick=async()=>{try{let me=profile();roomId=code();await setDoc(doc(db,'rooms',roomId),{host:uid,phase:'lobby',mode:$('mode').value,round:0,turn:0,order:[],reader:null,player:null,level:null,question:null,used:[],members:{[uid]:me}});listen()}catch(e){alert(e.message)}};
$('join').onclick=async()=>{try{let me=profile();roomId=$('code').value.trim().toUpperCase();if(!/^[A-Z0-9]{6}$/.test(roomId))throw Error('Código de seis caracteres.');await runTransaction(db,async t=>{let ref=doc(db,'rooms',roomId),s=await t.get(ref);if(!s.exists()||s.data().phase!=='lobby')throw Error('Sala inexistente ou iniciada');if(s.data().members[uid])throw Error('Já estás nesta sala');t.update(ref,{['members.'+uid]:me})});listen()}catch(e){alert(e.message)}};
function render(){if(!room)return;let d=room,m=d.members,ids=Object.keys(m),a=$('actions');a.replaceChildren();$('players').textContent=ids.map(id=>m[id].name+': '+m[id].score+' pontos').join(' | ');let host=uid===d.host,reader=uid===d.reader;
if(d.phase==='lobby'){show('À espera de jogadores.');if(host&&ids.length>=2)button('Iniciar partida',()=>patch(x=>{if(x.phase!=='lobby')throw Error('Partida já iniciada');let order=shuffle(Object.keys(x.members)),player=order[0];return {order,turn:0,round:0,player,reader:chooseReader(x,player),phase:'hint'}}));return}
if(d.phase==='end'){show('🏆 Fim da partida!');return}
if(!m[d.player]||!m[d.reader]){show('A sincronizar jogadores...');return}
show('Ronda '+(d.round+1)+' · Responde: '+m[d.player].name+' · Lê: '+m[d.reader].name);
if(d.phase==='hint'){
let age=m[d.player].age,faixa=band(age),available=questions.filter(q=>q.faixa===faixa&&!d.used.includes(q.id));if(!available.length){show('Não há mais perguntas disponíveis para esta faixa.');return}
let h=document.createElement('h2');h.textContent='Pista: Curiosidades, lógica e surpresas';a.append(h);
let info=document.createElement('p');info.textContent='O jogador escolhe verbalmente um nível de 1 a 10.';a.append(info);
if(reader)for(let level=1;level<=10;level++){let eligible=available.filter(q=>Number(q.nivel)===level);if(!eligible.length)continue;button(String(level),()=>patch(x=>{if(x.phase!=='hint'||x.reader!==uid)throw Error('Jogada alterada');let pool=questions.filter(q=>q.faixa===band(x.members[x.player].age)&&Number(q.nivel)===level&&!x.used.includes(q.id));if(!pool.length)throw Error('Sem perguntas deste nível');let q=pool[Math.floor(Math.random()*pool.length)];return {phase:'ask',level,question:q.id,used:[...x.used,q.id]}}))}return}
if(d.phase==='ask'){let title=document.createElement('h3');title.textContent='Vale '+d.level+' pontos';a.append(title);if(reader){let q=questions.find(q=>q.id===d.question);if(!q){show('A carregar pergunta...');return}let text=document.createElement('p');text.textContent='Pergunta: '+q.pergunta;a.append(text);let ans=document.createElement('p');ans.textContent='Resposta: '+q.resposta;a.append(ans);button('✅ Correto',()=>finish(true));button('❌ Errado',()=>finish(false))}else{let p=document.createElement('p');p.textContent='O leitor apresenta a pergunta e valida a resposta.';a.append(p)}}}
async function finish(ok){await patch(x=>{if(x.phase!=='ask'||x.reader!==uid)throw Error('Não és o leitor desta jogada');let members=structuredClone(x.members),p=x.player;members[p].score+=ok?x.level:0;members[x.reader].reads++;let last=x.turn===x.order.length-1;let done=last&&((x.mode==='50'&&Math.max(...Object.values(members).map(y=>y.score))>=50)||(x.mode!=='50'&&x.mode!=='free'&&x.round+1>=Number(x.mode)));return {...(done?{phase:'end'}:next({...x,members})),members}})}
