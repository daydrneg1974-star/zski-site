/* Full-window playback on the page. Never hands a touch device to its native fullscreen player. */
(() => {
  "use strict";
  if (typeof HTMLDialogElement === "undefined" || !HTMLDialogElement.prototype.showModal ||
      getComputedStyle(document.documentElement).getPropertyValue("--zv-ready").trim() !== "1") return;
  const selector = "video[data-video],video.route-dialog-video";
  let expanded = null;
  const clock = (seconds) => {
    const n = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
    return Math.floor(n / 60) + ":" + String(n % 60).padStart(2,"0");
  };
  function mount(video) {
    if (!video.controls || video.closest(".zv-player") || !video.parentNode) return;
    const panel = document.createElement("dialog");
    panel.className = "zv-player";
    panel.setAttribute("aria-label",video.getAttribute("aria-label") || "Видео ZSKI");
    panel.setAttribute("open","");
    panel.innerHTML = '<button class="zv-exit" type="button" hidden>Выйти из полного экрана</button><div class="zv-bar"><button class="zv-play" type="button">Смотреть</button><input class="zv-seek" type="range" min="0" max="0" step="0.1" value="0" aria-label="Позиция видео" disabled><span class="zv-time" aria-hidden="true">0:00</span><button class="zv-mute" type="button">Выключить звук</button><button class="zv-open" type="button">На весь экран</button><a class="zv-fallback" target="_blank" rel="noopener" hidden>Открыть видео отдельно</a></div>';
    const get = (cls) => panel.querySelector(".zv-" + cls);
    const exit=get("exit"), play=get("play"), seek=get("seek"), time=get("time"), mute=get("mute"), open=get("open"), fallback=get("fallback");
    const update = () => {
      play.textContent = video.paused || video.ended ? "Смотреть" : "Пауза";
      mute.textContent = video.muted ? "Включить звук" : "Выключить звук";
      seek.disabled = !Number.isFinite(video.duration) || video.duration <= 0;
      if (!seek.disabled) { seek.max=String(video.duration); seek.value=String(video.currentTime); }
      time.textContent = clock(video.currentTime) + (seek.disabled ? "" : " / " + clock(video.duration));
      seek.setAttribute("aria-valuetext",time.textContent);
    };
    const showFallback = () => {
      const src = video.currentSrc || video.getAttribute("src");
      if (src) { fallback.href=src; fallback.hidden=false; }
    };
    let oldOverflow="";
    const collapse = () => {
      if (!panel.classList.contains("zv-expanded")) return;
      panel.classList.remove("zv-expanded");
      if (panel.open) panel.close();
      panel.setAttribute("open","");
      exit.hidden=true; open.hidden=false;
      if (expanded === collapse) { document.documentElement.style.overflow=oldOverflow; expanded=null; }
      if (panel.isConnected) open.focus({preventScroll:true});
    };
    open.addEventListener("click", () => {
      if (expanded) expanded();
      exit.hidden=false; open.hidden=true;
      panel.removeAttribute("open");
      try { panel.showModal(); } catch (_) { panel.setAttribute("open",""); exit.hidden=true; open.hidden=false; return; }
      panel.classList.add("zv-expanded");
      oldOverflow=document.documentElement.style.overflow;
      document.documentElement.style.overflow="hidden";
      expanded=collapse;
      exit.focus({preventScroll:true});
    });
    exit.addEventListener("click",collapse);
    panel.addEventListener("cancel",(e)=>{ if(panel.classList.contains("zv-expanded")){e.preventDefault();e.stopPropagation();collapse();} });
    play.addEventListener("click",()=>{ if(video.paused || video.ended) video.play().catch(showFallback); else video.pause(); });
    seek.addEventListener("input",()=>{if(!seek.disabled) video.currentTime=Number(seek.value);});
    mute.addEventListener("click",()=>{video.muted=!video.muted;});
    ["loadedmetadata","durationchange","timeupdate","playing","play","pause","ended","volumechange"].forEach(event=>video.addEventListener(event,update));
    video.addEventListener("error",showFallback);
    video.setAttribute("playsinline","");
    video.setAttribute("webkit-playsinline","");
    video.disablePictureInPicture=true;
    video.disableRemotePlayback=true;
    video.before(panel);
    panel.insertBefore(video,panel.querySelector(".zv-bar"));
    video.controls=false;
    update();
  }
  const scan = (root) => { if(root.nodeType!==1 && root.nodeType!==9)return; if(root.matches?.(selector))mount(root); root.querySelectorAll(selector).forEach(mount); };
  scan(document);
  new MutationObserver(records=>{
    for(const record of records) for(const node of record.addedNodes) if(node.nodeType===1 && node.isConnected && !node.closest(".zv-player"))scan(node);
    if(expanded && !document.querySelector(".zv-expanded"))expanded();
  }).observe(document.body,{subtree:true,childList:true});
  addEventListener("pagehide",()=>{if(expanded)expanded();});
})();
