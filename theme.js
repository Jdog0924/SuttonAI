(() => {
 const themes = new Set(["normal","dark","old-money","fun"]);
 const read = () => { try { const stored=localStorage.getItem("sutton_theme"); if(stored==="light")return "normal"; return themes.has(stored)?stored:"normal"; } catch { return "normal"; } };
 const apply = (theme,persist=false) => {
  const selected=themes.has(theme)?theme:"normal";
  document.documentElement.dataset.theme=selected;
  document.documentElement.style.colorScheme=selected==="dark"?"dark":"light";
  if(document.body){document.body.classList.toggle("dark",selected==="dark");document.body.classList.toggle("light",selected==="normal");}
  const meta=document.querySelector('meta[name="theme-color"]');
  if(meta)meta.setAttribute("content",selected==="dark"?"#151815":selected==="old-money"?"#f3efe4":selected==="fun"?"#fff7fb":"#ffffff");
  let persisted=true;
  if(persist){try{localStorage.setItem("sutton_theme",selected)}catch{persisted=false}}
  return {theme:selected,persisted};
 };
 let current=apply(read()).theme;
 window.SuttonTheme={
  get:()=>current,
  set:theme=>{const result=apply(theme,true);current=result.theme;window.dispatchEvent(new CustomEvent("sutton-theme-change",{detail:{theme:current}}));return result.persisted},
  toggle:()=>window.SuttonTheme.set(current==="dark"?"normal":"dark")
 };
 document.addEventListener("DOMContentLoaded",()=>apply(current));
 window.addEventListener("storage",event=>{if(event.key==="sutton_theme"){const next=event.newValue==="light"?"normal":event.newValue;if(themes.has(next))current=apply(next).theme}});
})();