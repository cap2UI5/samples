const pref=matchMedia("(prefers-color-scheme: dark)");
const theme=document.querySelector("#theme"),menu=document.querySelector(".portal");
function apply(){
  let choice;
  try{choice=localStorage.getItem("cap-theme")}catch{}
  const dark=choice?choice==="dark":pref.matches;
  document.documentElement.classList.toggle("dark",dark);
  theme.textContent=dark?"☀":"☾";
  theme.title=theme.ariaLabel=dark?"Light mode":"Dark mode";
}
apply();pref.onchange=apply;
theme.onclick=()=>{
  const dark=document.documentElement.classList.toggle("dark");
  try{localStorage.setItem("cap-theme",dark?"dark":"light");localStorage.setItem("vitepress-theme-appearance",dark?"dark":"light")}catch{}
  apply();
};
const toggle=document.querySelector("#toggle");
toggle.onclick=()=>toggle.setAttribute("aria-expanded",menu.classList.toggle("open"));
function close(target){
  for(const d of menu.querySelectorAll("details[open]"))if(!d.contains(target))d.open=false;
  if(!menu.contains(target)){menu.classList.remove("open");toggle.setAttribute("aria-expanded","false")}
}
document.addEventListener("click",e=>close(e.target));
document.addEventListener("keydown",e=>{if(e.key==="Escape")close(null)});
