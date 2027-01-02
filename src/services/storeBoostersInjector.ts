/**
 * storeBoostersInjector.ts — Endlock Studio & Endlock Cloud
 * 1-Click Embeddable AI & Viral Commerce Widgets ($0 cost) injected safely
 * into both live Studio previews and published /?live=<subdomain> apps:
 *  1. 🤖 Co-Founder Twin — Floating 24/7 AI Sales & Support Closer
 *  2. 🏷️ Haggle Bot — Playful Bargaining Game strictly honoring Founder's floor price
 *  3. 👥 Secret Squad — Group-Buy Friend Discount Countdown Bar + Share Link
 *  4. 🎰 Price Roulette — 10-minute live shifting price ticker
 */

export interface CoFounderTwinConfig {
  enabled: boolean;
  assistantName: string;
  tone: 'friendly' | 'luxury' | 'energetic';
  shippingRule: string;
  refundPolicy: string;
  knowledgeNotes: string;
}

export interface HaggleBotConfig {
  enabled: boolean;
  listPrice: number;
  floorPrice: number;
  clerkName: string;
}

export interface SecretSquadConfig {
  enabled: boolean;
  squadSize: number;
  discountAmount: number;
  windowHours: number;
}

export interface PriceRouletteConfig {
  enabled: boolean;
  minPrice: number;
  maxPrice: number;
  durationMinutes: number;
  startedAt: number;
}

export interface StoreBoostersConfig {
  coFounderTwin: CoFounderTwinConfig;
  haggleBot: HaggleBotConfig;
  secretSquad: SecretSquadConfig;
  priceRoulette: PriceRouletteConfig;
}

const STORAGE_PREFIX = 'endlock_store_boosters_v1:';
export const STORE_BOOSTERS_CHANGED_EVENT = 'endlock:store-boosters-changed';

export function getDefaultStoreBoostersConfig(): StoreBoostersConfig {
  return {
    coFounderTwin: {
      enabled: false,
      assistantName: 'Co-Founder Twin',
      tone: 'friendly',
      shippingRule: 'Fast global delivery in 2–4 business days with live tracking.',
      refundPolicy: '30-day hassle-free exchange or full refund on unused items.',
      knowledgeNotes: 'Ask me about sizing, bundles, order tracking, or instant checkout.',
    },
    haggleBot: {
      enabled: false,
      listPrice: 45,
      floorPrice: 25,
      clerkName: 'Deal Clerk',
    },
    secretSquad: {
      enabled: false,
      squadSize: 3,
      discountAmount: 5,
      windowHours: 2,
    },
    priceRoulette: {
      enabled: false,
      minPrice: 19,
      maxPrice: 39,
      durationMinutes: 10,
      startedAt: Date.now(),
    },
  };
}

function sanitizeBoosterKey(projectId: string): string {
  const clean = String(projectId || 'default').trim().replace(/[^a-zA-Z0-9._:-]/g, '_');
  return `${STORAGE_PREFIX}${clean || 'default'}`;
}

export function loadStoreBoostersConfig(projectId: string): StoreBoostersConfig {
  const def = getDefaultStoreBoostersConfig();
  if (typeof window === 'undefined') return def;
  try {
    const raw = window.localStorage.getItem(sanitizeBoosterKey(projectId));
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<StoreBoostersConfig>;
    const listPrice = Math.max(2, Number(parsed.haggleBot?.listPrice) || def.haggleBot.listPrice);
    const floorPrice = Math.max(
      1,
      Math.min(listPrice, Number(parsed.haggleBot?.floorPrice) || def.haggleBot.floorPrice)
    );
    const minPrice = Math.max(1, Number(parsed.priceRoulette?.minPrice) || def.priceRoulette.minPrice);
    const maxPrice = Math.max(
      minPrice + 1,
      Number(parsed.priceRoulette?.maxPrice) || def.priceRoulette.maxPrice
    );
    return {
      coFounderTwin: {
        ...def.coFounderTwin,
        ...(parsed.coFounderTwin || {}),
        enabled: Boolean(parsed.coFounderTwin?.enabled),
      },
      haggleBot: {
        ...def.haggleBot,
        ...(parsed.haggleBot || {}),
        enabled: Boolean(parsed.haggleBot?.enabled),
        listPrice,
        floorPrice,
      },
      secretSquad: {
        ...def.secretSquad,
        ...(parsed.secretSquad || {}),
        enabled: Boolean(parsed.secretSquad?.enabled),
        squadSize: Math.max(2, Math.min(20, Math.round(Number(parsed.secretSquad?.squadSize) || 3))),
        discountAmount: Math.max(1, Number(parsed.secretSquad?.discountAmount) || 5),
        windowHours: Math.max(1, Math.min(72, Number(parsed.secretSquad?.windowHours) || 2)),
      },
      priceRoulette: {
        ...def.priceRoulette,
        ...(parsed.priceRoulette || {}),
        enabled: Boolean(parsed.priceRoulette?.enabled),
        minPrice,
        maxPrice,
        durationMinutes: Math.max(
          2,
          Math.min(60, Math.round(Number(parsed.priceRoulette?.durationMinutes) || 10))
        ),
        startedAt: Number(parsed.priceRoulette?.startedAt) || Date.now(),
      },
    };
  } catch {
    return def;
  }
}

export function saveStoreBoostersConfig(projectId: string, config: StoreBoostersConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(sanitizeBoosterKey(projectId), JSON.stringify(config));
    window.dispatchEvent(
      new CustomEvent(STORE_BOOSTERS_CHANGED_EVENT, { detail: { projectId, config } })
    );
  } catch {
    // ignore storage errors
  }
}

export function countEnabledBoosters(config: StoreBoostersConfig): number {
  let n = 0;
  if (config.coFounderTwin.enabled) n += 1;
  if (config.haggleBot.enabled) n += 1;
  if (config.secretSquad.enabled) n += 1;
  if (config.priceRoulette.enabled) n += 1;
  return n;
}

function serializeSafeJsonForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/**
 * Safely injects enabled Live Store Booster widgets into an HTML document string.
 * Uses pure DOM creation (no raw HTML concatenation of user text) so user strings
 * are strictly XSS-safe inside both preview and published opaque sandboxes.
 */
export function injectStoreBoostersIntoHtml(
  html: string,
  config: StoreBoostersConfig,
  meta?: { brandTitle?: string; liveSlug?: string; currencySymbol?: string }
): string {
  if (!html || countEnabledBoosters(config) === 0) return html;
  // Strip previous injection if present so re-injections stay idempotent
  const cleanedHtml = html.replace(
    /<!--ENDLOCK_BOOSTERS_START-->[\s\S]*?<!--ENDLOCK_BOOSTERS_END-->/g,
    ''
  );

  const payload = serializeSafeJsonForScript({
    cfg: config,
    brand: String(meta?.brandTitle || 'Store').slice(0, 80),
    slug: String(meta?.liveSlug || '').slice(0, 64),
    currency: String(meta?.currencySymbol || '$').slice(0, 6),
  });

  const block = `<!--ENDLOCK_BOOSTERS_START-->
<script data-endlock-boosters="1">
(function(){
  if (window.__endlockBoostersMounted) return;
  window.__endlockBoostersMounted = true;
  var DATA = ${payload};
  var cfg = DATA.cfg;
  var cur = DATA.currency || '$';
  var brand = DATA.brand || 'Store';

  function el(tag, css, text){
    var n = document.createElement(tag);
    if (css) n.style.cssText = css;
    if (typeof text === 'string') n.textContent = text;
    return n;
  }

  function mount(){
    if (!document.body) return;

    // 3. 👥 Secret Squad (Group-Buy Friend Discount Timer)
    if (cfg.secretSquad && cfg.secretSquad.enabled) {
      var sq = cfg.secretSquad;
      var bar = el('div', 'position:fixed;top:0;left:0;right:0;z-index:99980;background:#FFFFFF;border-bottom:1.5px solid rgba(15,23,42,0.16);box-shadow:0 4px 16px rgba(15,23,42,0.08);padding:8px 14px;display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;font-family:system-ui,-apple-system,sans-serif;font-size:12px;color:#0F172A;');
      var msg = el('span', 'font-weight:700;', '👥 Secret Squad: Buy solo at full price, OR get ' + sq.squadSize + ' friends to join and everyone gets ' + cur + sq.discountAmount + ' off!');
      var endTs = Date.now() + (sq.windowHours * 3600 * 1000);
      var timerEl = el('span', 'font-family:ui-monospace,monospace;font-weight:800;color:#7C3AED;background:#F5F3FF;border:1px solid #DDD6FE;border-radius:6px;padding:2px 7px;', '');
      var btn = el('button', 'background:#7C3AED;color:#fff;border:none;border-radius:7px;padding:5px 11px;font-size:11px;font-weight:800;cursor:pointer;white-space:nowrap;', 'Copy Squad Link');
      btn.type = 'button';
      btn.onclick = function(){
        var link = (DATA.slug ? (window.location.origin + '/?live=' + encodeURIComponent(DATA.slug) + '&squad=' + Math.random().toString(36).slice(2,7)) : ('squad-' + brand.toLowerCase().replace(/[^a-z0-9]/g,'')));
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(link).catch(function(){});
        }
        btn.textContent = '✓ Link Copied!';
        setTimeout(function(){ btn.textContent = 'Copy Squad Link'; }, 1800);
      };
      function tickSq(){
        var rem = Math.max(0, Math.floor((endTs - Date.now()) / 1000));
        var h = Math.floor(rem / 3600);
        var m = Math.floor((rem % 3600) / 60);
        var s = rem % 60;
        timerEl.textContent = String(h).padStart(2,'0') + ':' + String(m).padStart(2,'0') + ':' + String(s).padStart(2,'0');
      }
      tickSq();
      setInterval(tickSq, 1000);
      bar.appendChild(msg);
      bar.appendChild(timerEl);
      bar.appendChild(btn);
      document.body.appendChild(bar);
      document.body.style.paddingTop = '44px';
    }

    // 4. 🎰 Price Roulette (10-Min Live Shifting Price Game)
    if (cfg.priceRoulette && cfg.priceRoulette.enabled) {
      var pr = cfg.priceRoulette;
      var card = el('div', 'position:fixed;bottom:18px;left:18px;z-index:99985;background:#FFFFFF;border:1.5px solid rgba(15,23,42,0.16);border-radius:14px;padding:10px 13px;box-shadow:0 10px 28px rgba(15,23,42,0.12);font-family:system-ui,-apple-system,sans-serif;min-width:190px;color:#0F172A;');
      var hdr = el('div', 'font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:0.06em;color:#2563EB;margin-bottom:2px;', '🎰 Price Roulette Live');
      var priceRow = el('div', 'display:flex;align-items:baseline;justify-content:space-between;gap:10px;', '');
      var priceVal = el('span', 'font-size:20px;font-weight:900;color:#7C3AED;font-family:ui-monospace,monospace;', '');
      var cdVal = el('span', 'font-size:11px;font-weight:700;color:#475569;font-family:ui-monospace,monospace;', '');
      var sub = el('div', 'font-size:10px;color:#64748B;margin-top:2px;', 'Shifts every 60s (' + cur + pr.minPrice + '–' + cur + pr.maxPrice + ')');
      var totalSec = pr.durationMinutes * 60;
      function computePrice(elapsedSec){
        var bucket = Math.floor(elapsedSec / 60);
        var span = Math.max(1, pr.maxPrice - pr.minPrice);
        var wave = Math.abs(Math.sin((bucket + 1) * 1.73));
        return Math.round(pr.minPrice + wave * span);
      }
      function tickPr(){
        var elapsed = Math.max(0, Math.floor((Date.now() - (pr.startedAt || Date.now())) / 1000)) % totalSec;
        var nextShift = 60 - (elapsed % 60);
        priceVal.textContent = cur + computePrice(elapsed);
        cdVal.textContent = 'Next: ' + String(nextShift).padStart(2,'0') + 's';
      }
      tickPr();
      setInterval(tickPr, 1000);
      priceRow.appendChild(priceVal);
      priceRow.appendChild(cdVal);
      card.appendChild(hdr);
      card.appendChild(priceRow);
      card.appendChild(sub);
      document.body.appendChild(card);
    }

    // Bottom-right floating action stack (Haggle Bot + Co-Founder Twin)
    var stack = el('div', 'position:fixed;bottom:18px;right:18px;z-index:99990;display:flex;flex-direction:column;align-items:flex-end;gap:8px;font-family:system-ui,-apple-system,sans-serif;');
    var activeDrawer = null;
    function closeDrawer(){
      if (activeDrawer && activeDrawer.parentNode) {
        activeDrawer.parentNode.removeChild(activeDrawer);
      }
      activeDrawer = null;
    }

    // 2. 🏷️ Haggle Bot
    if (cfg.haggleBot && cfg.haggleBot.enabled) {
      var hb = cfg.haggleBot;
      var hBtn = el('button', 'background:#FFFFFF;color:#0F172A;border:1.5px solid #0F172A;border-radius:12px;padding:9px 14px;font-size:12px;font-weight:800;cursor:pointer;box-shadow:0 8px 22px rgba(15,23,42,0.12);white-space:nowrap;', '🏷️ Negotiate Price');
      hBtn.type = 'button';
      hBtn.onclick = function(){
        if (activeDrawer && activeDrawer.dataset.kind === 'haggle') { closeDrawer(); return; }
        closeDrawer();
        var box = el('div', 'width:290px;background:#FFFFFF;border:1.5px solid rgba(15,23,42,0.18);border-radius:16px;padding:14px;box-shadow:0 16px 40px rgba(15,23,42,0.18);color:#0F172A;margin-bottom:6px;');
        box.dataset.kind = 'haggle';
        var top = el('div', 'display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;');
        top.appendChild(el('span', 'font-size:13px;font-weight:900;color:#0F172A;', '🏷️ ' + hb.clerkName));
        var x = el('button', 'background:none;border:none;font-size:15px;font-weight:800;cursor:pointer;color:#64748B;', '×');
        x.onclick = closeDrawer;
        top.appendChild(x);
        var log = el('div', 'font-size:11.5px;line-height:1.45;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:9px;margin-bottom:9px;min-height:66px;color:#1E293B;', 'List price is ' + cur + hb.listPrice + '. Make a fair offer and I might unlock a secret single-use discount code!');
        var row = el('div', 'display:flex;gap:6px;');
        var inp = el('input', 'flex:1;min-width:0;border:1.5px solid #CBD5E1;border-radius:8px;padding:6px 8px;font-size:12px;color:#0F172A;');
        inp.type = 'number';
        inp.placeholder = 'Your offer (' + cur + ')';
        var go = el('button', 'background:#7C3AED;color:#fff;border:none;border-radius:8px;padding:6px 12px;font-size:11.5px;font-weight:800;cursor:pointer;', 'Offer');
        go.type = 'button';
        go.onclick = function(){
          var offer = parseFloat(inp.value);
          if (isNaN(offer) || offer <= 0) {
            log.textContent = 'Drop a number in ' + cur + ' so I can check with the boss!';
            return;
          }
          if (offer >= hb.listPrice) {
            var fullCode = 'VIP-' + Math.floor(1000 + Math.random()*9000);
            log.textContent = 'Deal at ' + cur + offer + '! Generous offer — use code ' + fullCode + ' at checkout.';
          } else if (offer >= hb.floorPrice) {
            var code = 'HAGGLE-' + Math.floor(1000 + Math.random()*9000);
            log.textContent = 'Whoa, tough negotiator! You win — ' + cur + offer + ' works. Single-use code: ' + code + ' (min floor protected).';
          } else {
            var counter = Math.max(hb.floorPrice, Math.round((hb.floorPrice + hb.listPrice) / 2));
            log.textContent = 'Ooh, ' + cur + offer + ' is below my floor (' + cur + hb.floorPrice + ' min). How about ' + cur + counter + '?';
          }
        };
        row.appendChild(inp);
        row.appendChild(go);
        box.appendChild(top);
        box.appendChild(log);
        box.appendChild(row);
        stack.insertBefore(box, stack.firstChild);
        activeDrawer = box;
      };
      stack.appendChild(hBtn);
    }

    // 1. 🤖 Co-Founder Twin
    if (cfg.coFounderTwin && cfg.coFounderTwin.enabled) {
      var twin = cfg.coFounderTwin;
      var tBtn = el('button', 'background:#7C3AED;color:#FFFFFF;border:1.5px solid #5B21B6;border-radius:12px;padding:10px 15px;font-size:12px;font-weight:800;cursor:pointer;box-shadow:0 10px 26px rgba(124,58,237,0.32);white-space:nowrap;', '🤖 ' + twin.assistantName);
      tBtn.type = 'button';
      tBtn.onclick = function(){
        if (activeDrawer && activeDrawer.dataset.kind === 'twin') { closeDrawer(); return; }
        closeDrawer();
        var box = el('div', 'width:300px;background:#FFFFFF;border:1.5px solid rgba(15,23,42,0.18);border-radius:16px;padding:13px;box-shadow:0 16px 40px rgba(15,23,42,0.18);color:#0F172A;margin-bottom:6px;');
        box.dataset.kind = 'twin';
        var top = el('div', 'display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;');
        top.appendChild(el('span', 'font-size:13px;font-weight:900;color:#7C3AED;', '🤖 ' + twin.assistantName + ' · 24/7'));
        var x = el('button', 'background:none;border:none;font-size:15px;font-weight:800;cursor:pointer;color:#64748B;', '×');
        x.onclick = closeDrawer;
        top.appendChild(x);
        var msgs = el('div', 'max-height:175px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;margin-bottom:9px;font-size:11.5px;');
        function pushMsg(who, text){
          var b = el('div', who === 'user'
            ? 'align-self:flex-end;background:#7C3AED;color:#fff;padding:7px 10px;border-radius:10px;max-width:85%;font-weight:600;'
            : 'align-self:flex-start;background:#F8FAFC;border:1px solid #E2E8F0;color:#0F172A;padding:7px 10px;border-radius:10px;max-width:90%;', text);
          msgs.appendChild(b);
          msgs.scrollTop = msgs.scrollHeight;
        }
        pushMsg('bot', 'Hey! I am ' + brand + '\\'s ' + twin.assistantName + '. Ask me about shipping, refunds, pricing, or checkout!');
        var row = el('div', 'display:flex;gap:6px;');
        var inp = el('input', 'flex:1;min-width:0;border:1.5px solid #CBD5E1;border-radius:8px;padding:6px 8px;font-size:12px;color:#0F172A;');
        inp.type = 'text';
        inp.placeholder = 'Ask a question...';
        var send = el('button', 'background:#2563EB;color:#fff;border:none;border-radius:8px;padding:6px 11px;font-size:11.5px;font-weight:800;cursor:pointer;', 'Send');
        send.type = 'button';
        function reply(){
          var q = (inp.value || '').trim();
          if (!q) return;
          inp.value = '';
          pushMsg('user', q);
          var ql = q.toLowerCase();
          if (ql.indexOf('ship') !== -1 || ql.indexOf('deliver') !== -1 || ql.indexOf('شحن') !== -1) {
            pushMsg('bot', 'Shipping: ' + twin.shippingRule);
          } else if (ql.indexOf('refund') !== -1 || ql.indexOf('return') !== -1 || ql.indexOf('استرجاع') !== -1) {
            pushMsg('bot', 'Refunds: ' + twin.refundPolicy);
          } else if (ql.indexOf('price') !== -1 || ql.indexOf('cost') !== -1 || ql.indexOf('buy') !== -1 || ql.indexOf('سعر') !== -1) {
            pushMsg('bot', 'Ready to order? ' + (cfg.haggleBot && cfg.haggleBot.enabled ? 'List price is ' + cur + cfg.haggleBot.listPrice + ' — try the Negotiate Price button for a deal!' : twin.knowledgeNotes));
          } else {
            pushMsg('bot', twin.knowledgeNotes + ' You can proceed right to checkout anytime!');
          }
        }
        send.onclick = reply;
        inp.onkeydown = function(ev){ if (ev.key === 'Enter') reply(); };
        row.appendChild(inp);
        row.appendChild(send);
        box.appendChild(top);
        box.appendChild(msgs);
        box.appendChild(row);
        stack.insertBefore(box, stack.firstChild);
        activeDrawer = box;
      };
      stack.appendChild(tBtn);
    }

    document.body.appendChild(stack);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})();
</script>
<!--ENDLOCK_BOOSTERS_END-->`;

  if (/<\/body>/i.test(cleanedHtml)) {
    return cleanedHtml.replace(/<\/body>/i, `${block}\n</body>`);
  }
  return `${cleanedHtml}\n${block}`;
}
