// ==UserScript==
// @name         OASIS Hunt Bot (ตัวโหลด)
// @namespace    oab-loader
// @version      1.0.1
// @description  Takes the newest bot from the owner's private GitHub repository each time the game is opened
// @match        https://play.oasis-afterlife.com/*
// @run-at       document-idle
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_registerMenuCommand
// @connect      api.github.com
// @updateURL    https://raw.githubusercontent.com/phuthanet-Dev/oab-loader/main/oab-loader.user.js
// @downloadURL  https://raw.githubusercontent.com/phuthanet-Dev/oab-loader/main/oab-loader.user.js
// @noframes
// ==/UserScript==

// The token stays in Tampermonkey's own storage, which the game's page cannot read. It goes to GitHub only.
(function () {
  'use strict';

  const FILE = 'https://api.github.com/repos/phuthanet-Dev/oab/contents/oab-bot.user.js?ref=main';
  const TOKEN = /^(github_pat_|gh[a-z]_)\w+$/;
  const LONGEST = 10000;  // ms to wait for GitHub before the kept bot is used
  const SHOWN = 15000;    // ms that a message stays
  const HEAD = '// ==UserScript==', NAME = /^\/\/ @namespace +oab-bot$/m;
  const ASK = 'วางรหัสอ่าน GitHub (token) ของบอท ใส่ครั้งเดียวในเครื่องนี้';

  function tell(text) {
    const box = document.createElement('div');
    box.textContent = `🤖 ${text}`;
    box.style.cssText = 'position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:2147483647;max-width:90vw;padding:8px 14px;border-radius:8px;background:#1b1528;color:#ffe9b8;border:1px solid #f0bd4a;font:14px sans-serif';
    document.body.append(box);
    setTimeout(() => box.remove(), SHOWN);
  }

  /** The bot, whole and readable as a script. It is only read here, not run. */
  function isBot(code) {
    if (typeof code !== 'string' || !code.startsWith(HEAD) || !NAME.test(code)) return false;
    try {
      return Boolean(new Function(`${code}\n`));
    } catch (err) {
      console.warn('[oab-loader] what GitHub sent is no script:', err.message);
      return false;
    }
  }

  /** Runs it as a part of the game's page, where the bot works. */
  function run(code, from) {
    const script = document.createElement('script');
    script.textContent = code;
    document.head.append(script);
    script.remove();
    console.info(`[oab-loader] bot ${(/@version +(\S+)/.exec(code) || [])[1]} from ${from}`);
  }

  const etagOf = (headers) => (/^etag: *(.+?)\s*$/im.exec(headers || '') || [])[1];

  /** { status, code, etag }; status 0 when GitHub cannot be reached. */
  const fetchBot = (token, etag) => new Promise((done) => {
    const none = () => done({ status: 0 });
    GM_xmlhttpRequest({
      method: 'GET', url: FILE, anonymous: true, timeout: LONGEST,
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github.raw+json', ...(etag ? { 'If-None-Match': etag } : {}) },
      onload: ({ status, responseText, responseHeaders }) => done({ status, code: responseText, etag: etagOf(responseHeaders) }),
      onerror: none, ontimeout: none, onabort: none,
    });
  });

  function whyNot(status) {
    if (status === 401) return 'รหัสอ่าน GitHub ผิดหรือหมดอายุ ใส่ใหม่ได้ที่เมนูของ Tampermonkey';
    if (status === 403 || status === 404) return 'รหัสอ่าน GitHub ไม่มีสิทธิ์อ่าน repo ของบอท';
    if (status === 200) return 'ไฟล์บอทบน GitHub ไม่สมบูรณ์';
    return 'ติดต่อ GitHub ไม่ได้';
  }

  async function load(token) {
    const kept = GM_getValue('bot', null), { status, code, etag } = await fetchBot(token, kept && kept.etag);
    if (status === 304 && kept) { run(kept.code, 'this computer, nothing newer'); return; }
    if (status === 200 && isBot(code)) {
      GM_setValue('bot', { code, etag });
      run(code, 'GitHub');
      return;
    }
    tell(`${whyNot(status)} · ${kept ? 'ใช้บอทรุ่นที่เก็บไว้ไปก่อน' : 'ยังไม่มีบอทในเครื่องนี้'}`);
    if (kept) run(kept.code, 'this computer');
  }

  const start = (token) => load(token).catch((err) => { console.error('[oab-loader]', err); tell('โหลดบอทไม่สำเร็จ ลองโหลดหน้าใหม่'); });

  function ask() {
    const typed = prompt(ASK);
    GM_setValue('asked', true);
    if (typed === null) return;
    const token = typed.trim();
    if (!TOKEN.test(token)) { tell('นี่ไม่ใช่รหัสอ่าน GitHub รหัสขึ้นต้นด้วย github_pat_'); return; }
    GM_setValue('token', token);
    start(token);
  }

  function forget() {
    ['token', 'bot', 'asked'].forEach((key) => GM_deleteValue(key));
    tell('ลบรหัสและบอทออกจากเครื่องนี้แล้ว');
  }

  GM_registerMenuCommand('ใส่รหัสอ่าน GitHub', ask);
  GM_registerMenuCommand('ลบรหัสและบอทออกจากเครื่องนี้', forget);
  const token = GM_getValue('token', '');
  if (token) start(token);
  else if (!GM_getValue('asked', false)) ask();
})();
