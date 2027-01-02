(() => {
  "use strict";

  const domain="cardenasyasociados.com.ar";
  const site="https://www."+domain;
  const fold=text=>text.normalize("NFD").replace(/[\u0300-\u036f]/g,"")
    .toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
  const compare=new Intl.Collator("es",{sensitivity:"base",ignorePunctuation:true}).compare;

  // Familia y Sucesiones comparten códigos FAM y la misma ruta. Usar el tema
  // del índice público, sin intentar deducir el área por el título.
  function familyCards(html){
    const template=document.createElement("template");
    template.innerHTML=html;
    const cards=new Map();
    for(const a of template.content.querySelectorAll("a[data-article-card][href]")){
      const path=a.getAttribute("href");
      if(!/^\/articulos\/[a-z0-9-]+\/$/.test(path))continue;
      cards.set(path,{
        title:a.querySelector("h3")?.textContent.trim(),
        topic:a.querySelector(".tag")?.textContent.trim()||a.dataset.topic,
        id:a.dataset.topic==="sucesiones"?"sucesiones":"familia"
      });
    }
    return cards;
  }

  // Leer sólo datos. El Gestor nunca ejecuta el JS del sitio público.
  function stories(text){
    const data=JSON.parse(text.replace(/^\s*window\.HISTORIAS\s*=\s*/,"").replace(/;\s*$/,""));
    return data.map(({slug,title,category,id})=>({
      id:"historias",path:"/historias/"+slug+"/",title:title.replace(/<\/?em>/g,""),
      topic:category,code:"HISTORIAS-"+String(id).padStart(3,"0")
    }));
  }
  // Los índices numéricos de Noticias y de las guías comparten el formato.
  function numbered(text,{id,prefix}){
    return JSON.parse(text).map(([number,path,title,topic,subject])=>({
      id,path,title,topic,subject,code:prefix+"-"+String(number).padStart(3,"0")
    })).filter(row=>/^[A-Z]+-\d{3,5}$/.test(row.code)&&(!row.code.endsWith("-000")||id==="busco-abogado"));
  }
  function references(text){
    return Object.entries(JSON.parse(text)).flatMap(([code,value])=>{
      if(!Array.isArray(value)||!/^[A-Z]+-\d{3,5}$/.test(code))return [];
      const [path,title]=value;
      if(typeof path!=="string"||typeof title!=="string")return [];
      return [{code,path,title}];
    });
  }
  function catalog(data,sections,laborSites){
    const items=new Map(),codes=new Map();
    function add({id,path,title,topic="",code="",subject=""}){
      if(!title||typeof title!=="string"||typeof path!=="string"||!/^\/(?:[a-z0-9-]+\/)+$/.test(path))return;
      const section=sections.get(id);
      const cover=section?.path===path;
      if(section?.prefix){
        if(!path.startsWith(section.path)||!code.startsWith(section.prefix+"-")||!/^[A-Z]+-\d{3,5}$/.test(code))return;
        const level=path.split("/").length;
        const validLevel=id==="busco-abogado"?level>=4&&level<=6:level===4;
        if(cover?code!==section.prefix+"-000":!validLevel||code.endsWith("-000"))return;
      }else if(!/^\/(?:articulos|en\/articles|[a-z0-9-]+\/articulos)\/[a-z0-9-]+\/$/.test(path))return;
      // El registro de referencias tiene prioridad si dos índices se actualizan a destiempo.
      if(code&&codes.has(code)&&codes.get(code).path!==path)return;
      if(items.has(path)&&items.get(path).code!==code)return;
      const area=id==="compartido"?"Familia y Sucesiones":section?.title||"Artículos";
      const keywords=fold([title,path,area,topic,subject,code,code.replace("-","")].join(" "));
      const row={id,path,title,topic,code,area,keywords,cover,article:!section?.prefix};
      items.set(path,row);
      if(code)codes.set(code,row);
    }
    for(const ref of data.refs||[]){
      const base=ref.path.split("/")[1];
      const labor=laborSites.find(([,path])=>ref.path.startsWith(path));
      const family=data.family?.get(ref.path);
      const id=family?.id||(base==="articulos"?"compartido":labor?"laboral":base);
      add({...ref,id,topic:family?.topic||labor?.[0]});
    }
    for(const [path,card] of data.family||[]){
      if(!items.has(path))add({path,...card});
    }
    for(const section of sections.values()){
      if(!section.guide)continue;
      for(const row of data[section.id]||[])add(row);
    }
    // La portada y las categorías de Noticias envían la misma referencia.
    if(data.news)add({id:"noticias",path:"/noticias/",title:"Portada o categoría de Noticias",code:"NOTICIAS-000"});
    const byNumber=new Intl.Collator("es",{numeric:true}).compare;
    const rows=[...items.values()].filter(row=>!row.cover).sort((a,b)=>{
      const ag=sections.get(a.id)?.guide,bg=sections.get(b.id)?.guide;
      if(ag&&bg)return byNumber(a.code,b.code);
      if(ag||bg)return ag?1:-1;
      return compare(a.title,b.title);
    });
    items.clear();
    for(const row of [...(data.news||[]),...(data.stories||[])])add(row);
    return {rows:[...items.values(),...rows],codes};
  }

  // Sólo los prefijos editoriales identifican un origen. Un teléfono, un importe,
  // el identificador de un anuncio y la hora del chat no son números de artículo.
  function extract(text,prefixes){
    const clean=text.normalize("NFKC").toUpperCase()
      .replace(/[\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g,"")
      .replace(/[‐‑‒–—−]/g,"-")
      .replace(/\*([A-Z]+)[ \t]+(\d{1,3})\*/g,"*$1-$2*")
      .replace(/\b(?:GCLID|GBRAID|WBRAID)[\s:=]+[^;\s]+|https?:\/\/\S+|(?:^|\s)\S+@\S+/gi," ");
    const single=/^([A-Z]+)(?:\s*-\s*|\s*)(\d{1,5})$/.exec(clean.trim().replace(/^[*_~]+|[*_~]+$/g,"").trim());
    const matches=single?[single]:clean.matchAll(/\b([A-Z]+)(?:\s*-\s*|(?=\d{3,5}\b))(\d{1,5})\b/g);
    const found=new Set();
    let lastEnd=0,paired=false;
    for(const match of matches){
      const prefix=match[1]==="HISTORIA"?"HISTORIAS":match[1]==="NOTICIA"?"NOTICIAS":match[1];
      if(!prefixes.has(prefix))continue;
      const code=prefix+"-"+match[2].padStart(3,"0");
      if(found.size===1&&!found.has(code))paired=/^[*\s]*\/[*\s]*$/.test(clean.slice(lastEnd,match.index));
      found.add(code);
      lastEnd=match.index+match[0].length;
    }
    return {refs:[...found],pair:paired&&found.size===2};
  }

  function belongs(row,id){
    if(id==="articulos")return row.article;
    if(row.id==="compartido")return id==="familia"||id==="sucesiones";
    return row.id===id;
  }

  function mount(host,{canvas,create,button,icon,notify,navigate,back,linkSections,laborSites,studySites}){
    const sections=new Map(linkSections.map(section=>[section.id,section]));
    const guides=linkSections.filter(s=>s.guide);
    const sources=[
      ["refs","artículos y trámites","/assets/js/article-refs.json",references],
      ["family","Familia y Sucesiones","/articulos/",familyCards],
      ["news","Noticias","/noticias/assets/indice.json",text=>numbered(text,sections.get("noticias")).reverse()],
      ["stories","Historias","/historias/assets/catalogo.js",stories],
      ...guides.map(s=>[s.id,s.title,s.path+"assets/indice.json",text=>numbered(text,s)])
    ];
    const data={},sourceText=new Map();
    const prefixes=new Set(linkSections.map(s=>s.prefix).filter(Boolean));
    // Reconocer también los mensajes que se pegan antes de que llegue el índice.
    for(const name of "FAM SALUD ARCA TRAB CONC CONS PATR PENAL PREV ART TRANS EN LAB".split(" "))prefixes.add(name);
    let rows=[],codes=new Map(),section,filter="",updating=false,lastCheck=0,focusPage;
    const toolbar=create("div","links-toolbar");
    const previous=button("Volver a Enlaces","back",back,"icon");
    previous.append(create("span","","Enlaces"));
    const field=create("div","field"),search=create("input");
    search.type="search";
    search.autocomplete="off";
    search.spellcheck=false;
    search.setAttribute("autocorrect","off");
    search.setAttribute("enterkeyhint","search");
    search.setAttribute("aria-describedby","links-hint");
    search.setAttribute("aria-controls","links-body");
    const hint=create("p","links-hint","Podés pegar el mensaje completo de WhatsApp. Se procesa en este dispositivo.");
    hint.id="links-hint";
    const paste=button("Pegar mensaje de WhatsApp","paste",pasteMessage,"icon");
    paste.classList.add("links-paste");
    paste.append(create("span","","Pegar"));
    const reset=button("Limpiar búsqueda","clear",clearSearch,"icon");
    reset.classList.add("links-reset");
    field.innerHTML=icon("search");
    field.append(search,reset,paste);
    const reload=button("Actualizar enlaces","refresh",()=>refresh(true),"icon");
    const status=create("div","links-status");
    status.setAttribute("role","status");
    const body=create("div","links-body");
    body.id="links-body";
    const openConsole=button("Search Console","chart",()=>{
      focusPage="links-console";
      navigate(focusPage);
    },"links-console-open");
    const samples=create("span","links-samples");
    samples.setAttribute("aria-hidden","true");
    for(const id of ["historias","en-claro","y-mi-mascota"])samples.append(logo(sections.get(id).path));
    openConsole.append(samples);
    const panel=create("section","links-console");
    panel.setAttribute("aria-label","Propiedades de Search Console");
    panel.hidden=true;
    let consoleView;
    toolbar.append(previous,field,reload);
    host.replaceChildren(toolbar,hint,openConsole,status,body,panel);

    function logo(path){
      const img=create("img");
      img.alt="";
      img.width=img.height=44;
      img.onerror=()=>img.replaceWith(create("span","links-logo-fallback","C|A"));
      img.src=path==="/"?"/assets/img/site/logo.webp":path+(path==="/busco-abogado/"?"assets/marca.svg":"assets/cya-96.png");
      return img;
    }
    function buildConsole(){
      const bar=create("div","links-toolbar links-console-bar");
      const close=button("Volver a Enlaces","back",back,"icon");
      close.append(create("span","","Enlaces"));
      const modes=create("div","links-modes");
      modes.setAttribute("role","group");
      modes.setAttribute("aria-label","Informe de Search Console");
      const reports={performance:"Rendimiento",sitemaps:"Sitemaps"};
      for(const [id,name] of Object.entries(reports)){
        const tab=create("button","",name);
        tab.type="button";
        tab.dataset.mode=id;
        tab.onclick=()=>select(id);
        modes.append(tab);
      }
      bar.append(close,modes);
      const list=create("div","links-properties");
      const properties=[{path:"/",title:"Dominio principal"},
        ...linkSections.filter(s=>s.prefix&&!s.guide).reverse(),...guides];
      list.style.setProperty("--property-rows",Math.ceil((properties.length-1)/2));
      const links=properties.map(({path,title})=>{
        const row=create("div","links-property");
        const report=anchor("",path),web=anchor("",path);
        const subtitle=path==="/"?domain:path;
        const label=create("span","",title+" ");
        label.append(create("small","",subtitle));
        report.append(logo(path),label);
        web.innerHTML=icon("globe");
        web.title="Abrir "+title+" en la web del estudio";
        web.setAttribute("aria-label",web.title);
        row.append(report,web);
        list.append(row);
        return {report,name:title+" "+subtitle,resource:encodeURIComponent(path==="/"?"sc-domain:"+domain:site+path)};
      });
      const note=create("p","links-console-note");
      note.innerHTML=icon("globe");
      note.append("El globo abre la página del estudio.");
      // El orden de las sesiones de Google puede cambiar entre computadora y teléfono.
      const account=create("label","links-account","Cuenta de Google");
      const picker=create("select");
      picker.add(new Option("Segunda cuenta","1"));
      picker.add(new Option("Predeterminada","default"));
      const preference="cya.links.googleAccount";
      try{if(localStorage.getItem(preference)==="default")picker.value="default"}catch{}
      picker.onchange=()=>{
        try{localStorage.setItem(preference,picker.value)}catch{}
        select(modes.dataset.mode);
      };
      account.append(picker);
      const footer=create("div","links-console-footer");
      footer.append(note,account);
      panel.append(bar,create("p","links-console-intro","Elegí una propiedad para abrir su informe en Google."),list,footer);

      function select(mode){
        modes.dataset.mode=mode;
        for(const tab of modes.children)tab.setAttribute("aria-pressed",String(tab.dataset.mode===mode));
        const base="https://search.google.com/"+(picker.value==="1"?"u/1/":"")+"search-console/";
        const path=mode==="sitemaps"?"sitemaps":"performance/search-analytics";
        for(const {report,name,resource} of links){
          report.href=base+path+"?resource_id="+resource;
          report.setAttribute("aria-label",name+" · "+reports[mode]+" en Search Console");
        }
      }
      return {
        show(mode){
          select(mode||modes.dataset.mode||"performance");
          close.focus({preventScroll:true});
        },
        snapshot:()=>({page:"links-console",mode:modes.dataset.mode})
      };
    }

    async function refresh(manual=false){
      if(updating)return;
      updating=true;
      reload.disabled=true;
      host.setAttribute("aria-busy","true");
      if(!rows.length)status.textContent="Cargando publicaciones…";
      // Una fuente caída no borra las demás ni la última lista disponible.
      const results=await Promise.allSettled(sources.map(async ([key,,url,parse])=>{
        const response=await fetch(url,{cache:"no-cache",credentials:"omit",signal:AbortSignal.timeout(10000)});
        if(!response.ok||response.redirected)throw Error(key);
        const text=await response.text();
        if(text===sourceText.get(key))return;
        const entries=parse(text);
        if(!(entries.size||entries.length))throw Error(key);
        return {entries,text};
      }));
      const failures=[];
      let changed=false;
      results.forEach((result,i)=>{
        const [key,label]=sources[i];
        if(result.status!=="fulfilled"){failures.push(label);return}
        if(!result.value)return;
        data[key]=result.value.entries;
        sourceText.set(key,result.value.text);
        changed=true;
      });
      updating=false;
      lastCheck=Date.now();
      reload.disabled=false;
      host.removeAttribute("aria-busy");
      status.textContent=failures.length?"No se pudo actualizar "+failures.join(", ")+". Se muestran los enlaces disponibles.":"";
      if(changed){
        ({rows,codes}=catalog(data,sections,laborSites));
        for(const code of codes.keys())prefixes.add(code.split("-")[0]);
        paint();
      }else if(!rows.length||search.value)paint();
      if(manual&&!failures.length&&!host.hidden&&panel.hidden)notify("Enlaces actualizados.","success");
    }

    function anchor(title,path){
      const a=create("a","",title);
      a.href=site+path;
      a.target="_blank";
      a.rel="noopener noreferrer";
      return a;
    }
    function copy(title,path){
      const control=button("Copiar enlace de "+title,"copy",null,"icon");
      let timer;
      control.onclick=async()=>{
        const url=site+path;
        try{
          if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(url);
          else{
            const tmp=create("textarea");
            tmp.value=url;
            tmp.style.cssText="position:fixed;opacity:0";
            document.body.append(tmp);
            try{
              tmp.select();
              if(!document.execCommand("copy"))throw Error();
            }finally{tmp.remove();control.focus({preventScroll:true})}
          }
          if(!control.isConnected)return;
          clearTimeout(timer);
          control.innerHTML=icon("copy-done");
          timer=setTimeout(()=>control.innerHTML=icon("copy"),1500);
          notify("Enlace copiado.","success");
        }catch{
          notify("No se pudo copiar. Mantené presionado el enlace para compartirlo.","error");
        }
      };
      return control;
    }
    function publicLink(title,path,compact=false,label=title){
      const pair=create("div","links-public");
      const a=anchor(compact?"":label,path);
      a.setAttribute("aria-label",(label===title?"Abrir":label)+" "+title+" en otra pestaña");
      a.title="Abrir "+title;
      a.insertAdjacentHTML("beforeend",icon("external"));
      pair.append(a,copy(title,path));
      return pair;
    }
    function browse(item,count){
      const {title,page,glyph,path}=item;
      const entry=create("div","links-entry");
      const open=create("button","links-open");
      open.type="button";
      open.dataset.page=page;
      open.onclick=()=>{focusPage=page;navigate(page)};
      if(glyph)open.innerHTML=icon(glyph);
      const label=create("span","links-name",title);
      if(item.id==="laboral")label.append(create("small","","Trabajadores y empleadores"));
      open.append(label,create("span","links-count",count||""));
      entry.append(open);
      if(path)entry.append(publicLink(title,path,true));
      return entry;
    }
    function directory(fragment,terms){
      const matching=linkSections.filter(item=>{
        const name=fold([item.title,item.path,item.prefix,item.id==="laboral"?"trabajadores empleadores":""].join(" "));
        return terms.every(term=>name.includes(term));
      });
      const groups=[
        ["Publicaciones",matching.filter(item=>item.prefix&&!item.guide)],
        ["Guías jurídicas",matching.filter(item=>item.guide)],
        ["Artículos por área",matching.filter(item=>!item.prefix&&item.id!=="articulos")]
      ];
      for(const [title,group] of groups){
        if(!group.length)continue;
        const featured=!!group[0].prefix;
        const grid=create("div",featured?"links-featured":"links-areas");
        const heading=create("h2","",title);
        if(!featured){
          const all=sections.get("articulos");
          const action=create("button","links-all","Ver todos");
          action.type="button";
          action.dataset.page=all.page;
          action.setAttribute("aria-label","Ver todos los artículos");
          action.onclick=()=>{focusPage=all.page;navigate(all.page)};
          heading.append(action);
        }
        group.forEach(item=>grid.append(browse(item,rows.filter(row=>belongs(row,item.id)).length)));
        fragment.append(heading,grid);
      }
      const sites=studySites.filter(([title])=>terms.every(term=>fold(title).includes(term)));
      if(sites.length){
        const shortcuts=create("div","links-sites");
        for(const [title,path] of sites)shortcuts.append(publicLink(title,path));
        fragment.append(create("h2","","Sitio del estudio"),shortcuts);
      }
    }

    function detail(fragment,items){
      const head=create("div","links-heading");
      const heading=create("h2","",section.title);
      const cover=codes.get(section.prefix+"-000");
      if(cover)heading.append(create("small","links-cover",(section.id==="noticias"?"Portada y categorías":"Portada")+" · "+cover.code));
      head.append(heading);
      if(section.path||section.id==="laboral"){
        const sites=create("div","links-sites");
        if(section.path)sites.append(publicLink(section.title,section.path,false,"Abrir sección"));
        else for(const [title,path] of laborSites)sites.append(publicLink(title,path));
        head.append(sites);
      }
      fragment.append(head);
      if(items.some(row=>row.id==="compartido")&&section.id!=="articulos"){
        fragment.append(create("p","links-status","Las notas sin tema identificado figuran tanto en Familia como en Sucesiones."));
      }
      const topics=[...new Set(items.map(topicFor).filter(Boolean))].sort(compare);
      if(!topics.includes(filter))filter="";
      if(topics.length<2)return;
      const options=create("div","links-filter");
      if(section.id==="laboral"){
        for(const topic of ["",...laborSites.map(([name])=>name)]){
          const tab=create("button","",topic||"Todos");
          tab.type="button";
          tab.setAttribute("aria-pressed",String(topic===filter));
          tab.onclick=()=>{
            filter=topic;
            paint();
            body.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
          };
          options.append(tab);
        }
      }else{
        const select=create("select");
        const all=section.id==="articulos";
        select.setAttribute("aria-label",all?"Filtrar por área":"Filtrar por tema");
        select.add(new Option(all?"Todas las áreas":"Todos los temas",""));
        for(const topic of topics)select.add(new Option(topic,topic));
        select.value=filter;
        select.onchange=()=>{
          filter=select.value;
          paint();
          body.querySelector("select").focus({preventScroll:true});
        };
        options.append(select);
      }
      fragment.append(options);
    }
    const topicFor=row=>section?.id==="articulos"?row.area:row.topic;
    // Un código completo vale en cualquier sección. El número solo se
    // interpreta dentro de la lista abierta o muestra todas las coincidencias.
    // Un mensaje BA puede combinar cualquier tema y zona. Si no hay ficha
    // propia, abrir la guía con la zona sugerida, sin crear filas en la lista.
    function lookup(code){
      const exact=codes.get(code);
      if(exact)return exact;
      const ref=/^BA-([1-9]\d{2,4})$/.exec(code);
      if(!ref)return;
      const number=Number(ref[1]),id=number%100;
      if(!id||(id>=15&&id<20))return;
      const guide=codes.get("BA-"+String(id).padStart(3,"0"));
      const zone=codes.get("BA-"+(number-id));
      if(guide?.id!=="busco-abogado"||zone?.id!=="busco-abogado"||zone.topic!=="Zonas")return;
      const slug=/^\/busco-abogado\/([a-z0-9-]+)\/$/.exec(zone.path)?.[1];
      if(!slug)return;
      const place=zone.title.replace(/^Abogados en /,"");
      return {...guide,code,path:guide.path+"#zona="+slug,topic:[guide.topic,place].join(" · ")};
    }
    function origins(fragment,refs,pair,byNumber){
      const matches=refs.map(lookup);
      const identified=matches.filter(Boolean);
      const unknown=refs.filter((code,i)=>!matches[i]);
      const plural=identified.length>1;
      const heading=create("h2","links-identified",byNumber&&plural?"Coincidencias por número":
        pair?"Recorrido de la consulta":plural?"Referencias encontradas":identified[0]?.cover?"Sección identificada":"Artículo identificado");
      const summary=create("p","links-total");
      summary.setAttribute("role","status");
      const list=create("div","links-results links-origins");
      if(identified.length)fragment.append(heading);
      if(byNumber&&plural){
        summary.textContent="Ese número se repite. Agregá el prefijo del mensaje para identificar el artículo.";
      }else if(unknown.length&&!updating){
        summary.textContent="Sin coincidencia para "+unknown.join(", ")+". Verificá el código o actualizá los enlaces.";
      }else if(byNumber&&!identified.length&&!updating){
        summary.textContent=section?"No hay publicaciones con ese número en esta lista. Probá con el código completo.":"No hay publicaciones con ese número.";
      }else if(identified.length){
        summary.classList.add("links-sr");
        summary.textContent=heading.textContent+". "+(plural?identified.length+" resultados.":identified[0].area+". "+identified[0].title);
      }
      fragment.append(summary);
      matches.forEach((item,i)=>{
        const label=pair?(i===0?"Página de consulta":"Página de entrada"):"";
        if(!item){
          if(pair&&!updating)list.append(create("p","links-empty",label+" · "+refs[i]+" sin identificar"));
          return;
        }
        const {title,path,code,area,topic,id,cover}=item;
        const row=create("div","links-publication links-origin");
        const a=anchor("",path);
        if(label)a.append(create("span","links-step",label));
        const meta=create("span","links-meta");
        meta.append(create("span","links-code",code),create("span","",[area,topic!==area&&topic].filter(Boolean).join(" · ")));
        const headline=create("span","links-headline",title);
        a.append(meta,headline);
        if(cover&&id==="noticias")a.append(create("small","","Varias páginas comparten este código. El enlace abre la portada."));
        const action=cover?"Abrir portada":id==="historias"?"Ver historia":id==="noticias"?"Abrir noticia":id==="tramites"?"Ver trámite":"Abrir artículo";
        const open=create("span","links-action",action);
        open.insertAdjacentHTML("beforeend",icon("external"));
        a.append(open);
        row.append(a,copy(title,path));
        list.append(row);
      });
      if(list.childElementCount)fragment.append(list);
    }
    function appendRows(list,matches,batch,start=0){
      const end=Math.min(start+batch,matches.length);
      for(let i=start;i<end;i++){
        const {title,path,area,topic,code}=matches[i];
        const row=create("div","links-publication");
        const a=anchor(title,path);
        const meta=[(!section||section.id==="articulos")&&area,topic!==area&&topic].filter(Boolean);
        const detail=create("small","links-meta");
        if(code)detail.append(create("span","links-code",code));
        if(meta.length)detail.append(create("span","",meta.join(" · ")));
        if(detail.childElementCount)a.append(detail);
        row.append(a,copy(title,path));
        list.append(row);
      }
      if(end<matches.length&&matches.length>180&&matches.some(row=>row.id==="busco-abogado")){
        const more=create("button","links-all","Ver más · "+(matches.length-end)+" restantes");
        more.type="button";
        more.onclick=()=>{more.remove();appendRows(list,matches,batch,end);list.children[end]?.querySelector("a")?.focus({preventScroll:true})};
        list.append(more);
        return;
      }
      if(end<matches.length)requestAnimationFrame(()=>{
        if(list.isConnected&&!host.hidden)appendRows(list,matches,batch,end);
      });
    }
    let messageError="",pendingPaste=0;
    function paint(){
      if(!panel.hidden)return;
      const text=fold(search.value);
      const terms=text.split(" ").filter(Boolean);
      const {refs,pair}=extract(search.value,prefixes);
      const number=/^\d{1,5}$/.test(search.value.trim())?search.value.trim().padStart(3,"0"):"";
      const fragment=document.createDocumentFragment();
      reset.hidden=!search.value&&!messageError;
      hint.hidden=!reset.hidden;
      if(messageError){
        const notice=create("p","links-empty",messageError);
        notice.setAttribute("role","status");
        fragment.append(notice);
      }else if(refs.length||number){
        const found=number?[...codes.values()].filter(row=>row.code.endsWith("-"+number)&&(!section||belongs(row,section.id))).map(row=>row.code):refs;
        if(number&&(!section||section.id==="busco-abogado")&&!codes.has("BA-"+number)&&lookup("BA-"+number))found.push("BA-"+number);
        origins(fragment,found,pair,!!number);
      }else{
        const items=section?rows.filter(row=>belongs(row,section.id)):rows;
        if(section)detail(fragment,items);
        else directory(fragment,terms);
        if(section||text.length>=2){
          const matches=items.filter(row=>(!filter||topicFor(row)===filter)&&terms.every(term=>row.keywords.includes(term)));
          const summary=create("p","links-total",matches.length+(matches.length===1?" resultado":" resultados"));
          summary.setAttribute("role","status");
          const list=create("div","links-results");
          // Mientras se escribe, una búsqueda amplia puede tener miles de
          // resultados. Priorizar la primera pantalla y abandonar la anterior.
          appendRows(list,matches,terms.length||section?.id==="busco-abogado"?80:matches.length);
          if(matches.length)fragment.append(summary,list);
          else if((section||!fragment.childElementCount)&&(!updating||rows.length))fragment.append(create("p","links-empty",terms.length?
            "No hay coincidencias. Probá con otro término.":"No hay publicaciones disponibles."));
        }
      }
      body.replaceChildren(fragment);
    }
    function update(value,pasted=false){
      pendingPaste++;
      messageError="";
      const {refs,pair}=extract(value,prefixes);
      const input=value.trim();
      // Nunca conservar una conversación en la búsqueda, el historial o el almacenamiento.
      if(refs.length&&(pasted||refs.length>1||!/^[a-z]+\s*-?\s*\d{1,5}$/i.test(input))){
        value=refs.join(pair?" / ":" · ");
      }else if(!refs.length&&(pasted||/[\r\n]|¡?hola!|\b(?:GCLID|GBRAID|WBRAID)\b/i.test(value))){
        const term=fold(input);
        const title=term&&!/[\r\n]/.test(input)&&input.length<250&&
          (rows.some(row=>fold(row.title).includes(term))||linkSections.some(item=>fold(item.title).includes(term)));
        if(!/^\d{1,5}$/.test(input)&&!title){
          value="";
          messageError="No encontré un código en el mensaje. Probá con el título o con un código como EC-004.";
        }
      }
      if(search.value!==value)search.value=value;
      if(pasted&&refs.length&&matchMedia("(pointer:coarse)").matches)search.blur();
      canvas.scrollTop=0;
      paint();
    }
    function clearSearch(){
      update("");
      search.focus({preventScroll:true});
    }
    async function pasteMessage(){
      const request=++pendingPaste;
      try{
        const value=await navigator.clipboard.readText();
        if(request!==pendingPaste||host.hidden)return;
        update(value,true);
      }catch{
        if(request!==pendingPaste||host.hidden)return;
        search.focus({preventScroll:true});
        search.select();
        notify("Pegá el mensaje en el buscador con el menú de tu dispositivo o el teclado.");
      }
    }
    search.onpaste=event=>{
      if(!event.clipboardData)return;
      event.preventDefault();
      update(event.clipboardData.getData("text/plain"),true);
    };
    search.oninput=event=>{
      if(!event.isComposing)update(search.value,event.inputType==="insertFromPaste"||event.inputType==="insertFromDrop");
    };
    search.onkeydown=event=>{
      if(event.isComposing)return;
      if(event.key==="Escape"&&!reset.hidden){event.preventDefault();clearSearch()}
      if(event.key==="Enter")search.blur();
    };

    function show(page,saved){
      pendingPaste++;
      messageError="";
      section=linkSections.find(x=>x.page===page);
      const inConsole=page==="links-console";
      panel.hidden=!inConsole;
      toolbar.hidden=hint.hidden=status.hidden=body.hidden=inConsole;
      openConsole.hidden=inConsole||!!section;
      if(updating&&!inConsole)host.setAttribute("aria-busy","true");
      else host.removeAttribute("aria-busy");
      if(inConsole){
        consoleView??=buildConsole();
        consoleView.show(saved?.mode);
        return;
      }
      previous.hidden=!section;
      search.value=saved?.query||"";
      filter=saved?.filter||"";
      focusPage=saved?.focusPage;
      search.placeholder="Código o título";
      search.setAttribute("aria-label",(section?"Buscar en "+section.title:"Buscar en todos los enlaces")+" por código, título o mensaje de WhatsApp");
      if((!section&&!saved)||Date.now()-lastCheck>60000)refresh();
      paint();
      if(section)previous.focus({preventScroll:true});
      if(focusPage==="links-console")openConsole.focus({preventScroll:true});
      else if(focusPage)body.querySelector('[data-page="'+focusPage+'"]')?.focus({preventScroll:true});
    }
    return {
      show,
      snapshot:()=>panel.hidden?{page:section?.page||"links",query:search.value,filter,focusPage}:consoleView.snapshot(),
      focusSite(path){
        const a=[...body.querySelectorAll(".links-sites a")].find(node=>node.pathname===path);
        a?.focus({preventScroll:true});
        a?.scrollIntoView({block:"center"});
      }
    };
  }
  window.CyAEnlaces={mount};
})();
