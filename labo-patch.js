/* labo-patch.js : chat plein écran avec grand texte, pronostic du Labo à H-1, note hockey.
   Chargé à la fin de index.html : <script src="labo-patch.js"></script> */
(function () {
  'use strict';
  var css = document.createElement('style');
  css.textContent =
    '#sg .ms{font-size:1.05rem!important;line-height:1.35;padding:.45rem .8rem}' +
    '#sg .ms small{font-size:.8rem!important}' +
    '#sg #on,#sg #on b{font-size:.95rem}' +
    '#cfull{position:fixed;inset:0;z-index:30;background:#050816;display:flex;flex-direction:column;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)}' +
    '#cfull .cfh{display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1.5px solid #2aa6d8}' +
    '#cfull .cfh b{font-size:1.25rem;flex:none}' +
    '#cfull .cfh span{flex:1;font-size:.9rem;color:#bfeaff;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}' +
    '#cfull .cfh button{border:0;border-radius:12px;background:#c0364f;color:#fff;font-size:1.1rem;padding:10px 14px;cursor:pointer}' +
    '#cmsgs{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:10px;-webkit-overflow-scrolling:touch}' +
    '#cmsgs .ms{background:rgba(30,60,100,.55);border-radius:14px;padding:10px 14px;font-size:1.25rem!important;line-height:1.4}' +
    '#cmsgs .ms small{font-size:.9rem!important;color:#bcd}' +
    '#cmsgs .ms.moi{background:rgba(120,90,10,.5);align-self:flex-end}' +
    '#cfull .cfi{display:flex;gap:8px;padding:10px 12px;border-top:1.5px solid #2aa6d8}' +
    '#cfull .cfi input{flex:1;padding:16px;font-size:18px;border-radius:16px;border:1.5px solid #8a2be2;background:#050218;color:#fff;color-scheme:dark}' +
    '#cfull .cfi button{border:0;border-radius:16px;background:linear-gradient(90deg,#ff3d9a,#3d8bff);color:#fff;font-size:1.4rem;padding:0 22px;cursor:pointer}';
  document.head.appendChild(css);

  // ---- Chat plein écran ----
  var tmC = null;
  function fermerChat() { var o = document.getElementById('cfull'); if (o) o.remove(); clearInterval(tmC); tmC = null; }
  async function rafraichir() {
    if (!document.getElementById('cfull')) return;
    var r = await Promise.all([
      sb.from('profiles').select('id,pseudo,en_ligne,last_seen'),
      sb.from('messages').select('*').order('created_at', { ascending: false }).limit(60)]);
    var M = document.getElementById('cmsgs');
    if (!M) return;
    var P = r[0].data || [], on = function (p) { return p.en_ligne && p.last_seen && Date.now() - new Date(p.last_seen) < 180000; };
    document.getElementById('con').textContent = '🟢 ' + P.filter(on).length + '/' + P.length + ' en ligne';
    var bas = M.scrollHeight - M.scrollTop - M.clientHeight < 80;
    M.innerHTML = (r[1].data || []).reverse().map(function (x) {
      return '<div class="ms' + (x.user_id === U.id ? ' moi' : '') + '"><b>' + esc(x.pseudo || '?') + '</b> <small>' +
        new Date(x.created_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) + '</small><br>' + esc(x.contenu) + '</div>';
    }).join('') || '<small>Aucun message. Écris le premier !</small>';
    if (bas || !M.dataset.init) { M.scrollTop = M.scrollHeight; M.dataset.init = 1; }
  }
  async function envoyerPlein() {
    var i = document.getElementById('cmsg'), t = i.value.trim();
    if (!t) return;
    i.value = '';
    var e = (await sb.from('messages').insert({ user_id: U.id, pseudo: nomU(), contenu: t })).error;
    if (e) toast('Erreur : ' + e.message, 1); else { son([880, 1320]); rafraichir(); }
  }
  function chatPlein(focus) {
    if (document.getElementById('cfull')) return;
    var o = document.createElement('div'); o.id = 'cfull';
    o.innerHTML = '<div class="cfh"><b>💬 Chat</b><span id="con"></span><button onclick="fermerChat()">✕</button></div>' +
      '<div id="cmsgs"></div><div class="cfi"><input id="cmsg" placeholder="Écrire un message…" maxlength="300" enterkeyhint="send"><button onclick="envoyerPlein()">➤</button></div>';
    document.body.appendChild(o);
    var inp = document.getElementById('cmsg');
    inp.onkeydown = function (e) { if (e.key === 'Enter') envoyerPlein(); };
    rafraichir(); tmC = setInterval(rafraichir, 3000);
    if (focus) setTimeout(function () { inp.focus(); }, 60);
  }
  window.chatPlein = chatPlein; window.fermerChat = fermerChat; window.envoyerPlein = envoyerPlein;

  var _go = window.go;
  window.go = function () { fermerChat(); return _go.apply(this, arguments); };

  var _mChat = window.mChat;
  window.mChat = function (c) {
    _mChat(c);
    var s = document.getElementById('sg');
    if (s) s.insertAdjacentHTML('beforeend', BTN(562, 222, 70, 70, '⛶', 'chatPlein()', false, 'round'));
    var m = document.getElementById('msgs'); if (m) m.onclick = function () { chatPlein(); };
    var i = document.getElementById('msg'); if (i) i.onfocus = function () { this.blur(); chatPlein(true); };
  };

  // ---- Pronostic du Labo à H-1 ----
  var _laboH = window.laboH;
  window.laboH = async function (id, m) {
    var h = await _laboH(id, m);
    h = h.replace(/Buteur <b>/g, 'Buteurs probables <b>');
    if (h.indexOf('Pas de pronostic du Labo pour ce match') > -1 && m && m.date_match && !(m.termine || new Date(m.date_match) < Date.now())) {
      var dt = new Date(m.date_match) - Date.now();
      if (dt > 3600e3) {
        var q = new Date(new Date(m.date_match) - 3600e3).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
        return '<small>🤖 Le Labo Bot publie son pronostic 1 h avant le coup d\'envoi (vers ' + q + '), avec toutes les informations disponibles jusque-là.</small>';
      }
    }
    return h;
  };

  // ---- Hockey : nul possible à 60 minutes ----
  var _mMatch = window.mMatch;
  window.mMatch = async function (c) {
    await _mMatch(c);
    if (page !== 'match') return;
    var m = MS[mi]; if (!m || m.sport !== 'Hockey') return;
    var p = document.querySelector('#sg .pnl');
    if (p) p.insertAdjacentHTML('afterbegin', '<small>🏒 Hockey : le pronostic porte sur le résultat à 60 minutes. Un match nul est possible (il se joue ensuite en prolongation).' + (isAdmin() ? ' Administrateur : saisis le score à 60 minutes.' : '') + '</small>');
  };
})();
