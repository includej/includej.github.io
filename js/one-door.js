// La pagina lunga della prima domanda (one-door/): la spesa seguita passo per passo. L'indice e il traffico sono in js/lunga.js.
// la regola di sicurezza della pagina accetta HTML solo da «pagina» (Trusted Types): qui entrano solo frasi scritte in questo file
const H = (window.trustedTypes || { createPolicy: (_, regola) => regola }).createPolicy("pagina", { createHTML: s => s });
(()=>{
  const still=matchMedia("(prefers-reduced-motion: reduce)").matches;

  // una spesa, seguita passo per passo
  const S=[
    ["chat","<span class=\"cm\"># message from the phone</span>\nspend 12.50 food groceries"],
    ["commands.py","parse(\"spend 12.50 food groceries\")\n<span class=\"cm\"># →</span> {<span class=\"k1\">\"amount\"</span>: 12.5,\n    <span class=\"k1\">\"cat\"</span>: \"food\",\n    <span class=\"k1\">\"note\"</span>: \"groceries\",\n    <span class=\"k1\">\"date\"</span>: \"2026-12-10\"}"],
    ["app.py · api_movement","<span class=\"k2\">def</span> api_movement(body):\n    d = check_date(body[\"date\"])\n    amount = num(body[\"amount\"])\n    <span class=\"k2\">if</span> amount <span class=\"k2\">is</span> None <span class=\"k2\">or</span> amount &lt;= 0:\n        <span class=\"k2\">raise</span> ValueError(\"Missing or invalid amount.\")\n    cat = category(body[\"cat\"])   <span class=\"cm\"># must exist in the budget</span>"],
    ["Finance/Movements/2026-12.md","<span class=\"k2\">with</span> write_lock:\n    text = read(month_file) + line\n    atomic_write(month_file, text)   <span class=\"cm\"># tmp + rename</span>\n\n<span class=\"cm\"># appended line</span>\n- groceries [date:: 2026-12-10] [amount:: 12.5] #cat/food"],
    ["HTTP 200","{<span class=\"k1\">\"ok\"</span>: true,\n <span class=\"k1\">\"data\"</span>: {<span class=\"k1\">\"version\"</span>: 9,\n          <span class=\"k1\">\"generated\"</span>: \"2026-12-10T12:04:11\",\n          <span class=\"k1\">\"finance\"</span>: {…}, <span class=\"k1\">\"daily\"</span>: […], …}}"],
    ["view: today","df -h   budget for december\n<span class=\"cm\">category  used                   %    left</span>\nfood      [<span class=\"k1\">##############</span>......]  72%   287\nhome      [<span class=\"k1\">####</span>................]  20%   960"]];
  const L=[...document.querySelectorAll("#steps li")],ct=document.getElementById("ctitle"),cs=document.getElementById("cstep"),cb=document.getElementById("cbody"),pl=document.getElementById("play");
  let cur=0,timer=null;
  const show=i=>{cur=i;L.forEach((li,k)=>li.classList.toggle("on",k===i));ct.textContent=S[i][0];cs.textContent=String(i+1).padStart(2,"0")+" / 06";cb.innerHTML = H.createHTML(S[i][1])};
  const stop=()=>{clearInterval(timer);timer=null;pl.textContent="Play trace"};
  L.forEach((li,i)=>li.querySelector("button").addEventListener("click",()=>{stop();show(i)}));
  pl.addEventListener("click",()=>{if(timer){stop();return}show(0);pl.textContent="Pause";timer=setInterval(()=>{if(cur>=L.length-1){stop();return}show(cur+1)},still?3000:2200)});
  show(0);
})();
