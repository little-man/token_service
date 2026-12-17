/* eslint-disable */

(function(){
  function post(msg){ try{ window.parent.postMessage(msg, '*'); }catch(e){} }
  function go(to){ if(!to) return; post({gr:'nav', to:to}); }
  function auth(){ post({gr:'auth'}); }

  document.addEventListener('click', function(e){
    var a = e.target.closest && e.target.closest('[data-to]');
    if(a){ e.preventDefault(); go(a.getAttribute('data-to')); return; }
    var b = e.target.closest && e.target.closest('[data-auth]');
    if(b){ e.preventDefault(); auth(); }
  });

  var hd = document.getElementById('hd');
  function onScroll(){ if(hd) hd.classList.toggle('sc', (window.scrollY||0) > 8); }
  window.addEventListener('scroll', onScroll, {passive:true}); onScroll();

  var lb = document.getElementById('langBtn'), lm = document.getElementById('langMenu'), lt = document.getElementById('langTxt');
  if(lb){
    lb.addEventListener('click', function(e){ e.stopPropagation(); lm.classList.toggle('on'); lb.setAttribute('aria-expanded', lm.classList.contains('on')); });
    lm.addEventListener('click', function(e){
      var t = e.target.closest('[data-lang]'); if(!t) return;
      lt.textContent = t.getAttribute('data-lang');
      [].forEach.call(lm.children, function(c){ c.classList.toggle('cur', c === t); });
      lm.classList.remove('on');
    });
    document.addEventListener('click', function(){ lm.classList.remove('on'); });
  }

  /* 显影：滚动阈值触发（不依赖 IO，兼容性更稳） */
  (function(){
    var pending = [].slice.call(document.querySelectorAll('.rv'));
    var ticking = false;
    function check(){
      ticking = false;
      var vh = window.innerHeight || 800;
      var rest = [];
      for(var i = 0; i < pending.length; i++){
        var el = pending[i];
        var r = el.getBoundingClientRect();
        if(r.top < vh * .95 && r.bottom > -40){ el.classList.add('in'); }
        else rest.push(el);
      }
      pending = rest;
      if(!pending.length){
        window.removeEventListener('scroll', onS);
        window.removeEventListener('resize', onS);
      }
    }
    function onS(){ if(!ticking){ ticking = true; requestAnimationFrame(check); } }
    window.addEventListener('scroll', onS, {passive:true});
    window.addEventListener('resize', onS);
    check();
    setTimeout(check, 260);
  })();

  (function(){
    var el = document.getElementById('pct'); if(!el) return;
    var done = false;
    function run(){
      if(done) return; done = true;
      var t0 = performance.now(), dur = 1100;
      function tk(t){
        var p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(96 * e);
        if(p < 1) requestAnimationFrame(tk);
      }
      requestAnimationFrame(tk);
    }
    if('IntersectionObserver' in window){
      var io2 = new IntersectionObserver(function(es){ es.forEach(function(en){ if(en.isIntersecting) run(); }); }, {threshold:.4});
      io2.observe(el);
    } else run();
  })();

  var CODE = {
    curl: '<span class="c"># one endpoint, any model</span>\ncurl https://api.gemrouter.cn/v1/chat/completions \\\n  -H <span class="s">"Authorization: Bearer $GR_API_KEY"</span> \\\n  -H <span class="s">"Content-Type: application/json"</span> \\\n  -d \'{\n    <span class="k">"model"</span>: <span class="s">"deepseek-v3.2:floor"</span>,\n    <span class="k">"messages"</span>: [\n      { <span class="k">"role"</span>: <span class="s">"user"</span>, <span class="k">"content"</span>: <span class="s">"Summarise this ticket."</span> }\n    ]\n  }\'',
    python: '<span class="k">from</span> openai <span class="k">import</span> OpenAI\n\nclient = OpenAI(\n    base_url=<span class="s">"https://api.gemrouter.cn/v1"</span>,\n    api_key=<span class="s">"$GR_API_KEY"</span>,\n)\n\nr = client.chat.completions.create(\n    model=<span class="s">"deepseek-v3.2:floor"</span>,\n    messages=[{<span class="s">"role"</span>: <span class="s">"user"</span>, <span class="s">"content"</span>: <span class="s">"Summarise this ticket."</span>}],\n)\n<span class="k">print</span>(r.choices[0].message.content)',
    node: '<span class="k">import</span> OpenAI <span class="k">from</span> <span class="s">"openai"</span>;\n\n<span class="k">const</span> client = <span class="k">new</span> OpenAI({\n  baseURL: <span class="s">"https://api.gemrouter.cn/v1"</span>,\n  apiKey: process.env.GR_API_KEY,\n});\n\n<span class="k">const</span> r = <span class="k">await</span> client.chat.completions.create({\n  model: <span class="s">"deepseek-v3.2:floor"</span>,\n  messages: [{ role: <span class="s">"user"</span>, content: <span class="s">"Summarise this ticket."</span> }],\n});\nconsole.log(r.choices[0].message.content);'
  };
  var cbox = document.getElementById('codeBox');
  function setCode(k){ if(cbox) cbox.innerHTML = CODE[k] || CODE.curl; }
  setCode('curl');
  var ch = document.getElementById('apiCodeH');
  if(ch){
    ch.addEventListener('click', function(e){
      var b = e.target.closest('[data-code]');
      if(b){
        [].forEach.call(ch.querySelectorAll('[data-code]'), function(x){ x.classList.toggle('on', x === b); });
        setCode(b.getAttribute('data-code'));
      }
    });
  }

  function flash(btn){
    if(!btn) return; var old = btn.textContent; btn.textContent = '✓';
    setTimeout(function(){ btn.textContent = old; }, 1200);
  }
  document.addEventListener('click', function(e){
    var c = e.target.closest && e.target.closest('[data-copy]');
    if(c){
      var el = document.querySelector(c.getAttribute('data-copy'));
      try{ navigator.clipboard.writeText(el ? el.textContent : ''); }catch(err){}
      flash(c); return;
    }
    var cc = e.target.closest && e.target.closest('#copyCode');
    if(cc){
      var pre = document.getElementById('codeBox');
      try{ navigator.clipboard.writeText(pre ? pre.textContent : ''); }catch(err){}
      flash(cc);
    }
  });

  /* ---- OpenAI SDK 代码 ---- */
  var SDK_CODE = {
    python: '<span class="k">import</span> os\n<span class="k">from</span> openai <span class="k">import</span> OpenAI\n\nclient = OpenAI(\n    base_url=<span class="s">"https://api.gemrouter.cn/v1"</span>,\n    api_key=os.environ[<span class="s">"GR_API_KEY"</span>],\n)\nstream = client.chat.completions.create(\n    model=<span class="s">"kimi-k3:exacto"</span>,  <span class="c"># Prioritize quality</span>\n    messages=[{<span class="k">"role"</span>: <span class="s">"user"</span>, <span class="k">"content"</span>: prompt}],\n    stream=<span class="k">True</span>,\n)\n<span class="k">for</span> chunk <span class="k">in</span> stream:\n    <span class="k">print</span>(chunk.choices[0].delta.content <span class="k">or</span> <span class="s">""</span>, end=<span class="s">""</span>)',
    node: '<span class="k">import</span> OpenAI <span class="k">from</span> <span class="s">"openai"</span>;\n\n<span class="k">const</span> client = <span class="k">new</span> OpenAI({\n  baseURL: <span class="s">"https://api.gemrouter.cn/v1"</span>,\n  apiKey: process.env.GR_API_KEY,\n});\n\n<span class="k">const</span> stream = <span class="k">await</span> client.chat.completions.create({\n  model: <span class="s">"kimi-k3:exacto"</span>, <span class="c">// Prioritize quality</span>\n  messages: [{ role: <span class="s">"user"</span>, content: prompt }],\n  stream: <span class="k">true</span>,\n});\n\n<span class="k">for await</span> (<span class="k">const</span> chunk <span class="k">of</span> stream) {\n  process.stdout.write(chunk.choices[0]?.delta?.content || <span class="s">""</span>);\n}'
  };
  var sdkPre = document.getElementById('sdkCode');
  function setSdk(k){ if(sdkPre) sdkPre.innerHTML = SDK_CODE[k] || SDK_CODE.python; }
  setSdk('python');
  var sch = document.getElementById('sdkCodeH');
  if(sch){
    sch.addEventListener('click', function(e){
      var b = e.target.closest('[data-sdk]'); if(!b) return;
      [].forEach.call(sch.querySelectorAll('[data-sdk]'), function(x){ x.classList.toggle('on', x === b); });
      setSdk(b.getAttribute('data-sdk'));
    });
  }
  var sCopy = document.getElementById('sdkCopy');
  if(sCopy){
    sCopy.addEventListener('click', function(){
      try{ navigator.clipboard.writeText(sdkPre ? sdkPre.textContent : ''); }catch(err){}
      flash(sCopy);
    });
  }

  /* ---- 分类模型数据 ---- */
  var QS_LOGO = {
    claude:'<svg viewBox="0 0 24 24" fill="#D97757"><path d="M12 2l1.6 5.2L18 4.3l-2.1 4.9L21 10l-5 1.6 3.1 4.2-5.2-1.4L14 20l-2-4.6L10 20l.1-5.6-5.2 1.4L8 11.6 3 10l5.1-.8L6 4.3l4.4 2.9z"/></svg>',
    openai:'<svg viewBox="0 0 24 24" fill="none" stroke="#E6EEF8" stroke-width="1.7"><path d="M12 3.5l7 4v9l-7 4-7-4v-9z"/><path d="M12 3.5v17M5 7.5l14 9M19 7.5l-14 9"/></svg>',
    gemini:'<svg viewBox="0 0 24 24"><defs><linearGradient id="gg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#4E8DF5"/><stop offset="1" stop-color="#9B72CF"/></linearGradient></defs><path fill="url(#gg)" d="M12 2c.6 5.4 4.6 9.4 10 10-5.4.6-9.4 4.6-10 10-.6-5.4-4.6-9.4-10-10 5.4-.6 9.4-4.6 10-10z"/></svg></svg>',
    grok:'<svg viewBox="0 0 24 24" fill="none" stroke="#E6EEF8" stroke-width="1.8" stroke-linecap="round"><path d="M4 20L20 4M6 4c4 2 8 6 10 12"/></svg>',
    deepseek:'<svg viewBox="0 0 24 24" fill="#5D8DF5"><path d="M12 3c3 2.5 6 3 8 3-.5 3-1.5 6-4 8 1 2 1.5 4.5 1 7-2.5-1-5-2.6-6.5-5-1.5 2.4-4 4-6.5 5-.5-2.5 0-5 1-7-2.5-2-3.5-5-4-8 2 0 5-.5 8-3z"/></svg>',
    kimi:'<svg viewBox="0 0 24 24"><path fill="#111" d="M3 4h4v6.5L13 4h5l-7 7.5L18.5 20h-5L8 13.5V20H3z"/><circle cx="20" cy="5" r="2" fill="#4E8DF5"/></svg>',
    glm:'<svg viewBox="0 0 24 24" fill="none" stroke="#E6EEF8" stroke-width="2" stroke-linejoin="round"><path d="M5 5h14L9 12h10L5 19"/></svg>',
    qwen:'<svg viewBox="0 0 24 24"><path fill="#8B5CF6" d="M12 2l2.3 5.3 5.7.4-4.4 3.7 1.5 5.6-5.1-3-5.1 3 1.5-5.6L4 7.7l5.7-.4z"/><path fill="#5D8DF5" d="M12 8l3 3-3 3-3-3z"/></svg>',
    recraft:'<svg viewBox="0 0 24 24" fill="none" stroke="#FF7A59" stroke-width="1.8"><circle cx="12" cy="12" r="8"/><path d="M12 4v16M4 12h16"/></svg>',
    seedream:'<svg viewBox="0 0 24 24" fill="none" stroke="#3DD6C1" stroke-width="1.8"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 15l3-4 2 2 3-4"/></svg>',
    elevenlabs:'<svg viewBox="0 0 24 24" fill="none" stroke="#E6EEF8" stroke-width="1.8" stroke-linecap="round"><path d="M4 12h2M9 8v8M13 5v14M17 9v6M20 11v2"/></svg>',
    suno:'<svg viewBox="0 0 24 24" fill="none" stroke="#F5C56B" stroke-width="1.8" stroke-linecap="round"><path d="M12 4v12M8 8v8M16 8v8M4 11v2M20 11v2"/></svg>',
    mistral:'<svg viewBox="0 0 24 24" fill="#FF7000"><path d="M4 4h3v12h3V4h3v12h3V4h3v16H4z"/></svg>',
    minimax:'<svg viewBox="0 0 24 24" fill="none" stroke="#E6EEF8" stroke-width="1.8" stroke-linecap="round"><path d="M5 18V7l7 8 7-8v11"/></svg>'
  };
  var QS_MODELS = {
    text: {label:'Text generation', items:[
      {n:'Claude', p:'Anthropic · 14 models', off:'62% off', logo:'claude'},
      {n:'ChatGPT', p:'OpenAI · 6 models', off:'45% off', logo:'openai'},
      {n:'Gemini', p:'Google · 5 models', off:'40% off', logo:'gemini'},
      {n:'Grok', p:'xAI · 4 models', off:'45% off', logo:'grok'},
      {n:'DeepSeek', p:'DeepSeek · 3 models', off:'45% off', logo:'deepseek'},
      {n:'Kimi', p:'Moonshot AI · 3 models', off:'47% off', logo:'kimi'},
      {n:'GLM', p:'Zhipu AI · 3 models', off:'60% off', logo:'glm'},
      {n:'Qwen', p:'Alibaba Cloud · 5 models', off:'45% off', logo:'qwen'},
      {n:'Mistral', p:'Mistral AI · 2 models', off:'30% off', logo:'mistral'}
    ]},
    vision: {label:'Image and vision', items:[
      {n:'Seedream', p:'ByteDance · 4 models', off:'50% off', logo:'seedream'},
      {n:'ChatGPT', p:'OpenAI · 6 models', off:'45% off', logo:'openai'},
      {n:'Gemini', p:'Google · 7 models', off:'40% off', logo:'gemini'},
      {n:'Qwen', p:'Alibaba Cloud · 6 models', off:'45% off', logo:'qwen'},
      {n:'Recraft', p:'Recraft · 4 models', off:'35% off', logo:'recraft'},
      {n:'Kling', p:'Kuaishou · 3 models', off:'40% off', logo:'minimax'},
      {n:'GLM', p:'Zhipu AI · 2 models', off:'60% off', logo:'glm'},
      {n:'Doubao', p:'ByteDance · 2 models', off:'30% off', logo:'seedream'}
    ]},
    voice: {label:'Voice and audio', items:[
      {n:'ElevenLabs', p:'ElevenLabs · 2 models', off:'35% off', logo:'elevenlabs'},
      {n:'Suno', p:'Suno · 2 models', off:'25% off', logo:'suno'},
      {n:'ChatGPT', p:'OpenAI · 2 models', off:'45% off', logo:'openai'}
    ]},
    code: {label:'Code generation', items:[
      {n:'Claude', p:'Anthropic · 3 models', off:'62% off', logo:'claude'},
      {n:'ChatGPT', p:'OpenAI · 3 models', off:'45% off', logo:'openai'},
      {n:'Qwen', p:'Alibaba Cloud · 2 models', off:'45% off', logo:'qwen'},
      {n:'DeepSeek', p:'DeepSeek · 2 models', off:'45% off', logo:'deepseek'}
    ]}
  };
  var QS_TOTAL = { text:45, vision:34, voice:6, code:10 };

  function qsRender(cat){
    var box = document.querySelector('[data-mdl="' + cat + '"]');
    if(!box) return;
    var grp = QS_MODELS[cat] || {items:[]}, list = grp.items, html = '';
    for(var i = 0; i < list.length; i++){
      var m = list[i];
      html += '<a class="fcard" href="#" data-to="#/market">'
        + '<span class="fl">' + (QS_LOGO[m.logo] || '') + '</span>'
        + '<span class="fi"><span class="fn">' + m.n + '</span><span class="fp" style="display:block">' + m.p + '</span></span>'
        + '<span class="fo">' + m.off + '</span>'
        + '</a>';
    }
    box.innerHTML = html;
    var cnt = document.querySelector('[data-mdlcount="' + cat + '"]');
    if(cnt) cnt.innerHTML = '<b>' + grp.label + '</b> <span>· ' + list.length + ' model families, ' + (QS_TOTAL[cat] || list.length) + ' models</span>';
  }

  function qsShow(k){
    var qt = document.getElementById('qsTabs'), body = document.getElementById('qsBody');
    if(qt) [].forEach.call(qt.querySelectorAll('[data-qs]'), function(x){ x.classList.toggle('on', x.getAttribute('data-qs') === k); });
    if(body) [].forEach.call(body.children, function(p){ p.hidden = p.getAttribute('data-pane') !== k; });
    if(k !== 'api' && k !== 'sdk') qsRender(k);
    if(window.HI18N && HI18N.refresh) HI18N.refresh();
  }
  var qt = document.getElementById('qsTabs');
  if(qt){
    qt.addEventListener('click', function(e){
      var b = e.target.closest('[data-qs]'); if(!b || b.classList.contains('on')) return;
      qsShow(b.getAttribute('data-qs'));
    });
  }

  var CC = {
    support:{fixed:6480, route:250},
    batch:{fixed:4320, route:180},
    long:{fixed:9840, route:390},
    code:{fixed:7560, route:320}
  };
  function money(n){ return '$' + n.toLocaleString('en-US'); }
  var ct = document.getElementById('ccTabs');
  if(ct){
    ct.addEventListener('click', function(e){
      var b = e.target.closest('[data-cc]'); if(!b) return;
      [].forEach.call(ct.querySelectorAll('[data-cc]'), function(x){ x.classList.toggle('on', x === b); });
      var d = CC[b.getAttribute('data-cc')] || CC.support;
      document.getElementById('fixedP').textContent = money(d.fixed);
      document.getElementById('routeP').textContent = money(d.route);
      document.getElementById('bar2').style.width = Math.max(2, d.route / d.fixed * 100) + '%';
    });
  }

  var LV = { light:{tokens:20, topup:60}, standard:{tokens:100, topup:300}, heavy:{tokens:400, topup:1200} };
  var UC = {
    support:{name:'Customer support', tk:'1.5K', ratio:'4:1'},
    content:{name:'Content generation', tk:'2.2K', ratio:'3:1'},
    coding:{name:'Coding assistant', tk:'6.0K', ratio:'5:1'},
    long:{name:'Long document analysis', tk:'24K', ratio:'9:1'},
    batch:{name:'Batch labeling', tk:'0.8K', ratio:'6:1'},
    agents:{name:'AI agents', tk:'4.5K', ratio:'4:1'},
    multi:{name:'Multimodal analysis', tk:'3.4K', ratio:'2:1'},
    search:{name:'Real-time search', tk:'1.1K', ratio:'7:1'}
  };
  var uc = 'support', lv = 'standard';
  function calc(){
    var L = LV[lv], U = UC[uc];
    var cost = Math.round(L.tokens * 2.5);
    var topup = L.topup, credit = Math.round(topup * 1.05), save = Math.round(cost * 0.28);
    var g = function(id){ return document.getElementById(id); };
    if(g('tuAmt')) g('tuAmt').textContent = '$' + topup.toLocaleString('en-US');
    if(g('btnAmt')) g('btnAmt').textContent = '$' + topup.toLocaleString('en-US');
    if(g('credit')) g('credit').textContent = '$' + credit.toLocaleString('en-US');
    if(g('mTokens')) g('mTokens').textContent = L.tokens + 'M';
    if(g('mCost')) g('mCost').textContent = '$' + cost.toLocaleString('en-US');
    if(g('mSave')) g('mSave').textContent = '$' + save.toLocaleString('en-US');
    if(g('remain')) g('remain').textContent = '$' + Math.max(0, credit - cost).toLocaleString('en-US');
    if(g('tuSub')) g('tuSub').textContent = U.name + ' · ' + (lv === 'light' ? 'Light' : lv === 'heavy' ? 'Heavy' : 'Standard') + ' usage';
    if(g('tuSub2')) g('tuSub2').textContent = 'About ' + U.tk + ' tokens per request · Input/output ratio ≈ ' + U.ratio;
    var ticks = document.querySelectorAll('#seg i');
    if(ticks.length){
      var pct = Math.min(1, credit ? cost / credit : 0);
      var n = Math.round(ticks.length * pct);
      [].forEach.call(ticks, function(t, i){ t.classList.toggle('on', i < n); });
    }
  }
  var ucc = document.getElementById('ucChips');
  if(ucc){
    ucc.addEventListener('click', function(e){
      var b = e.target.closest('[data-uc]'); if(!b) return;
      [].forEach.call(ucc.querySelectorAll('[data-uc]'), function(x){
        x.classList.toggle('on', x === b);
        var t = x.textContent.replace(/^✓\s*/, '');
        x.textContent = x === b ? ('✓ ' + t) : t;
      });
      uc = b.getAttribute('data-uc'); calc();
    });
  }
  var lvr = document.getElementById('lvRadios');
  if(lvr){
    lvr.addEventListener('click', function(e){
      var b = e.target.closest('[data-lv]'); if(!b) return;
      [].forEach.call(lvr.querySelectorAll('[data-lv]'), function(x){ x.classList.toggle('on', x === b); });
      lv = b.getAttribute('data-lv'); calc();
    });
  }
  calc();
  (function(){ var s = document.getElementById('seg'); if(s){ var buf = ''; for(var i = 0; i < 40; i++) buf += '<i></i>'; s.innerHTML = buf; } })();
  calc();

    /* ---------- 主视觉：粒子星云 + 模型名称星座（移植自 Gemrouter-Flow-v2） ---------- */
function GemFlow(canvas) {

  const TAU=2*Math.PI, W=1280, H=720, sin=Math.sin, cos=Math.cos;
  const tone = {light:false,background:null,tint:212,density:1,glow:1,links:1,bokeh:1};
  const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
  let base, pixels, scale, w, h;
  let invalid=true, moving=[], sprites={}, palette=[], seed;
  function rand() {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  function normal(){return (rand()+rand()+rand()+rand()-2)*1.73}
  const clamp=(x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x));
  const mix=(a,b,t)=>a+(b-a)*t;
  const fade=x=>clamp(x)*clamp(x)*(3-2*clamp(x));
  // Bound both pixel buffers even when the display has high DPR.
  function resize(px){
    const w=Math.round(clamp(px,480,1440)/16)*16;
    if(canvas.width!==w || canvas.height!==w*9/16){
      canvas.width=w; canvas.height=w*9/16; invalid=true;
    }
  }
  function configure(next){
    for(const k in tone) if(k in next && tone[k]!==next[k]) {
      tone[k]=next[k]; if(k!=='links'&&k!=='bokeh')invalid=true;
    }
  }
  // Each light is a focus, two radii, tilt in degrees, and intensity. These
  // elliptical lobes describe the wide optical haze independently of the dust.
  const lights=[[365.1,486.7,39.4,25.8,30.7,116.6],
  [346.1,200.4,70.6,13.1,5.6,93.2],
  [503.7,545.5,150.5,20.8,-11.3,78],
  [903.1,211.4,8.6,20.1,-50.4,94.5],
  [798.2,426.9,58.6,16.2,-33.1,101.6],
  [301.5,409.7,53.5,20.1,-105.3,80.8],
  [903.7,305.8,59.9,10.5,-54.8,84.9],
  [51.7,408.8,215,94.5,9.3,15.5],
  [423.2,373.8,61.1,116.3,-9.2,56.6],
  [951.7,231.1,63.2,68.5,69.4,67.2],
  [735.8,490.6,215,58.8,-26.1,44.6],
  [243.3,565.2,134.9,27.8,2.2,42.8],
  [202.5,205.1,81.6,15.2,-10.3,65.6],
  [636.5,418.4,130.2,34.8,-56,17.2],
  [468.8,390.2,71.4,6,-30.5,29.5],
  [611.6,238.4,168,34.5,-25.8,21.7],
  [468.1,194.2,37.5,23,-81.7,41],
  [1062.9,137,61.5,13.3,15.9,51.3],
  [386.8,274.4,91.8,30.4,-0.8,53],
  [-9.5,696.1,74.3,27.7,8,19.6],
  [28.6,261.3,78.1,15.2,-25.2,60.8],
  [446.8,507.6,51.7,14,-2.3,110.1],
  [944.4,112.2,143.5,18.1,-5.9,29.7],
  [50.6,525.1,11.2,73.7,-63.1,56.3],
  [420.4,667.9,188.5,18,-21.3,24.8],
  [1161.8,421,170.4,20,-15.7,11.7],
  [306.1,323.7,30.1,14.2,-68.7,98.9],
  [176.2,724,215,36.8,-15,20.6],
  [283.4,433.2,46,72,-18.2,89.6],
  [605.5,266.7,14.3,15.3,-50.1,85.3],
  [566.6,321.7,12.6,26.2,13.6,89.1],
  [543.3,260.8,9.2,16.9,6.1,85.4],
  [695.9,387.9,13.2,10.2,-43.7,73.3],
  [527.4,397.8,8.2,30.4,14.1,45.8],
  [607.5,368.2,16.8,14.6,-1.7,63.7],
  [918.5,250.5,10,23.8,11.3,90.8],
  [332.7,345.3,35.2,11.7,-60.3,89.9],
  [501.3,376.4,23.4,30.8,-12.3,42.9],
  [1132.9,280.4,42.8,12.4,-63.1,36.4],
  [400,236.3,43,15.2,12.6,99.3],
  [26.4,416.7,10.9,12.6,-14.1,38.5],
  [499.1,131.3,12.7,5.8,17.1,50.7],
  [438.6,98.8,9.2,9.7,-14.6,43.5],
  [859.8,188.9,40.7,13.4,3.5,65.6],
  [702.3,464.1,46.9,8.6,-20.7,84.7],
  [1055.3,362.1,60.7,8.9,-39,36.8],
  [-15.9,465.6,31.6,94.9,-53.7,50],
  [695.7,351.9,12.6,9.7,-42.2,63.5],
  [454,293.8,12.3,30.9,-26.4,53],
  [479,478.4,13.2,7.9,-52.9,44.7],
  [912.7,347.3,68.3,24.5,-44.5,72.6],
  [509.2,241.6,33.1,9.2,15.1,77.8],
  [453.2,431.8,9.7,9.3,-8.3,47.9],
  [709.5,447.2,15.7,10.3,19.6,43.8],
  [637.7,326.9,6.7,17,-19.6,53.6],
  [429.9,406.3,7.9,10.7,0.9,59.9],
  [668.7,261.3,11.7,8.8,-17.2,42.7],
  [1031.6,346.6,9,8.2,-13.3,40.9],
  [561,425.6,18,8,9.9,43.8],
  [173.8,535.9,32.2,7.2,14.5,33.2],
  [479.2,384,11.4,8.3,24.3,81.1],
  [379.6,313.2,26.4,9.9,-33.6,55.2],
  [462.6,348.1,48.3,12.2,21.1,57],
  [610.4,400.9,11.8,7.7,-39.9,48.6],
  [576.6,504.9,106.7,11.5,-9.9,91.1],
  [378.9,453.8,9.1,8.2,-9.9,41.2],
  [669.2,376.3,9.5,8.6,-8.9,58.6],
  [104.9,451.4,11.6,10.1,-24.2,29.6],
  [1130.1,186.6,19.2,44.5,-34.5,43.3],
  [544.8,154.8,21.9,9.7,1.1,21.3],
  [636.4,566.5,72.5,12.4,-29,29.1],
  [180,570.4,59.6,9,14,50.8],
  [265.3,286.6,14.5,5.8,-17.9,25.5],
  [661.8,213,6.4,5.1,-22.8,45.6],
  [467.8,184.3,9.3,7.6,-27.4,65.9],
  [431.4,214,23,9,-3.2,62.9],
  [511.6,320.8,9.9,12.4,-14.8,30.4],
  [595.5,255.9,6.6,6.1,-17.2,79.2],
  [133.6,359.2,8.4,7.2,-18.8,23.9],
  [468,213.5,6.7,6,-5.9,58.2],
  [193.8,373.3,9.5,7.9,-16.8,26.1],
  [164.2,480.6,8.4,11.8,-15.8,24.5],
  [625.7,467.2,37.1,6.7,-29.8,23.1],
  [600.7,197.9,15,11.2,-6.7,19.2],
  [-3.7,343,10.8,19.9,-16.7,19.3],
  [638.9,218.1,7.6,11.4,-17.6,27.1],
  [603.8,338.2,9.9,8.8,-13.1,23.7],
  [611.3,444.7,4.9,15.9,-15.3,30.5],
  [813.2,398.1,53.1,4.9,-35.9,48.9],
  [14.8,307.8,37.9,10.6,-35.7,23.5],
  [339.9,265.5,30,8,-49.1,70.7],
  [25,501.8,6,7.9,-16.3,27.9],
  [894.8,458.5,118.7,8.2,-26.4,18.9],
  [819.3,332.7,20,12.4,-20.7,13.2],
  [624.7,369.2,12.4,5.6,-3.9,45.5]];
  // Curves follow the actual direction of travel. Each stop defines
  // x, y, normal spread, radiance, defocus radius, local flow speed.
  const ribbons=[
    [[681,216,8,0,4,.56],[793,190,6,.24,3.4,.55],[856,188,4,.68,1.7,.5],
    [893,201,6,.96,.79,.42],[915,225,9,1.16,.68,.35],[919,258,12,1.04,.38,.41],
    [903,302,11,.99,.26,.63],[866,351,9,.92,.12,.78],[806,401,10,1.03,.16,.98],
    [733,445,12,1.1,.21,1.05],[644,484,12,1.15,.29,1.13],[548,508,11,1.16,.33,1.14],
    [462,514,12,1.18,.32,1.11],[382,499,14,1.22,.29,.85],[327,468,15,1.18,.18,.64],
    [298,424,17,1.22,.1,.51],[293,378,18,1.18,.13,.41],[307,319,14,.95,.15,.36],
    [341,261,10,.8,.3,.29],[395,221,9,.69,.86,.36],[466,197,13,.21,1.6,.38],[557,196,17,0,3,.48]],
    [[638,184,10,0,3,.44],[776,126,10,.29,3.2,.39],[914,107,8,.47,2,.37],
    [1024,121,8,.54,1.23,.33],[1101,152,9,.64,.71,.27],[1144,205,12,.54,.46,.38],
    [1145,263,12,.45,.36,.47],[1110,315,11,.51,1.1,.8],[1036,371,9,.43,2,1],
    [917,437,16,.5,2.1,1.28],[761,501,20,.43,3,1.39],[591,549,20,.52,3.8,1.35],
    [441,573,16,.58,3.3,1.23],[296,588,11,.8,2.25,1.19],[158,571,12,.81,1.5,1.1],
    [65,534,12,.92,.88,.96],[-9,477,14,.87,.68,.8],[-46,403,18,.59,.49,.55],
    [-26,324,18,.67,.74,.45],[41,251,15,.83,1.04,.46],[139,207,12,.83,1.41,.54],
    [250,192,12,.86,1.38,.62],[338,197,9,.81,.78,.63],[420,217,10,.68,.96,.62],[491,253,15,.15,2,.55],[554,292,20,0,2,.55]],
    [[1158,267,16,0,1,.92],[963,392,25,.2,2,1.2],[779,503,30,.5,2.7,1.35],
    [567,608,29,.53,3.8,1.5],[378,675,23,.51,4.4,1.5],[184,730,29,.39,5.1,1.3],[-15,787,19,0,5.6,1.2]],
    [[640,415,26,0,1,.8],[578,481,12,.11,.58,1],[475,497,5,.4,.37,.84],
    [394,469,5,.49,.42,.65],[333,421,6,.56,.61,.4],[318,379,9,.69,.78,.23],
    [341,334,11,.57,1.52,.26],[386,309,10,.68,2.9,.25],[447,295,17,.26,3.5,.28],[493,315,10,0,4,.28]],
    [[365,204,15,0,2,.5],[233,223,12,.45,1,.44],[118,298,7,.43,.4,.37],
    [71,404,4,.54,.18,.39],[110,503,5,.64,.19,.53],[238,548,5,.78,.45,.82],
    [394,566,6,.55,.65,1],[560,553,10,.1,1,1],[705,522,7,0,1,1]],
    [[841,99,22,0,4,.6],[1020,76,13,.4,3,.68],[1190,81,10,.55,2,.69],[1337,126,15,.46,1,.7]],
    [[962,11,24,0,1,.31],[1019,109,41,.48,.25,.35],[1024,198,54,.65,.17,.39],
    [987,283,57,.57,.38,.58],[941,354,51,.32,.91,.65],[818,442,32,0,1.4,.9]]
  ];
  // Catmull–Rom sampling with a travel-time lookup.
  function sample(list){
    let travel=0, table=[],prev;
    for(let i=0;i<list.length-1;i++) {
      const b=list[i],c=list[i+1],a=list[i-1]||b,d=list[i+2]||c;
      const n=Math.ceil(Math.hypot(b[0]-c[0],b[1]-c[1]));
      for(let j=0;j<n;j++){
        const t=j/n;
        const row=b.map((v,k)=>v+.5*t*(c[k]-a[k]+t*(2*a[k]-5*v+4*c[k]-d[k]+t*(3*(v-c[k])+d[k]-a[k]))));
        if(prev){
          let dx=row[0]-prev[0],dy=row[1]-prev[1],ds=Math.hypot(dx,dy)||1;
          travel+=ds/row[5]; prev[6]=-dy/ds;prev[7]=dx/ds;
        }
        row[8]=travel;table.push(row);prev=row;
      }
    }
    const path=[],count=Math.ceil(travel*1.7);
    for(let j=0,i=0;j<count;j++){
      const at=j/count*travel;
      while(i<table.length-3 && table[i+1][8]<at)i++;
      const p=table[i],q=table[i+1],s=(at-p[8])/(q[8]-p[8]);
      for(let k=0;k<8;k++)path.push(mix(p[k],q[k],s));
    }
    return {points:table.slice(0,-1),path:new Float32Array(path),travel,count};
  }
  const tracks=ribbons.map(sample);
  // Color transfer for radiance. Light mode keeps the air light while
  // giving the dust, links and pinpoints separate blue densities.
  function tint(rgb) {
    let [r,g,b]=rgb, lo=Math.min(...rgb),hi=Math.max(...rgb),span=hi-lo;
    if(!span || tone.tint===212)return rgb;
    let h=((hi===b?4+(r-g)/span:hi===g?2+(b-r)/span:(g-b)/span)+(tone.tint-212)/60+12)%6;
    return [5,3,1].map(k=>{let v=(h+k)%6;return Math.round(hi-span*clamp(Math.min(v,4-v)))});
  }
  function colors(){
    // Leave the neutral ground fixed, even while scrubbing the hue control.
    const ground=/^#[0-9a-f]{6}$/i.test(tone.background)
      ? tone.background.slice(1).match(/../g).map(v=>parseInt(v,16))
      : tone.light ? [245,247,250] : [12,12,14];
    // A steeper toe gives faint dust color. A soft shoulder keeps overlapping
    // ribbons in clear mid blues rather than pushing them into navy.
    const swatches=tone.light ?
      [[255,255,255],[252,254,255],[243,248,254],[231,241,252],[216,230,249],[199,217,244],[180,203,238],[160,188,231],[140,173,222]]:
      [[22,35,55],[40,65,102],[59,96,144],[83,128,181],[115,160,211],[153,192,232],[198,224,249],[239,250,255],[255,255,255]];
    const stops=[ground,...swatches.map(tint)];
    palette=Array.from({length:321},(_,j)=>{
      const i=Math.min(8,j>>5),v=clamp((j/32)-i);
      return stops[i].map((n,k)=>Math.round(mix(n,stops[i+1][k],v)));
    });
    function sprite(name,bright,day,profile) {
      const rgb=tint(tone.light?day:bright);
      const falloff=new Float32Array(256);
      for(let j=0,k=0;j<256;j++){
        const t=Math.sqrt(j/255);
        while(t>profile[k+2])k+=2;
        falloff[j]=mix(profile[k+1],profile[k+3],(t-profile[k])/(profile[k+2]-profile[k]));
      }
      sprites[name]=[rgb[0],rgb[1],rgb[2],falloff];
    }
    const soft=[0,1,.16,.91,.32,.61,.52,.25,.73,.058,1,0];
    const core=[0,1,.42,.98,.55,.86,.69,.43,.79,.16,1,0];
    const disc=[0,1,.58,.98,.73,.88,.86,.44,.97,.04,1,0];
    sprite('soft',[105,177,255],[66,152,253],soft);
    sprite('white',[238,249,255],[32,102,204],core);
    sprite('blue',[119,188,255],[62,143,243],core);
    sprite('warm',[250,224,203],[93,139,235],core);
    sprite('lens',[161,206,255],[83,157,248],disc);
    sprite('near',[141,191,253],[106,164,248],[0,.93,.48,.88,.62,.71,.75,.34,.87,.08,1,0]);
    sprite('flare',[171,212,255],[59,139,244],[0,1,.1,.7,.25,.38,.5,.16,.75,.04,1,0]);
  }
  // Build the scattered light and far-field particles once, at the output resolution.
  function bake() {
    invalid=false; colors();seed=729462;
    w=canvas.width; h=canvas.height; const z=scale=w/W;
    if(!base || base.width!==w || base.height!==h) {base=ctx.createImageData(w,h);pixels=ctx.createImageData(w,h);}
    const lum=new Float32Array(w*h), half=new Float32Array(640*360);
    for(const [x,y,rx,ry,degrees,energy] of lights) {
      // Weigh the outer arcs by their position, only while baking the haze.
      const edge=fade((Math.abs(x-610)-130)/245);
      const haze=tone.light ? .72+.55*edge : 1;
      const a=degrees*TAU/360, C=cos(a), S=sin(a);
      const dx=Math.hypot(rx*C,ry*S)*3.45,dy=Math.hypot(rx*S,ry*C)*3.45;
      const l=Math.max(0,(x-dx)>>1),r=Math.min(640,(x+dx+2)>>1);
      const top=Math.max(0,(y-dy)>>1),bottom=Math.min(360,(y+dy+2)>>1);
      for(let j=top;j<bottom;j++)for(let i=l;i<r;i++) {
        let u=i*2+1-x,v=j*2+1-y, X=(u*C+v*S)/rx,Y=(v*C-u*S)/ry;
        half[j*640+i]+=energy*haze*1.047*Math.exp(-.5*(X*X+Y*Y));
      }
    }
    for(let j=0;j<h;j++){
      const y=clamp((j+.5)*.5/z-.5,0,358.99), iy=y|0, fy=y-iy;
      for(let i=0;i<w;i++){
        const x=clamp((i+.5)*.5/z-.5,0,638.99),k=iy*640+(x|0),fx=x-(x|0);
        lum[j*w+i]=mix(mix(half[k],half[k+1],fx),mix(half[k+640],half[k+641],fx),fy);
      }
    }
    function grain(x,y,r,light,defocus=0){
      let u=x*z,v=y*z, rad=Math.max(.72,z*r);
      const x0=Math.max(0,(u-rad)|0),x1=Math.min(w,Math.ceil(u+rad));
      const y0=Math.max(0,(v-rad)|0),y1=Math.min(h,Math.ceil(v+rad)), inv=1/(rad*rad);
      light*=Math.min(1,z*r/.72);
      for(let j=y0;j<y1;j++)for(let i=x0;i<x1;i++){
        const a=i+.5-u,b=j+.5-v,d=(a*a+b*b)*inv;
        if(d<1)lum[j*w+i]+=light*(defocus?Math.min(1,(1-d)*1.65):(1-d)*(1-d));
      }
    }
    // A narrow highlight follows the inner edge of the dust. It tapers to
    // nothing at both ends of the open curve.
    const spine=tracks[0].points;
    const threads=[[-17,1.2,8],[-12,2.32,13],[0,4.75,7]];
    for(let j=0;j<spine.length;j++){
      const p=spine[j], taper=fade(j/172)*fade((spine.length-j)/178);
      for(const [o,width,weight] of threads){
        grain(p[0]+p[6]*o,p[1]+p[7]*o,width,weight*taper,0);
      }
    }
    for(let k=0;k<tracks.length;k++){
      const line=tracks[k].points, count=[26700,16200,3500,2300,3400,1100,4100][k]*tone.density;
      const strand=tone.light ? [1.09,1.83,1.3,1.12,1.6,1.65,1.53][k] : 1;
      for(let i=0;i<count;i++){
        const p=line[rand()*line.length|0], band=rand(), spike=rand();
        const offset=(band<.34 ? 0.26:band<.75?1.3:3.25)*normal()*p[2];
        const x=p[0]+p[6]*offset, y=p[1]+p[7]*offset;
        const blur=p[4]*(.5+rand())+Math.max(0,offset-6)*.012;
        const intensity=(k===0&&y>315?1.14:1)*p[3]*(.17+.83*spike**3)*(.64+rand()*.68);
        const r=(.61+rand()**2*1.15);
        grain(x,y,r+blur*1.33,intensity*strand*(k===0&&y<220?28:65)/(1+blur*2.5),blur>1.05);
      }
    }
    for(const [x,y,rx,ry,count,size,amount] of [
      [451,292,75,72,280,8,32],[490,341,136,70,160,10,37],[663,321,52,95,93,8,24],
      [538,152,72,52,39,8,34],[184,329,135,92,2650,1.4,42],
      [438,564,275,59,2220,5,27],[877,452,185,64,1820,4.9,27],
      [1165,196,110,82,3160,1.35,53],[993,116,96,49,1270,2.15,46],
      [286,620,229,69,540,6.2,21],[500,522,164,48,1970,1.23,61]
    ])for(let i=0;i<count*tone.density;i++){
      const u=normal(),v=normal(),d=u*u+v*v;
      const radius=size*(.46+rand()**2*1.07);
      grain(x+rx*u,y+ry*v,radius,amount*(tone.light?(x>800||x<300?1.18:.85):1)*(.19+rand()**3*1.19)/(1+d*.28),size>2);
    }
    const rgba=base.data;
    const gain=tone.glow;
    for(let i=0,k=0;i<lum.length;i++,k+=4){
      const value=lum[i], exposure=value+Math.min(value*.067,12)*(rand()-.5);
      const rgb=palette[Math.min(320,Math.round(exposure*gain))];
      rgba[k]=rgb[0];rgba[k+1]=rgb[1];rgba[k+2]=rgb[2];
      if(tone.light){
        const d=Math.max(0,value*gain);
        rgba[k+3]=Math.round(255*(1-Math.exp(-d/34)));
      } else {
        rgba[k+3]=255;
      }
    }

    seed=97531;moving=[];
    const perf=w<900 ? 0.72:1;
    for(let k=0;k<tracks.length;k++){
      const n=Math.round([1440,520,116,105,106,51,162][k]*tone.density*perf);
      const track=tracks[k];
      for(let i=0;i<n;i++){
        const power=rand(),big=power>.958,s=rand();
        const radius=big?2.8+rand()*3.3:1.02+rand()**2*1.23;
        const wide=rand();
        moving.push({track,start:rand(),speed:(.77+rand()*.46)*111/track.travel,depth : 0.62+rand()*.85,
          spread:normal()*(wide<.24 ? 0.25:wide<.69?1.15:3.4),radius,
          sprite:s<.082?'warm':s<.4?'blue':'white',strong:big,
          alpha:(big ? 0.39 : 0.13)+rand()**2*.59,phase:TAU*rand(),freq:2+rand()*6});
      }
    }
  }
  // Blend in the reusable pixel buffer. The falloff table avoids gradients
  // and temporary canvases for each of the moving dust motes.
  function dot(type,x,y,r,alpha){
    if(alpha<.005 || x>W+r || y>H+r || x< -r || y< -r)return;
    const sprite=sprites[type], red=sprite[0],green=sprite[1],blue=sprite[2],lut=sprite[3];
    const u=x*scale-.5,v=y*scale-.5,rad=Math.max(.8,r*scale);
    const x0=Math.max(0,Math.ceil(u-rad)),x1=Math.min(w-1,Math.floor(u+rad));
    const y0=Math.max(0,Math.ceil(v-rad)),y1=Math.min(h-1,Math.floor(v+rad));
    const inv=255/(rad*rad), data=pixels.data;
    const light=tone.light;
    alpha=clamp(alpha);
    for(let j=y0;j<=y1;j++){
      let d=(j-v)*(j-v)*inv;
      for(let i=x0,k=(j*w+x0)*4;i<=x1;i++,k+=4) {
        const dr=d+(i-u)*(i-u)*inv;
        if(dr>=255)continue;
        const val=alpha*lut[dr|0];
        if(light){
          data[k]+=(red-data[k])*val;
          data[k+1]+=(green-data[k+1])*val;
          data[k+2]+=(blue-data[k+2])*val;
          const na=data[k+3]+(255-data[k+3])*val;
          data[k+3]=na>255?255:na;
        }else{
          data[k]+=red*val;data[k+1]+=green*val;data[k+2]+=blue*val;
        }
      }
    }
  }
  function sparkle(t) {
    const shine=tone.glow*(tone.light ? 0.72:1);
    for(let i=0;i<glints.length;i++){
      const [x,y,r,w]=glints[i],u=sin(2.2*t+i*2.849);
      const a=(.63+u*.34)*shine, near=w===1?'warm':w===2?'lens':'white';
      dot('soft',x,y,4.3*r,a*.32);
      dot(near,x,y,r,a);
    }
  }
  const glints=[
    [502,542,4],[450,545,3.3,1],[487,540,3],[603,536,5],[621,522,4,1],[637,540,4,2],
    [650,554,6,2],[679,483,3.8],[864,464,6,1],[839,440,4.1,2],[822,446,2.9],[940,357,3.6],
    [497,588,5.9],[390,645,7,2],[746,486,3.2],[703,501,2.6],[705,517,2.7],
    [344,537,3.7],[418,552,4.1,1],[331,555,3.2],[386,548,2.6],[723,482,3.2],
    [938,265,2.8],[1007,232,3.1],[954,225,2.1],[914,317,2.5],[1120,137,3,2],
    [444,394,2.9],[390,366,2.1],[303,336,3.1],[350,172,2.65],[212,164,3.5,1]];
  function flow(t){
    const gain=tone.glow*(tone.light?1.16:1);
    for(const p of moving){
      const {path,count}=p.track;
      const f=((p.start+t*p.speed)%1)*count;
      const i=(f|0)*8,d=f-(f|0),j=i===path.length-8?i:i+8;
      const o=p.spread*path[i+2]+1.3*sin(t*1.94+p.phase);
      const x=mix(path[i],path[j],d)+o*path[i+6], y=mix(path[i+1],path[j+1],d)+o*path[i+7];
      const blur=path[i+4]*p.depth+Math.max(0,o-12)*.016;
      const upper=tone.light ? .77+.15*fade((y-150)/135) : (y<221 ? 0.49 : 0.89);
      const energy=gain*upper*p.alpha*path[i+3]*(.7+.3*sin(t*p.freq+p.phase))/(1+blur*.68);
      const r=p.radius+blur*1.34;
      if(p.strong)dot('soft',x,y,r*3.5,energy*.38);
      dot(blur>1.15?'lens':p.sprite,x,y,r,energy);
    }
  }
  // Points digitised on the original plane. [x,y,radius,defocus,energy].
  // The first seven points are shared with the HTML captions.
  const nodes=[
    [440,94,5.2,1.6,1],[686,190,3.55,0,1],[814,334,3.3,0,.96],[1032,348,4.15,0,1],
    [614,458,2.7,0,.98],[488,474,3.7,.12,1],[696,348,4,1.7,1],
    [215,202,4,.94,1],[257,287,4,0,1],[196,372,3.1,0,1], // 7
    [134,359,3.5,0,.97],[26,415,4,0,1],[106,451,3.5,0,.96],[165,477,3.5,0,1],
    [175,539,4,0,.97],[274,512,2.5,0,.94],[275,546,2.1,0,.82],[312,376,3.2,.1,.98],
    [373,454,3.2,0,1],[385,459,3.7,.05,1],[431,409,4.3,0,1], //20
    [493,386,2.85,.04,1],[528,407,3.2,.16,.97],[505,369,3.6,.44,1],
    [558,342,2.85,0,1],[608,374,3.4,.15,1],[662,380,3.2,0,1],[691,396,3.2,.3,.95],
    [704,389,3.1,.18,.9],[783,401,2.5,0,1],[826,392,1.95,0,.9], //30
    [907,263,3.2,0,.98],[717,261,4.2,1.37,.87],[625,269,3.3,0,1],[604,262,4.3,.72,.92],
    [598,252,4.6,1.22,.86],[545,271,3.9,.36,1],[536,267,3.5,.4,.94],[544,253,3.25,.25,1],
    [514,242,3.5,.14,1],[490,242,2.8,0,.99], //40
    [418,211,3.7,0,1],[398,250,3.4,0,1],[378,269,2.6,0,1],[368,221,3.4,.38,.96],
    [289,179,4,.43,.95],[470,177,4.4,1.15,1],[534,157,3.8,1,.99],[540,95,4.6,1.9,.32],
    [621,197,4.15,1.23,.83],[673,135,5,2.07,.53], //50
    [565,317,4.85,1.62,.67],[559,326,4.1,1,.95],[638,321,5.5,1.8,.9],[642,344,4.65,1.52,.87],
    [635,219,4.1,1.75,.66],[667,265,5.9,2.6,.49],[749,310,3.1,1.19,.73],[801,286,3.1,.8,.46],
    [410,327,5.6,2.4,.41],[396,318,5.9,2,.62], //60
    [461,300,6.7,2.7,.53],[453,279,5,2.85,.52],[465,214,6.5,2.13,.63],[479,385,5.6,1.65,.85],
    [406,435,2.3,.65,.54],[481,364,3.4,1.27,.54],[465,362,7,3.9,.46],
    [1030,306,3,0,.82],[364,119,6,3,.23],[493,130,7,4,.32],[511,137,6,3.5,.36],
    [575,159,6.3,3,.26],[954,160,1.5,0,.51],[799,197,2.9,1.1,.34],[710,451,4.2,1,.73],
    [589,486,4.45,1.15,.94],[414,519,2.85,.74,.91],[229,392,1.43,.15,.62],[286,347,2.0,.06,.8],
    [349,470,1.6,.2,.61],[45,182,3,1.86,.27],[5,182,3.7,2.2,.28],[41,217,3,1,.38],
    [173,227,3.4,1.1,.48],[130,232,2.9,.57,.36],[284,76,6.5,3,.19],[829,229,1.64,.24,.62]
  ];
  // Isolated polygon fans, kept separate for near, mid and far focus.
  const wiring=[
    [.72,.93,[[7,8,9,10,11],[9,13,12,10],[13,14,12,11],[14,15,16],[9,17,18,20,21,5,19,20,17,43,42,41,40,39,37,36,24,23,21,22,24,25,26,27,4,26],[5,20,23],[20,24],[22,4],[24,33,1],[38,36,33,38,24],[39,38,34,33],[37,40,42],[1,49],[26,28,29,2,31,3,68],[29,30,2],[2,6,26],[28,6],[31,87]]],
    [.60,.54,[[7,45,41,44,8,17,12,9],[15,13],[8,43,44,17],[14,18,5],[17,19],[18,19,21],[20,43],[23,22],[28,27,29,75,26],[4,75,28],[25,4],[5,76,4],[3,30],[31,58,87],[2,57,32,58],[1,32,33,53,6],[33,35,49,47,46,41],[21,64,24,52,36],[8,42,44],[40,46,39],[38,35,34],[27,6],[53,54,26],[20,60,17],[41,39],[7,44],[11,81,7],[9,84,7],[78,14,16],[2,75],[47,39]]],
    [1.22,.26,[[45,7,11],[10,83,84],[13,17,15,19],[16,77,5,22,23],[59,43,62,41,63,47,49,55,1],[6,32,56,24,54,33,51,23,25,27],[25,53,32],[61,23,66,20,59,67,43],[67,5,23],[0,45],[1,58,57,6],[31,68,3,2],[74,31],[3,29],[28,2],[10,8,41,0,47],[52,25],[48,46],[73,31]]],
    [3.85,.18,[[44,0,46,47,48,0],[47,35,33,56,1],[0,69,41,46,63,60,61,62],[50,49,33],[20,64,23,51,35],[51,25,4],[33,54,6,32],[40,36,24],[52,34,47],[7,8],[26,4],[6,4],[53,28],[22,23]]]
  ];
  const phase=[.08,.53,.24,.76,.39,.91,.64];
  const offsets=[[.55,.21],[.03,-.29],[-3.6,5.2],[-13,8.6],[-4.4,5],[-4.6,-1.1],[-7.1,3.9]];
  const pos=nodes.map(p=>p.slice(0,2));
  const cycle=301/60;
  function lineStyle(alpha,width){
    ctx.globalAlpha=clamp(alpha);ctx.lineWidth=width;
    ctx.strokeStyle=tone.light?ink:ice;
  }
  let ink,ice;
  function mesh(t,lines){
    const p=t/cycle%1,f=p*TAU;
    if (!lines) {
      ink='rgb('+tint([40,105,203])+')';ice='rgb('+tint([189,221,255])+')';
      for(let i=0;i<nodes.length;i++){
        let [x,y]=nodes[i], q=i*2.37;
        if(i<7){
          let drift=.5-.5*cos(f-.18*sin(f));
          x+=drift*offsets[i][0];y+=drift*offsets[i][1];
        } else {
          const z=nodes[i][3],dx=clamp((x-500)/490);
          x+=(-9*dx+(.32+z*.54)*sin(f+q))*(.5-.5*cos(f));
          y+=(6*dx+(.65+z*.78)*sin(f+q+.8))*(.5-.5*cos(f));
        }
        pos[i][0]=x;pos[i][1]=y;
      }
    }
    const gain=tone.links*tone.glow;
    if(!gain)return;
    if (lines) {
      for(const [width,a,groups] of wiring){
        ctx.beginPath();
        for(const chain of groups){
          let i=chain[0];ctx.moveTo(pos[i][0],pos[i][1]);
          for(let j=1;j<chain.length;j++){
            i=chain[j];ctx.lineTo(pos[i][0],pos[i][1]);
          }
        }
        if(width>1.1 || width<.8){
          lineStyle(gain*a*(width>1.1 ? 0.12 : 0.045),width*3.25);ctx.stroke();
        }
        lineStyle(gain*a*(tone.light ? 0.44 : 0.675)*(width>1.1 ? 0.44:1),width);ctx.stroke();
      }
      return;
    }
    for(let i=0;i<nodes.length;i++){
      let [x,y]=pos[i],r=nodes[i][2],blur=nodes[i][3];
      const v=.825+.12*sin(i*3.7+2*f)+.125*cos(i*.83-3*f);
      const energy=gain*nodes[i][4]*v*(blur>1.85 ? 0.64 : 0.9);
      r*=.94+.13*v;
      dot('soft',x,y,6*r+blur,energy*(tone.light ? 0.19 : 0.226));
      dot('flare',x,y,3.1*r+blur,energy*(tone.light ? 0.17 : 0.26));
      dot(blur>1.1?'near':'white',x,y,r*1.34+blur*.45,energy*(blur>1.6 ? 0.81:1.31));
      if(blur<1.4 && !tone.light)dot('white',x,y,r*1.3,energy*.34);
    }
  }
  function foreground(t,lines) {
    const gain=tone.glow*tone.bokeh, day=tone.light;
    if(gain===0)return;
    const p=t/cycle%1;
    // Near plane, deliberately out of focus. Highlights travel on a tilted arc.
    for(let k=0;k<2;k++){
      const s=(p+k*.5+.282)%1;
      const x=1408-950*s, y=295+432*s+101*s*s;
      const x2=x-70+30*(s-.3), y2=y+124+77*(s-.3);
      const a=gain*fade(s/.16)*fade((.81-s)/.19);
      if (lines) {
        ctx.beginPath();ctx.moveTo(1334,y-66);ctx.lineTo(x,y);ctx.lineTo(x2,y2);
        ctx.lineTo(x-172,y2-78);ctx.moveTo(x,y);ctx.lineTo(x-126,y-78);
        lineStyle(.021*a*tone.links,11);ctx.stroke();lineStyle(.04*a*tone.links,4);ctx.stroke();
        continue;
      }
      for(let m=0;m<2;m++){
        const xx=m?x2:x,yy=m?y2:y,r=(12+m*3)*(.83+s*.7);
        dot('soft',xx,yy,r*3.6,.24*a);
        dot('near',xx,yy,r*1.08,(day ? 0.63 : 0.94)*a);
      }
    }
    const ft=t%cycle;
    if (!lines) {
      for(const [start,x,y,vx,vy,ax,ay,rad,life] of [
        [.05,1444,304,-310,168,-39,23,45,2.02],
        [.65,1110,-95,-155,140,-30,34,43,2.72],
        [.49,689,501,-535,90,18,29,39,1.64],
        [1.18,913,653,-188,128,-24,16,112,1.03]
      ]){
        const u=ft-start;if(u<0||u>life)continue;
        const x1=x+vx*u+ax*u*u,y1=y+vy*u+ay*u*u;
        const a=gain*fade(u/.36)*fade((life-u)/.48)*(day ? 0.48 : 0.74);
        const r=rad*(.82+.19*u);
        dot('soft',x1,y1,r*1.42,.24*a);dot('near',x1,y1,r,a);
      }
      return;
    }
    // A pair of soft concentric ripples in the hollow, twice per cycle.
    for(let i=0;i<3;i++){
      const u=(ft%(cycle/2)-.76-i*.105)/.86;
      if(u<=0||u>=1)continue;
      const a=gain*sin(u*Math.PI)*(1-u)*.52;
      ctx.beginPath();ctx.arc(562,410,7+64*u,0,TAU);
      for(let k=3;k>=1;k--){lineStyle(a/k*(day ? 0.56 : 0.94),3.1*k);ctx.stroke()}
    }
  }
  function anchors(){return pos;}
  function draw(t){
    if(invalid)bake();
    pixels.data.set(base.data);
    mesh(t,false);flow(t);sparkle(t);foreground(t,false);
    ctx.setTransform(1,0,0,1,0,0);
    ctx.putImageData(pixels,0,0);
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.globalCompositeOperation=tone.light?'source-over':'lighter';
    mesh(t,true);foreground(t,true);
    ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  }
  function destroy(){
    canvas.width=canvas.height=1; pixels=base=null;
    moving.length=0; sprites={};invalid=true;
  }
  return {resize,configure,draw,destroy,anchors,phase,cycle};
  }

  (function(){
    var cv = document.getElementById('gem-field'), svg = document.getElementById('gem-labels');
    if(!cv || !cv.getContext || !svg) return;
    var NS = 'http://www.w3.org/2000/svg';
    var field = GemFlow(cv);
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* 深/浅皮肤：canvas 走明暗两套渲染，浅色不再用反相滤镜 */
    function syncTone(){
      var l = document.documentElement.getAttribute('data-skin') === 'light';
      field.configure({light:l});
    }
    syncTone();
    window.addEventListener('message', function(e){
      var d = e.data || {};
      if(d.gr === 'skin'){ setTimeout(syncTone, 0); }
    });
    try{ if(localStorage.getItem('gr-skin') === 'light') field.configure({light:true}); }catch(e){}
    setTimeout(syncTone, 260);

    /* 默认模型（HTML 内置展示口径），平台已配置模型时优先使用平台配置 */
    var FALLBACK = ['GPT-5 mini','Claude Sonnet 4.5','Gemini 2.0 Flash','DeepSeek V3.1','Kimi K2','Qwen3 Max','Grok'];

    function pick(v){
      if(!v) return [];
      var arr = [];
      if(Object.prototype.toString.call(v) === '[object Array]') arr = v;
      else if(typeof v === 'object'){
        if(v.models && v.models.length) arr = v.models;
        else if(v.list && v.list.length) arr = v.list;
        else if(v.items && v.items.length) arr = v.items;
        else if(v.data && v.data.length) arr = v.data;
      }
      return arr.map(function(m){
        if(typeof m === 'string') return m;
        if(!m) return '';
        return m.display_name || m.displayName || m.name || m.model || m.model_id || m.id || '';
      });
    }

    function platformModels(){
      var out = [];
      /* 1) 平台注入的全局变量 */
      try{ out = pick(window.GEMROUTER_MODELS || window.GR_MODELS || window.gemModels); }catch(e){}
      /* 2) 宿主页面写入的 data 属性 */
      if(!out.length){
        try{
          var d = document.documentElement.getAttribute('data-models');
          if(d) out = pick(JSON.parse(d));
        }catch(e){}
      }
      /* 3) 平台配置落盘（控制台/管理端保存的模型清单） */
      if(!out.length){
        var keys = ['gemrouter.models','gemrouter.models.v1','gr_models','gemrouterModelConfig','gemrouter.catalog'];
        for(var i = 0; i < keys.length && !out.length; i++){
          try{
            var raw = localStorage.getItem(keys[i]);
            if(raw) out = pick(JSON.parse(raw));
          }catch(e){}
        }
      }
      out = out.filter(function(x){ return typeof x === 'string' && x.replace(/\s+/g,''); })
               .map(function(x){ return x.replace(/\s+/g,' ').trim(); });
      return out;
    }

    var names = platformModels();
    if(!names.length) names = FALLBACK.slice();
    names = names.slice(0, 7);

    var labels = names.map(function(name){
      var g = document.createElementNS(NS,'g');
      g.setAttribute('class','jm-model'); g.setAttribute('opacity','0');
      var aura = document.createElementNS(NS,'circle');
      aura.setAttribute('r','13'); aura.setAttribute('fill','url(#gemLabelGlow)'); aura.setAttribute('class','model-aura');
      var halo = document.createElementNS(NS,'circle'); halo.setAttribute('r','4'); halo.setAttribute('class','model-halo');
      var core = document.createElementNS(NS,'circle'); core.setAttribute('r','1.5'); core.setAttribute('class','model-core');
      var cap = document.createElementNS(NS,'g'); cap.setAttribute('class','model-caption');
      var guide = document.createElementNS(NS,'path'); guide.setAttribute('class','model-guide');
      var text = document.createElementNS(NS,'text'); text.setAttribute('class','model-text'); text.textContent = name;
      cap.appendChild(guide); cap.appendChild(text);
      g.appendChild(aura); g.appendChild(halo); g.appendChild(core); g.appendChild(cap);
      svg.appendChild(g);
      return {group:g, caption:cap, aura:aura, halo:halo, core:core, text:text, guide:guide, side:0, vert:0};
    });

    /* 标签方位：首次出现时按所在半区定一次，避免逐帧翻转跳动 */
    function place(l, x, y){
      if(!l.side){
        l.side = x > 300 ? 1 : -1;
        if(x < 210) l.side = 1;          /* 左半区靠近标题的一侧，文字朝右，避开 H1 */
        l.vert = y < 165 ? -1 : 1;
        var sx = l.side * 11, sy = l.vert * 7, hx = l.side * 23;
        l.guide.setAttribute('d','M0 0 L' + sx + ' ' + sy + ' H' + hx);
        l.text.setAttribute('x', l.side * 26);
        l.text.setAttribute('y', l.vert * 10 + 3.4);
        l.text.setAttribute('text-anchor', l.side > 0 ? 'start' : 'end');
      }
      l.group.setAttribute('transform','translate(' + x.toFixed(2) + ' ' + y.toFixed(2) + ')');
    }

    var elapsed = 0, last = null, raf = 0, visible = true, dirty = true;
    var cycle = field.cycle || 5, phase = field.phase || [];

    function writeCaptions(){
      var a = field.anchors() || [];
      var p = elapsed / cycle;
      for(var i = 0; i < labels.length; i++){
        var xy = a[i]; if(!xy) continue;
        var l = labels[i];
        var u = .5 + .5 * Math.sin((p + (phase[i] || 0)) * Math.PI * 2);
        var b = u * u * (3 - 2 * u);
        var x = xy[0] / 2, y = xy[1] / 2;
        place(l, x, y);
        l.group.setAttribute('opacity', (.18 + .8 * b).toFixed(3));
        l.caption.setAttribute('transform','scale(' + (.86 + .22 * b).toFixed(3) + ')');
        l.aura.setAttribute('r', (8 + 9 * b).toFixed(2));
        l.halo.setAttribute('r', (3.4 + 2.6 * b).toFixed(2));
        l.core.setAttribute('r', (1.1 + 1.1 * b).toFixed(2));
      }
    }

    function tick(now){
      raf = 0;
      if(!visible || document.hidden) return;
      if(last !== null && !reduce) elapsed += Math.min(.1, Math.max(0, (now - last) * .001));
      last = now;
      field.draw(elapsed);
      writeCaptions();
      dirty = false;
      queue();
    }
    function queue(){
      if(!raf && visible && !document.hidden && (!reduce || dirty)) raf = requestAnimationFrame(tick);
    }

    function layout(){
      var ratio = Math.min(window.devicePixelRatio || 1, 2);
      field.resize(Math.min(1440, Math.max(480, cv.clientWidth * ratio)));
      dirty = true; queue();
    }

    layout();
    field.draw(0); writeCaptions();

    var rt = null;
    window.addEventListener('resize', function(){
      clearTimeout(rt);
      rt = setTimeout(layout, 160);
    });
    document.addEventListener('visibilitychange', function(){ if(!document.hidden){ last = null; dirty = true; queue(); } });
    if('IntersectionObserver' in window){
      new IntersectionObserver(function(en){
        visible = en[0].isIntersecting;
        if(visible){ last = null; dirty = true; queue(); }
      }).observe(cv);
    }
  })();

  post({gr:'ready'});
})();



(function(){
  var RULES = [
  [new RegExp("^One gateway,\\s*$"), "\u4e00\u4e2a\u7f51\u5173\uff0c"],
  [new RegExp("^all models$"), "\u5168\u90e8\u6a21\u578b"],
  [new RegExp("^Your AI service,\\s*$"), "\u8ba9 AI \u670d\u52a1\uff0c"],
  [new RegExp("^from the first request$"), "\u4ece\u7b2c\u4e00\u4e2a\u8bf7\u6c42\u5f00\u59cb"],
  [new RegExp("^One request,\\s*$"), "\u4e00\u6b21\u8bf7\u6c42\uff0c"],
  [new RegExp("^five decisions$"), "\u4e94\u4e2a\u51b3\u7b56"],
  [new RegExp("^Lower costs for$"), "\u540c\u7b49\u8d1f\u8f7d\uff0c"],
  [new RegExp("^the same workload$"), "\u66f4\u4f4e\u6210\u672c"],
  [new RegExp("^Compliance starts at$"), "\u5408\u89c4\u59cb\u4e8e"],
  [new RegExp("^the gateway$"), "\u7f51\u5173"],
  [new RegExp("^Estimate your$"), "\u4f30\u7b97\u4f60\u7684"],
  [new RegExp("^AI budget$"), "AI \u9884\u7b97"],
  [new RegExp("^Build on the same$"), "\u6784\u5efa\u4e8e\u540c\u4e00\u4e2a"],
  [new RegExp("^AI gateway$"), "AI \u7f51\u5173"],
  [new RegExp("^Go live in$"), "\u4e94\u6b65"],
  [new RegExp("^five steps$"), "\u4e0a\u7ebf"],
  [new RegExp("^Multi-node failover$"), "\u591a\u8282\u70b9\u6545\u969c\u8f6c\u79fb"],
  [new RegExp("^Install the SDK and set your key$"), "\u5b89\u88c5 SDK \u5e76\u8bbe\u7f6e\u5bc6\u94a5"],
  [new RegExp("^Models$"), "\u6a21\u578b\u5e7f\u573a"],
  [new RegExp("^Model directory$"), "\u6a21\u578b\u5e7f\u573a"],
  [new RegExp("^Playground$"), "\u5728\u7ebf\u4f53\u9a8c"],
  [new RegExp("^Docs$"), "\u6587\u6863"],
  [new RegExp("^Contact$"), "\u8054\u7cfb\u6211\u4eec"],
  [new RegExp("^Console$"), "\u63a7\u5236\u53f0"],
  [new RegExp("^Pricing$"), "\u5b9a\u4ef7"],
  [new RegExp("^Sign in$"), "\u767b\u5f55"],
  [new RegExp("^Log in$"), "\u767b\u5f55"],
  [new RegExp("^Request a free trial$"), "\u7533\u8bf7\u514d\u8d39\u8bd5\u7528"],
  [new RegExp("^Shantou Digital Industry Bureau$"), "\u6c55\u5934\u6570\u5b57\u7ecf\u6d4e\u5c40"],
  [new RegExp("^\u2192 Pilot enterprise$"), "\u2192 \u8bd5\u70b9\u4f01\u4e1a"],
  [new RegExp("^One API gateway$"), "\u4e00\u4e2a API \u7f51\u5173"],
  [new RegExp("^for enterprise AI$"), "\u4e3a\u4f01\u4e1a\u7ea7 AI \u800c\u751f"],
  [new RegExp("^Transform the way your business works"), "\u7edf\u4e00 AI \u63a5\u5165\u3001\u667a\u80fd\u8def\u7531\uff0c\u4ee5\u53ca\u53ef\u5d4c\u5165\u73b0\u6709\u5de5\u4f5c\u6d41\u7684\u5de5\u5177\uff0c\u6539\u53d8\u4f01\u4e1a\u7684\u8fd0\u8f6c\u65b9\u5f0f\u3002"],
  [new RegExp("^Try the console$"), "\u8bd5\u7528\u63a7\u5236\u53f0"],
  [new RegExp("^route \u00b7 balance \u00b7 observe$"), "\u8def\u7531 \u00b7 \u5747\u8861 \u00b7 \u53ef\u89c2\u6d4b"],
  [new RegExp("^Global frontier models$"), "\u5168\u7403\u524d\u6cbf\u6a21\u578b"],
  [new RegExp("^Multi-model failover$"), "\u591a\u6a21\u578b\u6545\u969c\u8f6c\u79fb"],
  [new RegExp("^API keys and quotas$"), "API \u5bc6\u94a5\u4e0e\u914d\u989d"],
  [new RegExp("^Embedded engineers$"), "\u9a7b\u573a\u5de5\u7a0b\u5e08"],
  [new RegExp("^Dedicated support$"), "\u4e13\u5c5e\u652f\u6301"],
  [new RegExp("^Routing$"), "\u8def\u7531"],
  [new RegExp("^Ecosystem$"), "\u751f\u6001"],
  [new RegExp("^Support$"), "\u652f\u6301"],
  [new RegExp("^Quick start$"), "\u5feb\u901f\u5f00\u59cb"],
  [new RegExp("^One gateway, all models$"), "\u4e00\u4e2a\u7f51\u5173\uff0c\u63a5\u5165\u5168\u90e8\u6a21\u578b"],
  [new RegExp("^Use Claude, ChatGPT, Gemini, Grok, DeepSeek, Kimi, GLM and Qwen"), "\u4e00\u4e2a Base URL\u3001\u4e00\u4e2a API Key\u3001\u4e00\u5f20\u8d26\u5355\uff0c\u5373\u53ef\u8c03\u7528 Claude\u3001ChatGPT\u3001Gemini\u3001Grok\u3001DeepSeek\u3001Kimi\u3001GLM \u4e0e Qwen\u3002"],
  [new RegExp("^OpenAI SDK$"), "OpenAI SDK"],
  [new RegExp("^Full model directory \u2192$"), "\u5b8c\u6574\u6a21\u578b\u76ee\u5f55 \u2192"],
  [new RegExp("^STEP 01$"), "\u7b2c\u4e00\u6b65"],
  [new RegExp("^STEP 02$"), "\u7b2c\u4e8c\u6b65"],
  [new RegExp("^Create your API key$"), "\u521b\u5efa API \u5bc6\u94a5"],
  [new RegExp("^API key$"), "API \u5bc6\u94a5"],
  [new RegExp("^Create and rotate keys in"), "\u5728\u63a7\u5236\u53f0\u7684 API \u5bc6\u94a5\u9875\u521b\u5efa\u4e0e\u8f6e\u6362\u5bc6\u94a5"],
  [new RegExp("^Send your first request$"), "\u53d1\u9001\u7b2c\u4e00\u4e2a\u8bf7\u6c42"],
  [new RegExp("^Platform capabilities$"), "\u5e73\u53f0\u80fd\u529b"],
  [new RegExp("^Your AI service, from the first request$"), "\u4ece\u7b2c\u4e00\u4e2a\u8bf7\u6c42\u5f00\u59cb\uff0c\u5c31\u662f\u4f60\u7684 AI \u670d\u52a1"],
  [new RegExp("^Connecting to ten providers"), "\u63a5\u5165\u5341\u5bb6\u670d\u52a1\u5546\uff0c\u610f\u5473\u7740\u8981\u7ef4\u62a4\u5341\u5957\u534f\u8bae\u3001\u8d26\u5355\u4e0e\u6545\u969c\u8f6c\u79fb\u7b56\u7565\u3002"],
  [new RegExp("^Gemrouter brings routing, cost controls"), "Gemrouter \u628a\u8def\u7531\u3001\u6210\u672c\u3001\u5b89\u5168\u4e0e\u670d\u52a1\u627f\u8bfa\u6536\u655b\u5230\u540c\u4e00\u5c42\u3002"],
  [new RegExp("^01 / ROUTING$"), "01 / \u8def\u7531"],
  [new RegExp("^Intelligent Routing$"), "\u667a\u80fd\u8def\u7531"],
  [new RegExp("^Eleven factors are evaluated"), "\u6bcf\u4e2a\u8bf7\u6c42\u90fd\u5b9e\u65f6\u8bc4\u4f30\u5341\u4e00\u9879\u56e0\u5b50\u3002"],
  [new RegExp("^02 / COST$"), "02 / \u6210\u672c"],
  [new RegExp("^Cost Management$"), "\u6210\u672c\u7ba1\u7406"],
  [new RegExp("^Attribute every call to its API key"), "\u6bcf\u4e00\u6b21\u8c03\u7528\u90fd\u80fd\u5f52\u5c5e\u5230\u5177\u4f53\u7684 API \u5bc6\u94a5\u4e0e\u9879\u76ee\u3002"],
  [new RegExp("^03 / SECURITY$"), "03 / \u5b89\u5168"],
  [new RegExp("^Security and Risk$"), "\u5b89\u5168\u4e0e\u98ce\u9669"],
  [new RegExp("^Manage compliance where requests"), "\u5728\u8bf7\u6c42\u8fdb\u5165\u7cfb\u7edf\u7684\u5730\u65b9\u7ba1\u7406\u5408\u89c4\u3002"],
  [new RegExp("^Service assurance$"), "\u670d\u52a1\u4fdd\u969c"],
  [new RegExp("^Your contract sets SLA commitments"), "\u5408\u540c\u5bf9\u5e76\u53d1\u3001\u541e\u5410\u4e0e\u54cd\u5e94\u65f6\u95f4\u7ed9\u51fa\u660e\u786e\u7684 SLA \u627f\u8bfa\u3002"],
  [new RegExp("^01 / Intelligent routing$"), "01 / \u667a\u80fd\u8def\u7531"],
  [new RegExp("^One request, five decisions$"), "\u4e00\u6b21\u8bf7\u6c42\uff0c\u4e94\u91cd\u51b3\u7b56"],
  [new RegExp("^From gateway to response"), "\u4ece\u7f51\u5173\u5230\u54cd\u5e94\uff0c\u6bcf\u4e00\u6b21\u8def\u7531\u51b3\u7b56\u90fd\u6709\u65e5\u5fd7\u7559\u75d5\uff0c\u56e2\u961f\u53ef\u8ffd\u8e2a\u3001\u53ef\u590d\u76d8\u3002"],
  [new RegExp("^REQUEST$"), "\u8bf7\u6c42"],
  [new RegExp("^Application request$"), "\u5e94\u7528\u8bf7\u6c42"],
  [new RegExp("^Client / SDK$"), "\u5ba2\u6237\u7aef / SDK"],
  [new RegExp("^ROUTING$"), "\u8def\u7531"],
  [new RegExp("^Gemrouter gateway$"), "Gemrouter \u7f51\u5173"],
  [new RegExp("^Load balancing \u00b7 failover$"), "\u8d1f\u8f7d\u5747\u8861 \u00b7 \u6545\u969c\u8f6c\u79fb"],
  [new RegExp("^OUTPUT$"), "\u8f93\u51fa"],
  [new RegExp("^SSE stream$"), "SSE \u6d41\u5f0f"],
  [new RegExp("^Token by token$"), "\u9010 Token \u8fd4\u56de"],
  [new RegExp("^Low-latency streaming$"), "\u4f4e\u5ef6\u8fdf\u6d41\u5f0f"],
  [new RegExp("^Tool calls \u00b7 self-hosted$"), "\u5de5\u5177\u8c03\u7528 \u00b7 \u53ef\u79c1\u6709\u5316"],
  [new RegExp("^Async \u00b7 billed per track$"), "\u5f02\u6b65 \u00b7 \u6309\u8f68\u8ba1\u8d39"],
  [new RegExp("^Async jobs API$"), "\u5f02\u6b65\u4efb\u52a1 API"],
  [new RegExp("^Streaming requests$"), "\u6d41\u5f0f\u8bf7\u6c42"],
  [new RegExp("^Response stream$"), "\u54cd\u5e94\u6d41"],
  [new RegExp("^Asynchronous jobs$"), "\u5f02\u6b65\u4efb\u52a1"],
  [new RegExp("^Chat streams tokens back"), "\u5bf9\u8bdd\u6309 Token \u6d41\u5f0f\u8fd4\u56de\uff1b\u751f\u6210\u7c7b\u4efb\u52a1\u8d70\u5f02\u6b65\u4efb\u52a1 API\u3002"],
  [new RegExp("^02 / Cost management$"), "02 / \u6210\u672c\u7ba1\u7406"],
  [new RegExp("^Lower costs for$"), "\u540c\u7b49\u5de5\u4f5c\u91cf"],
  [new RegExp("^the same workload$"), "\u66f4\u4f4e\u7684\u6210\u672c"],
  [new RegExp("^Estimated relative savings$"), "\u9884\u4f30\u76f8\u5bf9\u8282\u7701"],
  [new RegExp("^Compare the monthly cost"), "\u5bf9\u6bd4\u540c\u6837\u7684\u5de5\u4f5c\u91cf\uff1a\u56fa\u5b9a\u6a21\u578b\u76f4\u8fde\uff0c\u4e0e\u6309\u4efb\u52a1\u667a\u80fd\u8def\u7531\u540e\u7684\u6708\u6210\u672c\u3002"],
  [new RegExp("^Monthly cost comparison$"), "\u6708\u6210\u672c\u5bf9\u6bd4"],
  [new RegExp("^100M tokens / month"), "1 \u4ebf Token / \u6708 \u00b7 \u8f93\u5165 80% / \u8f93\u51fa 20%"],
  [new RegExp("^Customer support$"), "\u5ba2\u670d\u95ee\u7b54"],
  [new RegExp("^Batch labeling$"), "\u6279\u91cf\u6807\u6ce8"],
  [new RegExp("^Long documents$"), "\u957f\u6587\u6863\u5904\u7406"],
  [new RegExp("^Coding$"), "\u4ee3\u7801\u751f\u6210"],
  [new RegExp("^Fixed model$"), "\u56fa\u5b9a\u6a21\u578b"],
  [new RegExp("^All requests use Claude Opus"), "\u6240\u6709\u8bf7\u6c42\u7edf\u4e00\u8d70 Claude Opus 5.5 \u76ee\u5f55\u4ef7\u3002"],
  [new RegExp("^Task routing$"), "\u4efb\u52a1\u8def\u7531"],
  [new RegExp("^Identify the task"), "\u8bc6\u522b\u4efb\u52a1\u7c7b\u578b \u2192 \u9009\u62e9 DeepSeek V3.2 \u2192 \u5339\u914d\u6700\u4f18\u670d\u52a1\u5546\u3002"],
  [new RegExp("^Estimate basis$"), "\u6d4b\u7b97\u4f9d\u636e"],
  [new RegExp("^List prices per 1M input"), "\u6309\u6bcf\u767e\u4e07 Token \u7684\u76ee\u5f55\u4ef7\u6d4b\u7b97\uff1aClaude Opus 5.5 \u8f93\u5165 \u00a536 / \u8f93\u51fa \u00a5180\uff0cDeepSeek V3.2 \u66f4\u4f4e\u3002"],
  [new RegExp("^03 / Security and compliance$"), "03 / \u5b89\u5168\u4e0e\u5408\u89c4"],
  [new RegExp("^Compliance starts at the gateway$"), "\u5408\u89c4\u59cb\u4e8e\u7f51\u5173"],
  [new RegExp("^Procurement teams need evidence"), "\u91c7\u8d2d\u56e2\u961f\u9700\u8981\u8de8\u5883\u6570\u636e\u3001\u6a21\u578b\u6388\u6743\u4e0e\u65e5\u5fd7\u7559\u5b58\u65b9\u9762\u7684\u786e\u51ff\u8bc1\u636e\u3002"],
  [new RegExp("^Shantou pilot enterprise$"), "\u6c55\u5934\u8bd5\u70b9\u4f01\u4e1a"],
  [new RegExp("^Shantou.s hub for compliant"), "\u6c55\u5934\u5408\u89c4\u8de8\u5883\u6570\u636e\u901a\u9053\uff0c\u628a\u4f01\u4e1a\u76f4\u63a5\u5bf9\u63a5\u5230\u5df2\u6388\u6743\u7684\u6a21\u578b\u670d\u52a1\u3002"],
  [new RegExp("^Licensed operations$"), "\u6301\u8bc1\u8fd0\u8425"],
  [new RegExp("^ICP and telecom operating licences"), "\u5177\u5907 ICP \u4e0e\u589e\u503c\u7535\u4fe1\u4e1a\u52a1\u8bb8\u53ef\uff0c\u5e76\u4e0e\u670d\u52a1\u5546\u7b7e\u7f72\u6a21\u578b\u5206\u9500\u534f\u8bae\uff0c\u652f\u6301\u8f6c\u552e\u4e0e\u5f00\u7968\u3002"],
  [new RegExp("^ZDR and regional routing$"), "\u96f6\u7559\u5b58\u4e0e\u533a\u57df\u8def\u7531"],
  [new RegExp("^Combine zero data retention"), "\u96f6\u6570\u636e\u7559\u5b58\u4e0e\u533a\u57df\u5185\u8def\u7531\u53ef\u7ec4\u5408\u4f7f\u7528\uff0c\u6ee1\u8db3\u5404\u6570\u636e\u7c7b\u522b\u7684\u5c5e\u5730\u8981\u6c42\u3002"],
  [new RegExp("^Negotiable DPA$"), "\u53ef\u534f\u5546 DPA"],
  [new RegExp("^Your legal team can draft"), "\u53ef\u7531\u4f60\u7684\u6cd5\u52a1\u4e3b\u5bfc\u6570\u636e\u5904\u7406\u534f\u8bae\uff0c\u6211\u4eec\u914d\u5408\u5b89\u5168\u8bc4\u4f30\u4e0e\u5ba1\u8ba1\u3002"],
  [new RegExp("^Budget estimator$"), "\u9884\u7b97\u4f30\u7b97"],
  [new RegExp("^Estimate your AI budget$"), "\u4f30\u7b97\u4f60\u7684 AI \u9884\u7b97"],
  [new RegExp("^Choose a use case and monthly usage"), "\u9009\u62e9\u4f7f\u7528\u573a\u666f\u4e0e\u6708\u7528\u91cf\uff0c\u67e5\u770b\u5efa\u8bae\u9996\u5145\u989d\u5ea6\u4e0e\u53ef\u652f\u6491\u7684\u8c03\u7528\u89c4\u6a21\u3002"],
  [new RegExp("^What are you building\\?$"), "\u4f60\u5728\u505a\u4ec0\u4e48\uff1f"],
  [new RegExp("^\u2713 Customer support$"), "\u2713 \u5ba2\u670d\u95ee\u7b54"],
  [new RegExp("^Content generation$"), "\u5185\u5bb9\u751f\u6210"],
  [new RegExp("^Coding assistant$"), "\u4ee3\u7801\u52a9\u624b"],
  [new RegExp("^Long document analysis$"), "\u957f\u6587\u6863\u5206\u6790"],
  [new RegExp("^AI agents$"), "AI \u667a\u80fd\u4f53"],
  [new RegExp("^Multimodal analysis$"), "\u591a\u6a21\u6001\u5206\u6790"],
  [new RegExp("^Real-time search$"), "\u5b9e\u65f6\u641c\u7d22"],
  [new RegExp("^How often will you use it\\?$"), "\u4f7f\u7528\u9891\u7387\u5982\u4f55\uff1f"],
  [new RegExp("^Light$"), "\u8f7b\u5ea6"],
  [new RegExp("^Pilot testing$"), "\u8bd5\u70b9\u9a8c\u8bc1"],
  [new RegExp("^Standard$"), "\u6807\u51c6"],
  [new RegExp("^Daily use$"), "\u65e5\u5e38\u4f7f\u7528"],
  [new RegExp("^Heavy$"), "\u91cd\u5ea6"],
  [new RegExp("^High volume$"), "\u9ad8\u9891\u5927\u6d41\u91cf"],
  [new RegExp("^Estimates assume 22 workdays"), "\u6309\u6bcf\u6708 22 \u4e2a\u5de5\u4f5c\u65e5\u4e0e\u8be5\u573a\u666f\u5178\u578b\u8f93\u5165\u8f93\u51fa\u6bd4\u4f30\u7b97\uff1b\u672a\u7528\u5b8c\u7684\u989d\u5ea6\u53ef\u7ed3\u8f6c\u3002"],
  [new RegExp("^Unused credit rolls over"), "\u5982\u9700\u6309\u5e76\u53d1\u6216 QPS \u4f30\u7b97\uff0c\u8bf7\u8054\u7cfb\u5de5\u7a0b\u5e08\u83b7\u53d6\u5b9a\u5236\u65b9\u6848\u3002"],
  [new RegExp("^Talk to an engineer \u2192$"), "\u8054\u7cfb\u5de5\u7a0b\u5e08 \u2192"],
  [new RegExp("^Suggested first top-up$"), "\u5efa\u8bae\u9996\u5145"],
  [new RegExp("^About 1\\.5K tokens per request"), "\u6bcf\u8bf7\u6c42\u7ea6 1.5K Token \u00b7 \u8f93\u5165\u8f93\u51fa\u6bd4 \u2248 4:1"],
  [new RegExp("^Total credit$"), "\u5230\u8d26\u603b\u989d"],
  [new RegExp("^5% bonus$"), "5% \u8d60\u9001"],
  [new RegExp("^Monthly tokens$"), "\u6708 Token \u91cf"],
  [new RegExp("^Primary model$"), "\u4e3b\u7528\u6a21\u578b"],
  [new RegExp("^Auto \u00b7 Balanced$"), "\u81ea\u52a8 \u00b7 \u5747\u8861"],
  [new RegExp("^Estimated monthly cost$"), "\u9884\u4f30\u6708\u6210\u672c"],
  [new RegExp("^Savings vs\\. list price$"), "\u8f83\u76ee\u5f55\u4ef7\u8282\u7701"],
  [new RegExp("^Blended rate$"), "\u6df7\u5408\u5355\u4ef7"],
  [new RegExp("^Get started with$"), "\u63a8\u8350\u8d77\u6b65\u65b9\u6848"],
  [new RegExp("^This estimate is for planning only"), "\u672c\u4f30\u7b97\u4ec5\u7528\u4e8e\u89c4\u5212\u53c2\u8003\uff0c\u6700\u7ec8\u4ef7\u683c\u4ee5\u786e\u8ba4\u540e\u7684\u62a5\u4ef7\u4e3a\u51c6\u3002"],
  [new RegExp("^Product ecosystem$"), "\u4ea7\u54c1\u751f\u6001"],
  [new RegExp("^Build on the same AI gateway$"), "\u5728\u540c\u4e00\u4e2a AI \u7f51\u5173\u4e0a\u6784\u5efa"],
  [new RegExp("^Generate and distribute content"), "\u7528\u540c\u4e00\u5957\u6a21\u578b\u3001\u6280\u80fd\u3001\u5de5\u5177\u4e0e\u8fde\u63a5\u5668\u751f\u6210\u5e76\u5206\u53d1\u5185\u5bb9\u3002"],
  [new RegExp("^Explore the ecosystem \u2192$"), "\u4e86\u89e3\u751f\u6001 \u2192"],
  [new RegExp("^Turn trending topics and brand assets"), "\u628a\u70ed\u70b9\u9009\u9898\u4e0e\u54c1\u724c\u7d20\u6750\uff0c\u53d8\u6210\u56fe\u6587\u4e0e\u77ed\u89c6\u9891\u3002"],
  [new RegExp("^Track trends and popular posts"), "\u5b9e\u65f6\u8ffd\u8e2a\u70ed\u70b9\u4e0e\u7206\u6b3e\u5185\u5bb9\u3002"],
  [new RegExp("^Reuse proven formats with branded templates"), "\u7528\u54c1\u724c\u6a21\u677f\u590d\u7528\u5df2\u9a8c\u8bc1\u7684\u5185\u5bb9\u8303\u5f0f\u3002"],
  [new RegExp("^Generate text, images and videos for human review"), "\u751f\u6210\u6587\u6848\u3001\u56fe\u7247\u4e0e\u89c6\u9891\uff0c\u8fdb\u5165\u4eba\u5de5\u5ba1\u6838\u3002"],
  [new RegExp("^Content distribution$"), "\u5185\u5bb9\u5206\u53d1"],
  [new RegExp("^Manage publishing across stores"), "\u7edf\u4e00\u7ba1\u7406\u95e8\u5e97\u3001\u56e2\u961f\u4e0e\u793e\u5a92\u8d26\u53f7\u7684\u53d1\u5e03\u3002"],
  [new RegExp("^Bring store and product assets"), "\u805a\u5408\u95e8\u5e97\u4e0e\u5546\u54c1\u7d20\u6750\uff0c\u6279\u91cf\u751f\u4ea7\u3002"],
  [new RegExp("^Schedule by store, account and time slot"), "\u6309\u95e8\u5e97\u3001\u8d26\u53f7\u4e0e\u65f6\u6bb5\u6392\u671f\u3002"],
  [new RegExp("^Publish to Douyin, Xiaohongshu"), "\u53d1\u5e03\u81f3\u6296\u97f3\u3001\u5c0f\u7ea2\u4e66\u4e0e\u89c6\u9891\u53f7\u3002"],
  [new RegExp("^Planned$"), "\u89c4\u5212\u4e2d"],
  [new RegExp("^This product is in planning"), "\u8be5\u4ea7\u54c1\u6b63\u5728\u89c4\u5212\u4e2d\uff0c\u529f\u80fd\u4e0e\u53ef\u7528\u6027\u5c06\u5728\u4e0a\u7ebf\u65f6\u516c\u5e03\u3002"],
  [new RegExp("^Plans & services$"), "\u5957\u9910\u4e0e\u670d\u52a1"],
  [new RegExp("^Choose how to work with Gemrouter$"), "\u9009\u62e9\u4e0e Gemrouter \u7684\u5408\u4f5c\u65b9\u5f0f"],
  [new RegExp("^From API access to custom deployment"), "\u4ece API \u63a5\u5165\u5230\u5b9a\u5236\u90e8\u7f72\uff0c\u6bcf\u79cd\u65b9\u5f0f\u90fd\u57fa\u4e8e\u540c\u4e00\u5957\u57fa\u7840\u8bbe\u65bd\u3001\u652f\u6301\u56e2\u961f\u4e0e\u5408\u89c4\u4f53\u7cfb\u3002"],
  [new RegExp("^Pay-as-you-go API$"), "\u6309\u91cf\u4ed8\u8d39 API"],
  [new RegExp("^For teams that need fast access"), "\u9002\u5408\u9700\u8981\u5feb\u901f\u63a5\u5165\u591a\u6a21\u578b\u7684\u56e2\u961f\u3002"],
  [new RegExp("^Usage-based$"), "\u6309\u91cf\u8ba1\u8d39"],
  [new RegExp("^No minimum spend$"), "\u65e0\u6700\u4f4e\u6d88\u8d39"],
  [new RegExp("^List prices adjusted by usage tier"), "\u76ee\u5f55\u4ef7\u968f\u7528\u91cf\u9636\u68af\u4e0b\u8c03\u3002"],
  [new RegExp("^View pricing$"), "\u67e5\u770b\u5b9a\u4ef7"],
  [new RegExp("^One compatible API for 200\\+ models$"), "\u4e00\u4e2a\u517c\u5bb9\u63a5\u53e3\uff0c\u8986\u76d6 200+ \u6a21\u578b"],
  [new RegExp("^Automatic model and provider routing$"), "\u6a21\u578b\u4e0e\u670d\u52a1\u5546\u81ea\u52a8\u8def\u7531"],
  [new RegExp("^Usage tracking, monitoring and failover$"), "\u7528\u91cf\u8ffd\u8e2a\u3001\u76d1\u63a7\u4e0e\u6545\u969c\u8f6c\u79fb"],
  [new RegExp("^Free trial credits on request$"), "\u53ef\u6309\u9700\u7533\u8bf7\u8bd5\u7528\u989d\u5ea6"],
  [new RegExp("^Enterprise$"), "\u4f01\u4e1a\u7248"],
  [new RegExp("^Recommended$"), "\u63a8\u8350"],
  [new RegExp("^For production workloads"), "\u9002\u5408\u9700\u8981\u660e\u786e\u6027\u80fd\u627f\u8bfa\u7684\u751f\u4ea7\u8d1f\u8f7d\u3002"],
  [new RegExp("^Committed usage$"), "\u627f\u8bfa\u7528\u91cf"],
  [new RegExp("^Custom quote$"), "\u5b9a\u5236\u62a5\u4ef7"],
  [new RegExp("^Includes SLA, compensation terms"), "\u5305\u542b SLA\u3001\u8d54\u4ed8\u6761\u6b3e\u4e0e\u4e13\u5c5e\u670d\u52a1\u56e2\u961f\u3002"],
  [new RegExp("^Talk to sales$"), "\u8054\u7cfb\u5546\u52a1"],
  [new RegExp("^Concurrency, throughput and latency commitments$"), "\u5e76\u53d1\u3001\u541e\u5410\u4e0e\u5ef6\u8fdf\u627f\u8bfa"],
  [new RegExp("^Direct SLA with compensation terms$"), "\u76f4\u7b7e SLA\uff0c\u542b\u8d54\u4ed8\u6761\u6b3e"],
  [new RegExp("^24/7 support from dedicated engineers$"), "\u4e13\u5c5e\u5de5\u7a0b\u5e08 7\u00d724 \u652f\u6301"],
  [new RegExp("^SSO, SCIM, four-level budgets and ZDR$"), "SSO\u3001SCIM\u3001\u56db\u7ea7\u9884\u7b97\u4e0e\u96f6\u7559\u5b58"],
  [new RegExp("^FDE services$"), "FDE \u4ea4\u4ed8\u670d\u52a1"],
  [new RegExp("^For teams integrating AI"), "\u9002\u5408\u628a AI \u5d4c\u5165\u6838\u5fc3\u4e1a\u52a1\u6d41\u7a0b\u7684\u56e2\u961f\u3002"],
  [new RegExp("^Project-based$"), "\u6309\u9879\u76ee"],
  [new RegExp("^Quote after assessment$"), "\u8bc4\u4f30\u540e\u62a5\u4ef7"],
  [new RegExp("^From discovery and integration"), "\u4ece\u9700\u6c42\u53d1\u73b0\u3001\u7cfb\u7edf\u96c6\u6210\u5230\u6301\u7eed\u4f18\u5316\u3002"],
  [new RegExp("^Explore the process$"), "\u4e86\u89e3\u4ea4\u4ed8\u6d41\u7a0b"],
  [new RegExp("^Business interviews and workflow mapping$"), "\u4e1a\u52a1\u8bbf\u8c08\u4e0e\u6d41\u7a0b\u68b3\u7406"],
  [new RegExp("^Private knowledge integration"), "\u79c1\u6709\u77e5\u8bc6\u63a5\u5165\u4e0e\u667a\u80fd\u4f53\u5f00\u53d1"],
  [new RegExp("^CRM, ERP and OA integration$"), "CRM\u3001ERP \u4e0e OA \u96c6\u6210"],
  [new RegExp("^Training, handover and ongoing operations$"), "\u57f9\u8bad\u3001\u4ea4\u4ed8\u4e0e\u6301\u7eed\u8fd0\u7ef4"],
  [new RegExp("^API integration$"), "API \u63a5\u5165"],
  [new RegExp("^Go live in five steps$"), "\u4e94\u6b65\u4e0a\u7ebf"],
  [new RegExp("^Enterprise teams can request trial credits"), "\u4f01\u4e1a\u5ba2\u6237\u53ef\u5148\u7533\u8bf7\u8bd5\u7528\u989d\u5ea6\uff0c\u7528\u771f\u5b9e\u4e1a\u52a1\u9a8c\u8bc1\u540e\u518d\u7b7e\u7ea6\u3002"],
  [new RegExp("^Define requirements$"), "\u660e\u786e\u9700\u6c42"],
  [new RegExp("^Map your use case, concurrency"), "\u68b3\u7406\u573a\u666f\u3001\u5e76\u53d1\u9700\u6c42\u4e0e\u5408\u89c4\u8981\u6c42\u3002"],
  [new RegExp("^Run a free trial$"), "\u514d\u8d39\u8bd5\u7528"],
  [new RegExp("^Test the models with samples"), "\u7528\u4f60\u81ea\u5df1\u7684\u4e1a\u52a1\u6837\u672c\u6d4b\u8bd5\u6a21\u578b\u3002"],
  [new RegExp("^Benchmark performance$"), "\u538b\u6d4b\u57fa\u51c6"],
  [new RegExp("^Measure QPS, latency and stability"), "\u5728\u538b\u6d4b\u62a5\u544a\u4e2d\u7ed9\u51fa QPS\u3001\u5ef6\u8fdf\u4e0e\u7a33\u5b9a\u6027\u6570\u636e\u3002"],
  [new RegExp("^Compare results$"), "\u5bf9\u6bd4\u7ed3\u679c"],
  [new RegExp("^Check performance and cost"), "\u4e0e\u73b0\u6709\u65b9\u6848\u5bf9\u6bd4\u6027\u80fd\u4e0e\u6210\u672c\u3002"],
  [new RegExp("^Go live$"), "\u6b63\u5f0f\u4e0a\u7ebf"],
  [new RegExp("^Switch configurations with SDK guides"), "\u914d\u5408 SDK \u6587\u6863\u3001\u57f9\u8bad\u4e0e\u5de5\u7a0b\u652f\u6301\u5b8c\u6210\u5207\u6362\u3002"],
  [new RegExp("^One partner for API access and enterprise AI$"), "\u4e00\u4e2a\u4f19\u4f34\uff0c\u641e\u5b9a API \u63a5\u5165\u4e0e\u4f01\u4e1a\u7ea7 AI"],
  [new RegExp("^Test quality, latency and cost"), "\u7528\u4f60\u81ea\u5df1\u7684\u4e1a\u52a1\u8d1f\u8f7d\uff0c\u6d4b\u51fa\u8d28\u91cf\u3001\u5ef6\u8fdf\u4e0e\u6210\u672c\u3002"],
  [new RegExp("^Open console$"), "\u6253\u5f00\u63a7\u5236\u53f0"],
  [new RegExp("^Gemrouter connects your applications"), "Gemrouter \u628a\u5e94\u7528\u8fde\u63a5\u5230 AI \u6a21\u578b\uff0c\u5e76\u4ece\u96c6\u6210\u4e00\u8def\u652f\u6301\u5230\u751f\u4ea7\u3002"],
  [new RegExp("^Product$"), "\u4ea7\u54c1"],
  [new RegExp("^Routing policies$"), "\u8def\u7531\u7b56\u7565"],
  [new RegExp("^Developers$"), "\u5f00\u53d1\u8005"],
  [new RegExp("^Quickstart$"), "\u5feb\u901f\u5f00\u59cb"],
  [new RegExp("^Routing and fallbacks$"), "\u8def\u7531\u4e0e\u964d\u7ea7"],
  [new RegExp("^Error codes$"), "\u9519\u8bef\u7801"],
  [new RegExp("^Changelog$"), "\u66f4\u65b0\u65e5\u5fd7"],
  [new RegExp("^Company$"), "\u516c\u53f8"],
  [new RegExp("^Channel partners$"), "\u6e20\u9053\u4f19\u4f34"],
  [new RegExp("^Contact us$"), "\u8054\u7cfb\u6211\u4eec"],
  [new RegExp("^\u00a9 2026 Gemrouter"), "\u00a9 2026 Gemrouter \u00b7 \u6c55\u5934\u8bd5\u70b9\u4f01\u4e1a"],
  [new RegExp("^Demo environment\\. Data shown"), "\u6f14\u793a\u73af\u5883\uff0c\u6570\u636e\u4ec5\u7528\u4e8e\u793a\u610f\u3002"],
  [new RegExp("^Text$"), "\u6587\u672c"],
  [new RegExp("^Vision$"), "\u89c6\u89c9"],
  [new RegExp("^Voice$"), "\u8bed\u97f3"],
  [new RegExp("^Code$"), "\u4ee3\u7801"],
  [new RegExp("^Install$"), "\u5b89\u88c5"],
  [new RegExp("^Environment variable$"), "\u73af\u5883\u53d8\u91cf"],
  [new RegExp("^pip install openai$"), "pip install openai"],
  [new RegExp("^The full key is shown only once"), "\u5b8c\u6574\u5bc6\u94a5\u53ea\u5c55\u793a\u4e00\u6b21\uff0c\u4e4b\u540e\u63a7\u5236\u53f0\u53ea\u663e\u793a\u524d\u7f00\u3002"],
  [new RegExp("^Use Python \u2265 3\\."), "\u4f7f\u7528 Python \u2265 3.8 \u6216 Node.js \u2265 18\uff0c\u5e76\u4fdd\u8bc1 OpenAI SDK \u2265 1.0\u3002"],
  [new RegExp("^For LangChain"), "LangChain\u3001LlamaIndex \u4e0e Dify \u53ea\u9700\u4fee\u6539 base URL \u4e0e API key\u3002"],
  [new RegExp("^Restrict keys with model allowlists"), "\u7528\u6a21\u578b\u767d\u540d\u5355\u4e0e\u6d88\u8d39\u4e0a\u9650\u7ea6\u675f\u5bc6\u94a5\u3002"],
  [new RegExp("^Change only the base URL$"), "\u53ea\u6539 Base URL"],
  [new RegExp("^The SDK retries 5xx errors"), "SDK \u4f1a\u5bf9 5xx \u9519\u8bef\u505a\u9000\u907f\u91cd\u8bd5\uff0cGemrouter \u53e6\u5916\u63d0\u4f9b\u6545\u969c\u8f6c\u79fb\u3002\u6bcf\u6b21\u54cd\u5e94\u4e2d\u7684 usage \u4e0e\u8d26\u5355\u6761\u76ee\u4e00\u4e00\u5bf9\u5e94\u3002"],
  [new RegExp("^total credit$"), "\u603b\u4f59\u989d"],
  [new RegExp("^estimated cost$"), "\u9884\u4f30\u6210\u672c"],
  [new RegExp("^remaining$"), "\u5269\u4f59"],
  [new RegExp("^View all in Model directory \u2192$"), "\u67e5\u770b\u6a21\u578b\u76ee\u5f55\u5168\u90e8 \u2192"],
  [new RegExp("^Context$"), "\u4e0a\u4e0b\u6587"],
  [new RegExp("^Input / 1M$"), "\u8f93\u5165 / 1M"],
  [new RegExp("^Output / 1M$"), "\u8f93\u51fa / 1M"],
  [new RegExp("^Try \u2192$"), "\u8bd5\u7528 \u2192"],
  [new RegExp("^text models$"), "\u6587\u672c\u6a21\u578b"],
  [new RegExp("^vision models$"), "\u89c6\u89c9\u6a21\u578b"],
  [new RegExp("^voice models$"), "\u8bed\u97f3\u6a21\u578b"],
  [new RegExp("^code models$"), "\u4ee3\u7801\u6a21\u578b"],
  [new RegExp("^Gemrouter AI Gateway$"), "Gemrouter AI \u7f51\u5173"],
  [new RegExp("^Turn trending topics and branded templates"), "\u628a\u70ed\u95e8\u8bdd\u9898\u4e0e\u54c1\u724c\u6a21\u677f\uff0c\u751f\u6210\u5f85\u5ba1\u7684\u6587\u6848\u3001\u56fe\u7247\u4e0e\u89c6\u9891\u3002"],
  [new RegExp("^Schedule and publish across stores"), "\u5728\u4e00\u4e2a\u5730\u65b9\u7ba1\u7406\u95e8\u5e97\u3001\u56e2\u961f\u4e0e\u793e\u4ea4\u8d26\u53f7\u7684\u53d1\u5e03\u3002"],
  [new RegExp("^This product is in planning"), "\u8be5\u4ea7\u54c1\u5904\u4e8e\u89c4\u5212\u4e2d\uff0c\u529f\u80fd\u4e0e\u4e0a\u7ebf\u65f6\u95f4\u5c06\u5728\u53d1\u5e03\u65f6\u516c\u5e03\u3002"],
  [new RegExp("^One partner for API access and enterprise AI$"), "\u4e00\u5bb6\u5408\u4f5c\u4f19\u4f34\uff0c\u8986\u76d6 API \u63a5\u5165\u4e0e\u4f01\u4e1a\u7ea7 AI"],
  [new RegExp("^Test quality, latency and cost with your own workloads$"), "\u7528\u81ea\u5df1\u7684\u4e1a\u52a1\u8d1f\u8f7d\uff0c\u6d4b\u51fa\u8d28\u91cf\u3001\u5ef6\u8fdf\u4e0e\u6210\u672c\u3002"],
  [new RegExp("^Customers evaluate, not browsers$"), "\u5ba2\u6237\u5728\u771f\u5b9e\u4e1a\u52a1\u91cc\u9a8c\u8bc1\uff0c\u4e0d\u662f\u5728\u6d4f\u89c8\u5668\u91cc\u3002"],
  [new RegExp("^Input$"), "\u8f93\u5165"],
  [new RegExp("^Output$"), "\u8f93\u51fa"],
  [new RegExp("^Price$"), "\u4ef7\u683c"],
  [new RegExp("^Unit$"), "\u8ba1\u4ef7\u5355\u4f4d"],
  [new RegExp("^per image$"), "\u6bcf\u5f20"],
  [new RegExp("^per 1K chars$"), "\u6bcf\u5343\u5b57\u7b26"],
  [new RegExp("^per track$"), "\u6bcf\u9996"],
  [new RegExp("^per minute$"), "\u6bcf\u5206\u949f"],
  [new RegExp("^per 10s$"), "\u6bcf 10 \u79d2"]
  ];
  var lang = 'en';
  var orig = new WeakMap();

  function tr(text){
    var k = text.trim();
    if(!k) return null;
    for(var i=0;i<RULES.length;i++){ if(RULES[i][0].test(k)) return RULES[i][1]; }
    return null;
  }
  function walk(root, to){
    var it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var n;
    while((n = it.nextNode())){
      var p = n.parentNode;
      if(!p || /^(SCRIPT|STYLE|CANVAS|SVG)$/i.test(p.nodeName)) continue;
      if(!orig.has(n)) orig.set(n, n.nodeValue);
      var base = orig.get(n);
      if(to === 'zh'){
        var zh = tr(base);
        if(zh !== null){
          var lead = base.match(/^\s*/)[0], tail = base.match(/\s*$/)[0];
          n.nodeValue = lead + zh + tail;
        } else { n.nodeValue = base; }
      } else { n.nodeValue = base; }
    }
  }
  function apply(to){
    lang = to;
    document.documentElement.setAttribute('lang', to === 'zh' ? 'zh-CN' : 'en');
    walk(document.body, to);
    var t = document.getElementById('langTxt');
    if(t) t.textContent = to === 'zh' ? '中文' : 'EN';
    document.querySelectorAll('#langMenu [data-lang]').forEach(function(b){
      var on = b.getAttribute('data-lang') === to;
      b.classList.toggle('cur', on);
    });
    try{ localStorage.setItem('gr-lang-v4', to); }catch(e){}
  }
  window.HI18N = { apply: apply, get lang(){ return lang; }, refresh: function(){ walk(document.body, lang); } };

  /* ---- 顶栏交互 ---- */
  var lb = document.getElementById('langBtn'), lm = document.getElementById('langMenu');
  if(lb && lm){
    lb.addEventListener('click', function(e){
      e.stopPropagation();
      var on = lm.classList.toggle('on');
      lb.setAttribute('aria-expanded', on ? 'true' : 'false');
    });
    document.addEventListener('click', function(e){
      if(e.target === lb || lb.contains(e.target) || lm.contains(e.target)) return;
      lm.classList.remove('on'); lb.setAttribute('aria-expanded','false');
    });
    lm.addEventListener('click', function(e){
      var b = e.target.closest('[data-lang]');
      if(!b) return;
      lm.classList.remove('on');
      apply(b.getAttribute('data-lang'));
      try{ parent.postMessage({gr:'langset', lang: b.getAttribute('data-lang')}, '*'); }catch(err){}
    });
  }

  /* ---- 与宿主联动 ---- */
  window.addEventListener('message', function(e){
    var d = e.data || {};
    if(d.gr === 'lang' && (d.lang === 'en' || d.lang === 'zh')){ if(d.lang !== lang) apply(d.lang); }
  });

  var saved = null;
  try{ saved = localStorage.getItem('gr-lang-v5') || localStorage.getItem('gr-lang-v4'); }catch(e){}
  document.documentElement.setAttribute('lang', 'en');
  apply(saved === 'zh' ? 'zh' : 'en');
  /* 宿主语言可能晚于本帧就绪：稍后再同步一次，避免首页残留英文 */
  setTimeout(function(){ try{ var l = localStorage.getItem('gr-lang-v5'); if(l && l !== lang) apply(l); }catch(e){} }, 120);
  setTimeout(function(){ try{ if(window.HI18N) window.HI18N.refresh(); }catch(e){} }, 700);
})();

  /* ---- 皮肤联动 ---- */
  (function(){
    function applySkin(sk){
      if(sk !== 'light' && sk !== 'dark') return;
      document.documentElement.setAttribute('data-skin', sk);
    }
    window.addEventListener('message', function(e){
      var d = e.data || {};
      if(d.gr === 'skin') applySkin(d.skin);
    });
    try{ parent.postMessage({gr:'ready'}, '*'); }catch(err){}
    try{
      var saved = localStorage.getItem('gr-skin');
      if(saved === 'light' || saved === 'dark') applySkin(saved);
    }catch(err){}
  })();
  /* ---- 明暗切换（与宿主同步） ---- */
  (function(){
    var b = document.getElementById('skinT');
    var SUN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.6v2.6M12 18.8v2.6M2.6 12h2.6M18.8 12h2.6M5.4 5.4l1.8 1.8M16.8 16.8l1.8 1.8M18.6 5.4l-1.8 1.8M7.2 16.8l-1.8 1.8"/></svg>';
    var MOON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 13.2A8.4 8.4 0 1 1 10.8 4a6.6 6.6 0 0 0 9.2 9.2z"/></svg>';
    function paint(){
      if(!b) return;
      var light = document.documentElement.getAttribute('data-skin') === 'light';
      b.innerHTML = light ? MOON : SUN;
      b.setAttribute('aria-label', light ? 'Switch to dark' : 'Switch to light');
    }
    if(b){
      b.addEventListener('click', function(){
        try{ parent.postMessage({gr:'skintoggle'}, '*'); }catch(e){}
      });
    }
    window.addEventListener('message', function(e){
      var d = e.data || {};
      if(d.gr === 'skin'){ document.documentElement.setAttribute('data-skin', d.skin); paint(); }
    });
    paint();
    setTimeout(paint, 300);
  })();



(function(){
  var SEL = '.cta-a .btn:not(.btn-p), .hero-cta .btn:not(.btn-p), .hr .btn:not(.btn-p)';
  function paint(){
    var light = document.documentElement.getAttribute('data-skin') === 'light';
    var list = document.querySelectorAll(SEL);
    for(var i=0;i<list.length;i++){
      var b = list[i];
      if(light){
        b.style.setProperty('background','#FFFFFF','important');
        b.style.setProperty('color','#0B1220','important');
        b.style.setProperty('border-color','rgba(10,18,32,.28)','important');
        b.style.setProperty('border-width','1px','important');
        b.style.setProperty('-webkit-text-fill-color','#0B1220','important');
      }else{
        b.style.removeProperty('background');
        b.style.removeProperty('color');
        b.style.removeProperty('border-color');
        b.style.removeProperty('-webkit-text-fill-color');
      }
    }
  }
  function boot(){
    paint();
    var mo = new MutationObserver(paint);
    mo.observe(document.documentElement, {attributes:true, attributeFilter:['data-skin']});
    window.addEventListener('message', function(e){
      var d = e.data || {};
      if(d.gr === 'skin'){ setTimeout(paint, 0); setTimeout(paint, 300); }
    });
    setTimeout(paint, 700); setTimeout(paint, 1800);
  }
  if(document.readyState === 'loading'){ document.addEventListener('DOMContentLoaded', boot); }
  else { boot(); }
})();
