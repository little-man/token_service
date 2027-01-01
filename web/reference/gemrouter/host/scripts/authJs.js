
(function(){
  var m = document.getElementById('authModal'); if(!m) return;
  var card = m.querySelector('.auth-card');
  var template = document.getElementById('authFormsTemplate');
  var panes = [];
  var tabs = m.querySelectorAll('.ath-tabs button');
  var last = null;
  var EN = false;
  function curLang(){
    try { return localStorage.getItem('gr-lang-v5')==='en'; } catch(e){ return false; }
  }
  EN = curLang();

  function cacheTranslations(){
    m.querySelectorAll('[data-en]').forEach(function(el){ if(!el.__zh) el.__zh = el.textContent; });
    m.querySelectorAll('[data-en-ph]').forEach(function(el){ if(!el.__ph) el.__ph = el.getAttribute('placeholder')||''; });
  }
  function mountForms(){
    if(template && !m.querySelector('.ath-pane')) card.appendChild(template.content.cloneNode(true));
    panes = m.querySelectorAll('.ath-pane');
    cacheTranslations();
  }
  function unmountForms(){
    if(!template) return;
    panes.forEach(function(p){ p.remove(); });
    panes = [];
  }

  function setTab(t){
    tabs.forEach(function(b){ var on = b.getAttribute('data-tab')===t; b.classList.toggle('on',on); b.setAttribute('aria-selected',on?'true':'false'); });
    panes.forEach(function(p){ p.hidden = p.getAttribute('data-pane')!==t; });
    var h = m.querySelector('.ath-h'), sub = m.querySelector('.ath-sub');
    var LG = t==='login';
    if(h) h.textContent = EN ? (LG ? 'Sign in to gemrouter' : 'Create your gemrouter account')
                             : (LG ? '登录 gemrouter' : '创建 gemrouter 账号');
    if(sub){
      sub.textContent = EN ? 'One key, every flagship model. Billing by usage, unified in USD.'
                           : '一个 Key 接入全部主力模型，按量计费，统一以 USD 结算。';
      sub.style.display = LG ? '' : 'none';
    }
    m.querySelectorAll('.ath-note').forEach(function(n){ n.classList.remove('on'); n.textContent=''; });
  }
  function GR_ALT(el, isLogin){
    if(!el.__zh) el.__zh = el.textContent;
    if(!EN) return el.__zh;
    if(el.classList.contains('ath-h')) return isLogin ? 'Sign in to gemrouter' : 'Create your gemrouter account';
    return isLogin ? 'One key, every flagship model. Billing by usage, unified in USD.'
                   : 'Free $5 trial credit on signup. Billing by usage.';
  }
  function open(tab){
    last = document.activeElement;
    mountForms();
    m.hidden = false; m.removeAttribute('inert');
    m.classList.add('on'); m.setAttribute('aria-hidden','false');
    document.documentElement.style.overflow = 'hidden';
    applyLang();
    setTab(tab||'login');
    var inp = m.querySelector('[data-pane="'+(tab||'login')+'"] input'); if(inp) setTimeout(function(){ inp.focus(); },90);
  }
  function close(){
    m.classList.remove('on'); m.setAttribute('aria-hidden','true');
    m.hidden = true; m.setAttribute('inert','');
    unmountForms();
    document.documentElement.style.overflow='';
    if(last && last.focus) last.focus();
  }
  window.GR_authOpen = open; window.GR_authClose = close;

  document.addEventListener('click', function(e){
    var t = e.target.closest('[data-auth]');
    if(t){ e.preventDefault(); open(t.getAttribute('data-auth')); return; }
    if(e.target.closest('[data-auth-close]')){ close(); return; }
    var tb = e.target.closest('[data-tab]'); if(tb){ setTab(tb.getAttribute('data-tab')); return; }
    var jp = e.target.closest('[data-tab-jump]'); if(jp){ setTab(jp.getAttribute('data-tab-jump')); return; }
    var lg = e.target.closest('[data-legal]');
    if(lg){
      e.preventDefault();
      var paneL = lg.closest('.ath-pane'), noteL = paneL && paneL.querySelector('.ath-note');
      if(noteL){
        var kind = lg.getAttribute('data-legal')==='terms' ? '服务条款' : '隐私政策';
        noteL.textContent = '演示环境：《' + kind + '》正文页未接入，正式版将跳转独立页面。';
        noteL.classList.add('on');
      }
      return;
    }
    var pt = e.target.closest('[data-pane-toast]');
    if(pt && m.contains(pt)){
      var pane = pt.closest('.ath-pane'), note = pane && pane.querySelector('.ath-note');
      if(note){ note.textContent = pt.getAttribute('data-pane-toast'); note.classList.add('on'); }
    }
  });
  document.addEventListener('keydown', function(e){
    if(e.key==='Escape' && m.classList.contains('on')) close();
  });
  // 语言切换时同步弹窗文案
  cacheTranslations();
  function applyLang(){
    var he = document.getElementById('authEntry');
    if(he){ if(!he.__zh) he.__zh = he.textContent; he.textContent = EN ? 'Sign in / Sign up' : he.__zh; }
    m.querySelectorAll('[data-en]').forEach(function(el){ el.textContent = EN ? el.getAttribute('data-en') : el.__zh; });
    m.querySelectorAll('[data-en-ph]').forEach(function(el){ el.setAttribute('placeholder', EN ? el.getAttribute('data-en-ph') : el.__ph); });
    var act = m.querySelector('.ath-tabs button.on');
    setTab(act ? act.getAttribute('data-tab') : 'login');
  }
  function onLangEvt(e){
    var d = e && e.detail;
    EN = (typeof d === 'string') ? (d === 'en') : !!(d && d.lang === 'en');
    applyLang();
  }
  document.addEventListener('gr:lang', onLangEvt);
  window.addEventListener('gr:lang', onLangEvt);
  setInterval(function(){ var v = curLang(); if(v !== EN){ EN = v; applyLang(); } }, 500);
})();
