import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,createUserWithEmailAndPassword,signOut} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {getFirestore,collection,doc,setDoc,getDoc,getDocs,addDoc,updateDoc,query,where} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {firebaseConfig} from "./firebase-config.js";

const auth=getAuth(initializeApp(firebaseConfig)), db=getFirestore();
const GRADES=["Pre-KG","LKG","UKG",...Array.from({length:10},(_,i)=>"Class "+(i+1)),"K-TET"];
const BOARDS=["Kerala State","CBSE","K-TET"], MODES=["1:1","Weekend batch"];
const V=document.getElementById("view"), NAV=document.getElementById("nav");
let me=null;

const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const opts=a=>a.map(x=>`<option>${esc(x)}</option>`).join("");
const fmt=s=>new Date(s).toLocaleString([],{dateStyle:"medium",timeStyle:"short"});
const q=(c,...w)=>getDocs(query(collection(db,c),...w)).then(s=>s.docs.map(d=>({id:d.id,...d.data()})));
const safe=u=>/^https:\/\//.test(u)?u:"#";
const canJoin=c=>{const t=Date.now(),s=new Date(c.start).getTime();return t>=s-10*6e4&&t<=s+120*6e4};
const field=(l,n,t="text",x="")=>`<label>${l}<input name="${n}" type="${t}" ${x}></label>`;
const sel=(l,n,a)=>`<label>${l}<select name="${n}">${opts(a)}</select></label>`;

const classCard=c=>`<div class="card"><b>${esc(c.title)}</b><span>${esc(c.board)} · ${esc(c.grade)} · ${esc(c.mode)}</span>
<span>${fmt(c.start)}</span><a class="btn" href="${safe(c.meetLink)}" target="_blank" rel="noopener" aria-disabled="${!canJoin(c)}">${canJoin(c)?"Join class":"Opens 10 min before start"}</a></div>`;

/* ---------- auth ---------- */
function authScreen(signup=false){
  NAV.innerHTML="";
  V.innerHTML=`<form class="card" data-f="auth" data-signup="${signup}"><b>${signup?"Create student account":"Sign in"}</b>
  ${signup?field("Name","name","text","required"):""}${field("Email","email","email","required")}${field("Password","password","password","required minlength=6")}
  <button class="go">${signup?"Sign up":"Sign in"}</button><a href="#" id="sw">${signup?"Have an account? Sign in":"New student? Sign up"}</a><span class="err" id="err"></span></form>`;
  document.getElementById("sw").onclick=e=>{e.preventDefault();authScreen(!signup)};
}
onAuthStateChanged(auth,async u=>{
  if(!u){me=null;return authScreen()}
  let s=await getDoc(doc(db,"users",u.uid));
  if(!s.exists()){await new Promise(r=>setTimeout(r,800));s=await getDoc(doc(db,"users",u.uid))}
  me={uid:u.uid,...s.data()};show(TABS[me.role][0]);
});

/* ---------- navigation ---------- */
const TABS={student:["Classes","Homework"],teacher:["Classes","Homework","Submissions"],admin:["Users","Classes"]};
async function show(t){
  NAV.innerHTML=TABS[me.role].map(x=>`<button class="${x==t?"on":""}" data-t="${x}">${x}</button>`).join("")+`<button data-out>Sign out</button>`;
  V.innerHTML="<p class='muted'>Loading…</p>";
  try{V.innerHTML=await SCREENS[me.role+t]()}catch(e){V.innerHTML=`<p class="err">${esc(e.message)}</p>`}
}
NAV.onclick=e=>{const b=e.target.closest("button");if(!b)return;b.dataset.out!==undefined?signOut(auth):show(b.dataset.t)};

/* ---------- screens ---------- */
const myClasses=()=>q("classes",where("studentIds","array-contains",me.uid));
const SCREENS={
 async studentClasses(){
  const cs=(await myClasses()).filter(c=>new Date(c.start)>Date.now()-2*36e5).sort((a,b)=>a.start.localeCompare(b.start));
  return `<h2>Hello, ${esc(me.name)}</h2>`+(cs.map(classCard).join("")||"<p class='muted'>No upcoming classes yet.</p>");
 },
 async studentHomework(){
  const cs=await myClasses(); if(!cs.length) return "<p class='muted'>No homework yet.</p>";
  const as=await q("assignments",where("classId","in",cs.map(c=>c.id).slice(0,30)));
  const subs=Object.fromEntries((await q("submissions",where("studentId","==",me.uid))).map(s=>[s.assignmentId,s]));
  return as.map(a=>{const s=subs[a.id];return `<div class="card"><b>${esc(a.title)}</b><span>${esc(a.instructions)}</span><span>Due: ${esc(a.due)}</span>
  ${s?.grade!=null?`<span><b>Grade: ${esc(s.grade)}</b> — ${esc(s.feedback)}</span>`:s?`<span>Submitted – waiting for grade</span>`:""}
  ${s?.grade!=null?"":`<form data-f="submit" data-a="${a.id}">${field("Link to your work (Google Drive / Photos, set to 'anyone with link')","answerLink","url","required placeholder=https://")}${field("Note (optional)","note")}<button class="go">${s?"Resubmit":"Submit"}</button></form>`}</div>`}).join("")||"<p class='muted'>No homework yet.</p>";
 },
 async teacherClasses(){
  const st=await q("users",where("role","==","student")), cs=await q("classes",where("teacherId","==",me.uid));
  return `<form class="card" data-f="class"><b>Schedule a class</b>${field("Title","title","text","required")}${sel("Syllabus","board",BOARDS)}${sel("Class","grade",GRADES)}${sel("Mode","mode",MODES)}
  ${field("Date & time","start","datetime-local","required")}${field("Google Meet / Jitsi link","meetLink","url","required placeholder=https://")}
  <label>Students (hold Ctrl / tap to select several)<select name="students" multiple size="5">${st.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join("")}</select></label>
  <button class="go">Save class</button></form>`+cs.sort((a,b)=>b.start.localeCompare(a.start)).map(classCard).join("");
 },
 async teacherHomework(){
  const cs=await q("classes",where("teacherId","==",me.uid)); if(!cs.length) return "<p class='muted'>Create a class first.</p>";
  const as=await q("assignments",where("classId","in",cs.map(c=>c.id).slice(0,30)));
  return `<form class="card" data-f="assign"><b>Post homework</b><label>Class<select name="classId">${cs.map(c=>`<option value="${c.id}">${esc(c.title)} – ${fmt(c.start)}</option>`).join("")}</select></label>
  ${field("Title","title","text","required")}${field("Instructions","instructions")}${field("Due date","due","date","required")}<button class="go">Post</button></form>`
  +as.map(a=>`<div class="card"><b>${esc(a.title)}</b><span>Due ${esc(a.due)}</span></div>`).join("");
 },
 async teacherSubmissions(){
  const as=Object.fromEntries((await q("assignments")).map(a=>[a.id,a])), subs=await q("submissions");
  return subs.map(s=>`<div class="card"><b>${esc(s.studentName)}</b><span>${esc(as[s.assignmentId]?.title)}</span>
  <a href="${safe(s.answerLink)}" target="_blank" rel="noopener">Open work</a><span>${esc(s.note)}</span>
  <form data-f="grade" data-s="${s.id}">${field("Grade / marks","grade","text",`required value="${esc(s.grade??"")}"`)}${field("Feedback","feedback","text",`value="${esc(s.feedback??"")}"`)}<button class="go">Save grade</button></form></div>`).join("")||"<p class='muted'>No submissions yet.</p>";
 },
 async adminUsers(){
  return (await q("users")).map(u=>`<form class="card" data-f="user" data-u="${u.id}"><b>${esc(u.name)}</b><span>${esc(u.email)}</span>
  <label>Role<select name="role">${["student","teacher","admin"].map(r=>`<option ${r==u.role?"selected":""}>${r}</option>`).join("")}</select></label>
  <label><span><input type="checkbox" name="fees" ${u.fees?"checked":""}> Fees paid</span></label><button class="go">Save</button></form>`).join("");
 },
 async adminClasses(){return (await q("classes")).sort((a,b)=>b.start.localeCompare(a.start)).map(classCard).join("")||"<p class='muted'>No classes.</p>"}
};

/* ---------- form actions ---------- */
const ACT={
 async auth(f){
  const d=Object.fromEntries(new FormData(f));
  if(f.dataset.signup=="true"){
   const c=await createUserWithEmailAndPassword(auth,d.email,d.password);
   await setDoc(doc(db,"users",c.user.uid),{name:d.name,email:d.email,role:"student",fees:false});
  } else await signInWithEmailAndPassword(auth,d.email,d.password);
 },
 async class(f){
  const d=Object.fromEntries(new FormData(f)); delete d.students;
  await addDoc(collection(db,"classes"),{...d,teacherId:me.uid,teacherName:me.name,studentIds:[...f.students.selectedOptions].map(o=>o.value)});
  show("Classes");
 },
 async assign(f){await addDoc(collection(db,"assignments"),Object.fromEntries(new FormData(f)));show("Homework")},
 async submit(f){
  const d=Object.fromEntries(new FormData(f)),a=f.dataset.a;
  await setDoc(doc(db,"submissions",a+"_"+me.uid),{assignmentId:a,studentId:me.uid,studentName:me.name,...d,grade:null,feedback:""});
  show("Homework");
 },
 async grade(f){const d=Object.fromEntries(new FormData(f));await updateDoc(doc(db,"submissions",f.dataset.s),d);alert("Saved")},
 async user(f){const d=Object.fromEntries(new FormData(f));await updateDoc(doc(db,"users",f.dataset.u),{role:d.role,fees:!!d.fees});alert("Saved")}
};
document.addEventListener("submit",async e=>{
  const f=e.target; if(!f.dataset.f) return; e.preventDefault();
  try{await ACT[f.dataset.f](f)}catch(err){const el=document.getElementById("err");(el&&f.dataset.f=="auth")?el.textContent=err.message:alert(err.message)}
});
