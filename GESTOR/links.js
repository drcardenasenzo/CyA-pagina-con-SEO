(() => {
  "use strict";

  const site="https://www.cardenasyasociados.com.ar";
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
      topic:category,code:"Historias-"+String(id).padStart(3,"0")
    }));
  }
  function news(text){
    return JSON.parse(text).map(([number,path,title,topic,subject])=>({
      id:"noticias",path,title,topic,subject,code:"NOTICIAS-"+number
    })).reverse();
  }
  function references(text){
    return Object.entries(JSON.parse(text)).flatMap(([code,value])=>{
      if(!Array.isArray(value))return [];
      const [path,title]=value;
      if(typeof path!=="string"||typeof title!=="string")return [];
      if(!/^\/(?:tramites|articulos|en\/articles|[a-z0-9-]+\/articulos)\/[a-z0-9-]+\/$/.test(path))return [];
      return [{code,path,title}];
    });
  }
  function catalog(data,sections,laborSites){
    const items=new Map();
    function add({id,path,title,topic="",code="",subject=""}){
      if(!title||typeof title!=="string"||typeof path!=="string"||!/^\/(?:[a-z0-9-]+\/)+$/.test(path))return;
      if(["noticias","historias"].includes(id)&&(!path.startsWith("/"+id+"/")||path.split("/").length!==4))return;
      const area=id==="compartido"?"Familia y Sucesiones":sections.get(id)?.title||"Artículos";
      const article=!["noticias","historias","tramites"].includes(id);
      const keywords=fold([title,path,area,topic,subject,code,code.replace("-","")].join(" "));
      items.set(path,{id,path,title,topic,code,area,keywords,article});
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
    const articles=[...items.values()].sort((a,b)=>compare(a.title,b.title));
    items.clear();
    for(const row of [...(data.news||[]),...(data.stories||[])])add(row);
    return [...items.values(),...articles];
  }

  function belongs(row,id){
    if(id==="articulos")return row.article;
    if(row.id==="compartido")return id==="familia"||id==="sucesiones";
    return row.id===id;
  }

  function mount(host,{canvas,create,button,icon,notify,navigate,back,linkSections,laborSites,studySites}){
    const sections=new Map(linkSections.map(section=>[section.id,section]));
    const sources=[
      ["refs","artículos y trámites","/assets/js/article-refs.json",references],
      ["family","Familia y Sucesiones","/articulos/",familyCards],
      ["news","Noticias","/noticias/assets/indice.json",news],
      ["stories","Historias","/historias/assets/catalogo.js",stories]
    ];
    const data={},sourceText=new Map();
    let rows=[],section,filter="",updating=false,lastCheck=0,focusPage;
    const toolbar=create("div","links-toolbar");
    const previous=button("Volver a Enlaces","back",back,"icon");
    previous.append(create("span","","Enlaces"));
    const field=create("div","field"),search=create("input");
    search.type="search";
    search.autocomplete="off";
    search.spellcheck=false;
    field.innerHTML=icon("search");
    field.append(search);
    const reload=button("Actualizar enlaces","refresh",()=>refresh(true),"icon");
    const status=create("div","links-status");
    status.setAttribute("role","status");
    const body=create("div","links-body");
    toolbar.append(previous,field,reload);
    host.replaceChildren(toolbar,status,body);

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
        rows=catalog(data,sections,laborSites);
        paint();
      }else if(!rows.length)paint();
      if(manual&&!failures.length&&!host.hidden)notify("Enlaces actualizados.","success");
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
      a.setAttribute("aria-label","Abrir "+title+" en otra pestaña");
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
        const name=fold([item.title,item.path,item.id==="laboral"?"trabajadores empleadores":""].join(" "));
        return terms.every(term=>name.includes(term));
      });
      for(const featured of [true,false]){
        const group=matching.filter(item=>!!item.glyph===featured&&item.id!=="articulos");
        if(!group.length)continue;
        const grid=create("div",featured?"links-featured":"links-areas");
        const heading=create("h2","",featured?"Publicaciones":"Artículos por área");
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
      head.append(create("h2","",section.title));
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
    function paint(){
      const text=fold(search.value);
      const terms=text.split(" ").filter(Boolean);
      const code=text.match(/^([a-z]+) ?(\d{1,5})$/);
      const prefix=code&&code[1].toUpperCase()+"-";
      const exact=prefix&&rows.some(row=>row.code.toUpperCase().startsWith(prefix))
        ?prefix+code[2].padStart(3,"0"):"";
      const fragment=document.createDocumentFragment();
      const items=section?rows.filter(row=>belongs(row,section.id)):rows;
      if(section)detail(fragment,items);
      else directory(fragment,terms);
      if(section||terms.length){
        const matches=items.filter(row=>(!filter||topicFor(row)===filter)&&
          (exact?row.code.toUpperCase()===exact:terms.every(term=>row.keywords.includes(term))));
        const summary=create("p","links-total",matches.length+(matches.length===1?" resultado":" resultados"));
        summary.setAttribute("role","status");
        const list=create("div","links-results");
        for(const {title,path,area,topic,code} of matches){
          const row=create("div","links-publication");
          const a=anchor(title,path);
          const meta=[(!section||section.id==="articulos")&&area,topic!==area&&topic,code].filter(Boolean);
          if(meta.length)a.append(create("small","",meta.join(" · ")));
          row.append(a,copy(title,path));
          list.append(row);
        }
        if(matches.length)fragment.append(summary,list);
        else if((section||!fragment.childElementCount)&&(!updating||rows.length))fragment.append(create("p","links-empty",terms.length?
          "No hay coincidencias. Probá con otro término.":"No hay publicaciones disponibles."));
      }
      body.replaceChildren(fragment);
    }
    search.oninput=()=>{canvas.scrollTop=0;paint()};
    function show(page,saved){
      section=linkSections.find(x=>x.page===page);
      previous.hidden=!section;
      search.value=saved?.query||"";
      filter=saved?.filter||"";
      focusPage=saved?.focusPage;
      search.placeholder=section?"Buscar en la lista":"Buscar en todo el sitio";
      search.setAttribute("aria-label",section?"Buscar en "+section.title:"Buscar en todos los enlaces");
      if((!section&&!saved)||Date.now()-lastCheck>60000)refresh();
      paint();
      if(section)previous.focus({preventScroll:true});
      if(focusPage)body.querySelector('[data-page="'+focusPage+'"]')?.focus({preventScroll:true});
    }
    return {
      show,
      snapshot:()=>({page:section?.page||"links",query:search.value,filter,focusPage}),
      focusSite(path){
        const a=[...body.querySelectorAll(".links-sites a")].find(node=>node.pathname===path);
        a?.focus({preventScroll:true});
        a?.scrollIntoView({block:"center"});
      }
    };
  }
  window.CyAEnlaces={mount};
})();
