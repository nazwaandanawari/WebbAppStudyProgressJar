const KEY_USER = "spj_user";
const KEY_TASKS = "spj_tasks";
const KEY_TOTAL_SECONDS = "spj_total_seconds";
const KEY_TARGET_MIN = "spj_target_min";

const loginCard = document.getElementById("login-card");
const loginBtn = document.getElementById("login-btn");
const usernameInput = document.getElementById("username");

const dashboard = document.getElementById("dashboard");
const displayName = document.getElementById("displayName");

const subjectSelect = document.getElementById("subject");
const durationInput = document.getElementById("duration");
const addTaskBtn = document.getElementById("addTask");
const taskArea = document.getElementById("task-area");

const timerDisplay = document.getElementById("timer-display");
const startBtn = document.getElementById("startBtn");
const pauseBtn = document.getElementById("pauseBtn");
const stopBtn = document.getElementById("stopBtn");
const resetBtn = document.getElementById("resetBtn");

const dailyTargetInput = document.getElementById("dailyTarget");
const studiedMinutesEl = document.getElementById("studiedMinutes");
const targetMinutesEl = document.getElementById("targetMinutes");

const liquidRect = document.getElementById("liquid");
const waveG = document.getElementById("waves");
const jarPercentLabel = document.getElementById("jar-percent-label");

let tasks = [];
let totalSeconds = 0; 
let targetMinutes = parseInt(dailyTargetInput.value) || 120;

let timerInterval = null;
let sessionStart = null; 
let sessionAccumulated = 0; 
let isRunning = false;

function init(){
  
  const savedUser = localStorage.getItem(KEY_USER);
  if(savedUser) {
    showDashboard(savedUser);
  } else {
    loginCard.style.display = "block";
    dashboard.style.display = "none";
  }

  tasks = JSON.parse(localStorage.getItem(KEY_TASKS)) || [];
  populateSubjectsFromTasks();
  renderTasks();

  totalSeconds = parseInt(localStorage.getItem(KEY_TOTAL_SECONDS)) || 0;

  targetMinutes = parseInt(localStorage.getItem(KEY_TARGET_MIN)) || parseInt(dailyTargetInput.value);
  dailyTargetInput.value = targetMinutes;
  targetMinutesEl.textContent = targetMinutes;

  updateJar();
}

loginBtn.addEventListener("click", () => {
  const name = usernameInput.value.trim();
  if(!name) return alert("Please enter your name");
  localStorage.setItem(KEY_USER, name);
  showDashboard(name);
});

function showDashboard(name){
  loginCard.style.display = "none";
  dashboard.style.display = "block";
  displayName.textContent = name || localStorage.getItem(KEY_USER);
}

addTaskBtn.addEventListener("click", () => {
  const subject = subjectSelect.value || "";
  const duration = parseInt(durationInput.value);
  if(!subject.trim()) return alert("Choose subject");
  if(!duration || duration < 1) return alert("Enter a valid duration (minutes)");

  const id = Date.now().toString();
  const task = { id, subject, duration };
  tasks.push(task);
  saveTasks();
  populateSubjectsFromTasks();
  renderTasks();
  subjectSelect.value = "";
  durationInput.value = "";
});

function saveTasks(){
  localStorage.setItem(KEY_TASKS, JSON.stringify(tasks));
}

function populateSubjectsFromTasks(){
  
  const defaultSubjects = ["Matematika","Biologi","Fisika","Kimia","Sejarah","Bahasa Inggris"];
  const set = new Set(defaultSubjects);
  tasks.forEach(t => set.add(t.subject));
  // rebuild select options
  subjectSelect.innerHTML = `<option value="">Choose Subject</option>`;
  Array.from(set).forEach(s => {
    const opt = document.createElement("option");
    opt.value = s; opt.textContent = s;
    subjectSelect.appendChild(opt);
  });
}

function renderTasks(){
  taskArea.innerHTML = "";
  tasks.forEach(t => {
    const div = document.createElement("div");
    div.className = "task";
    div.draggable = true;
    div.dataset.id = t.id;
    div.innerHTML = `<div>
                        <div class="label">${escapeHtml(t.subject)}</div>
                        <div class="small">${t.duration} min (est.)</div>
                     </div>
                     <div>
                       <button class="start-task">Start</button>
                       <button class="remove-task">✕</button>
                     </div>`;
    taskArea.appendChild(div);

    addDragHandlers(div);

    
    div.querySelector(".start-task").addEventListener("click", () => {
      subjectSelect.value = t.subject;
      durationInput.value = t.duration;
      startSession();
    });

    div.querySelector(".remove-task").addEventListener("click", () => {
      const ok = confirm("Remove task?");
      if(!ok) return;
      tasks = tasks.filter(x => x.id !== t.id);
      saveTasks();
      populateSubjectsFromTasks();
      renderTasks();
    });
  });
}

function addDragHandlers(el){
  el.addEventListener("dragstart", e => {
    el.classList.add("dragging");
    e.dataTransfer.effectAllowed = "move";
  });
  el.addEventListener("dragend", () => {
    el.classList.remove("dragging");
    const order = [...taskArea.querySelectorAll(".task")].map(x => x.dataset.id);
    tasks = order.map(id => tasks.find(t => t.id === id)).filter(Boolean);
    saveTasks();
  });
}

taskArea.addEventListener("dragover", e => {
  e.preventDefault();
  const dragging = taskArea.querySelector(".dragging");
  const after = getDragAfterElement(taskArea, e.clientY);
  if(!dragging) return;
  if(after == null) taskArea.appendChild(dragging);
  else taskArea.insertBefore(dragging, after);
});

function getDragAfterElement(container, y){
  const els = [...container.querySelectorAll(".task:not(.dragging)")];
  return els.reduce((closest, child) => {
    const box = child.getBoundingClientRect();
    const offset = y - box.top - box.height/2;
    if(offset < 0 && offset > closest.offset) return { offset, element: child };
    else return closest;
  }, { offset: Number.NEGATIVE_INFINITY }).element;
}


function formatTime(s){
  const hrs = Math.floor(s/3600).toString().padStart(2,"0");
  const mins = Math.floor((s%3600)/60).toString().padStart(2,"0");
  const secs = Math.floor(s%60).toString().padStart(2,"0");
  return `${hrs}:${mins}:${secs}`;
}

startBtn.addEventListener("click", startSession);
pauseBtn.addEventListener("click", pauseSession);
stopBtn.addEventListener("click", stopSession);
resetBtn.addEventListener("click", resetJar);

function startSession(){
  if(isRunning) return;
  if(!subjectSelect.value) {
    if(!confirm("No subject selected. Start session anyway?")) return;
  }
  isRunning = true;
  startBtn.disabled = true;
  pauseBtn.disabled = false;
  stopBtn.disabled = false;

  sessionStart = Date.now();
  timerInterval = setInterval(() => {
    const now = Date.now();
    const elapsed = sessionAccumulated + Math.floor((now - sessionStart)/1000);
    timerDisplay.textContent = formatTime(elapsed);
    updateJarPreview(totalSeconds + elapsed);
  }, 1000);
}

function pauseSession(){
  if(!isRunning) return;
  clearInterval(timerInterval);
  const elapsedThis = Math.floor((Date.now() - sessionStart)/1000);
  sessionAccumulated += elapsedThis;
  isRunning = false;
  startBtn.disabled = false;
  pauseBtn.disabled = true;
  timerDisplay.textContent = formatTime(sessionAccumulated);
  updateJarPreview(totalSeconds + sessionAccumulated);
}

function stopSession(){
 
  if(isRunning){
    clearInterval(timerInterval);
    const elapsedThis = Math.floor((Date.now() - sessionStart)/1000);
    sessionAccumulated += elapsedThis;
    isRunning = false;
  }
 
  totalSeconds += sessionAccumulated;
  sessionAccumulated = 0;
  timerDisplay.textContent = "00:00:00";
  startBtn.disabled = false;
  pauseBtn.disabled = true;
  stopBtn.disabled = true;
  saveTotalSeconds();
  updateJar();
}

function resetJar(){
  const ok = confirm("Reset total studied time to zero?");
  if(!ok) return;
  totalSeconds = 0;
  sessionAccumulated = 0;
  clearInterval(timerInterval);
  isRunning = false;
  timerDisplay.textContent = "00:00:00";
  startBtn.disabled = false;
  pauseBtn.disabled = true;
  stopBtn.disabled = true;
  saveTotalSeconds();
  updateJar();
}


function saveTotalSeconds(){
  localStorage.setItem(KEY_TOTAL_SECONDS, totalSeconds.toString());
}

function updateJar(){
  updateJarPreview(totalSeconds);
}

function updateJarPreview(secondsValue){
  const minutes = Math.floor(secondsValue/60);
  const percent = Math.min(100, Math.round((minutes / targetMinutes) * 100));
  
  const topY = 70;
  const bottomY = 230;
  const totalHeight = bottomY - topY; 

  const fillHeight = Math.max(0, Math.min(totalHeight, Math.round((percent/100) * totalHeight)));
  const liquidY = bottomY - fillHeight;

  liquidRect.setAttribute("y", liquidY);
  liquidRect.setAttribute("height", fillHeight + 8); 
  waveG.setAttribute("transform", `translate(0, ${liquidY - 200})`);
  jarPercentLabel.textContent = `${percent}%`;
  studiedMinutesEl.textContent = Math.floor(secondsValue/60);
  targetMinutesEl.textContent = targetMinutes;
}

dailyTargetInput.addEventListener("change", () => {
  const v = parseInt(dailyTargetInput.value) || 1;
  targetMinutes = v;
  localStorage.setItem(KEY_TARGET_MIN, targetMinutes.toString());
  targetMinutesEl.textContent = targetMinutes;
  updateJar();
});

function escapeHtml(s){
  return s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":"&#39;"}[c]));
}

init();