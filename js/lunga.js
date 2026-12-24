// Quello che le pagine lunghe (one-door/, 95-in-100/) hanno in comune: il traffico nei diagrammi e l'indice che segue la lettura.
(()=>{
  // il traffico nei diagrammi: fermo finché non ci si passa sopra col mouse o col dito
  document.querySelectorAll(".scroll svg").forEach(s=>{
    s.setCurrentTime(2);s.pauseAnimations();
    s.addEventListener("pointerenter",()=>s.unpauseAnimations());
    s.addEventListener("pointerleave",()=>s.pauseAnimations());
  });

  // l'indice in alto segue la sezione che si sta leggendo
  const links=[...document.querySelectorAll("#toc a")],map=new Map(links.map(a=>[a.getAttribute("href").slice(1),a]));
  if("IntersectionObserver" in window){
    const io=new IntersectionObserver(es=>{es.forEach(e=>{if(e.isIntersecting){links.forEach(a=>a.classList.remove("on"));const a=map.get(e.target.id);if(a){a.classList.add("on");const t=a.parentElement;t.scrollLeft=a.offsetLeft-t.offsetLeft-(t.clientWidth-a.offsetWidth)/2}}})},{rootMargin:"-45% 0px -50% 0px"});
    map.forEach((a,id)=>{const s=document.getElementById(id);if(s)io.observe(s)});
  }

  // tabelle, diagrammi ed esempi più larghi dello schermo: ci si arriva con Tab e si scorrono con le frecce. Il nome è il titolo della loro sezione
  if("ResizeObserver" in window){
    const ro=new ResizeObserver(es=>es.forEach(({target:z})=>{
      if(z.scrollWidth<=z.clientWidth+1)return ["tabindex","role","aria-label"].forEach(a=>z.removeAttribute(a));
      z.tabIndex=0;z.setAttribute("role","group");z.setAttribute("aria-label",z.closest("section").querySelector("h2").textContent);
    }));
    document.querySelectorAll(".scroll,.tablewrap,.card pre,.code pre").forEach(z=>ro.observe(z));
  }
})();
