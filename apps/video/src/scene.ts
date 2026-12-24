import { formatPercent, formatPrice, gameFact, VIDEO_WORD, type GameRoundDto } from '@znyzhky/shared'
import { HEIGHT, SQUARES, squareAt, T, WIDTH } from './timeline'

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
/** Число з «₴» не розривається між рядками */
const nb = (s: string) => esc(s.replace(/ (?=₴|%|\d{3}\b)/g, '\u00a0'))
/** Зірочка не має чіплятись за крапки над «ї» */
const WORD = esc(VIDEO_WORD).replace('*', '<span class="star">*</span>')
const n2 = (x: number) => Math.round(x * 100) / 100

const CHART_W = 860
const CHART_H = 250

/**
 * Справжня ціна кожного дня смужкою від нуля, закреслена пунктиром, як у грі на сайті. Смужки виростають одна
 * за одною, дні з нинішньою ціною яскраві: на вироку вони жовтіють або червоніють
 */
function chart(r: GameRoundDto): { svg: string; oldY: number } {
  const n = r.history.length
  const top = Math.max(r.oldPrice, ...r.history)
  const y = (v: number) => n2((1 - v / top) * CHART_H)
  const step = CHART_W / n
  const width = n2(step * 0.66)
  let now = n
  while (now > 0 && (r.history[now - 1] as number) <= r.price * 1.01) now--
  const grow = T.stamp - T.reveal - 0.8
  const bars = r.history.map((v, i) => {
    const at = n2(T.reveal + 0.4 + (i / n) * grow)
    return `<rect x="${n2(i * step)}" y="${y(v)}" width="${width}" height="${n2(CHART_H - y(v))}" class="${i < now ? 'was' : 'now'}" style="animation-delay:${at}s,${T.stamp}s"/>`
  })
  return {
    oldY: y(r.oldPrice),
    svg: `<svg width="${CHART_W}" height="${CHART_H}" viewBox="0 0 ${CHART_W} ${CHART_H}" style="overflow:visible;display:block">${bars.join('')}
      <line x1="0" x2="${CHART_W}" y1="${y(r.oldPrice)}" y2="${y(r.oldPrice)}" class="claim" stroke-width="5" stroke-dasharray="16 14"/></svg>`,
  }
}

/** Рух: назва, коли починається, скільки триває. out без «both», щоб не чіпати елемент до свого часу */
const show = (at: number, name = 'in', dur = 0.35) => `${name} ${dur}s ${at}s cubic-bezier(.2,.9,.25,1) both`
const hide = (at: number, dur = 0.2) => `out ${dur}s ${at}s ease-in forwards`

const mark = (size: number) => `<svg width="${size}" height="${size}" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="var(--good)"/><path d="M6 7h4v18H6zM12 7h2v18h-2zM16 7h4v18h-4zM22 16h4v9h-4z" fill="var(--bg)"/></svg>`
const sign = (ok: boolean) => `<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="var(--bg)" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="${ok ? 'M5 12.5l4.5 4.5L19 7.5' : 'M6.5 6.5l11 11M17.5 6.5l-11 11'}"/></svg>`

/**
 * Одна сторінка на весь ролик: усі рухи — CSS-анімації на паузі, кадр отримуємо, виставивши їм час.
 * Важливе тримаємо між 150 і 1500 px по висоті й ближче до середини: зверху, знизу і праворуч застосунки
 * малюють свої кнопки й підписи.
 */
export function sceneHtml(r: GameRoundDto, day: string, photo: string, fontCss: string, back: readonly number[] = [255, 255, 255]): string {
  const c = chart(r)
  const old = nb(formatPrice(r.oldPrice))
  const price = nb(formatPrice(r.price))
  const pct = nb(formatPercent(r.claimedPercent))
  const dayText = `${Number(day.slice(8))}.${day.slice(5, 7)}.${day.slice(0, 4)}`
  return `<!doctype html><html lang="uk"><meta charset="utf-8"><style>${fontCss}
/* Кольори сайту в темній темі: жовтий дістає лише справжня знижка */
:root{--bg:#0b0c0e;--ink:#f5f6f7;--ink2:#bcc1c8;--dim:#9097a0;--good:#ffe100;--bad:#ff6a52;--verdict:var(--${r.real ? 'good' : 'bad'})}
*{box-sizing:border-box;margin:0;padding:0;animation-play-state:paused!important}
body{width:${WIDTH}px;height:${HEIGHT}px;overflow:hidden;background:var(--bg);color:var(--ink);font-family:Fixel,sans-serif;font-stretch:87.5%;position:relative}
.wide,.title,.price,.old,.pill,.count,.stamp,.end h2,.bio{font-family:'Fixel Hryvnia',Fixel,sans-serif;font-stretch:100%;letter-spacing:-.03em}
.abs{position:absolute;left:110px;width:860px}
.main{position:absolute;inset:0;animation:${hide(T.outro)}}
@keyframes in{from{opacity:0;transform:translateY(40px)}}
@keyframes out{to{opacity:0}}
@keyframes slam{0%{opacity:0;transform:scale(1.9) rotate(-9deg)}60%{opacity:1;transform:scale(.95) rotate(-3deg)}100%{transform:scale(1) rotate(-3deg)}}
@keyframes pop{0%{opacity:0;transform:scale(.3)}70%{opacity:1;transform:scale(1.12)}}
@keyframes tick{0%{opacity:0;transform:scale(1.7)}25%,85%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(.8)}}
@keyframes strike{from{transform:scaleX(0)}}
@keyframes shrink{to{height:290px}}
@keyframes verdict{to{fill:var(--verdict)}}
@keyframes claim{to{stroke:var(--bad)}}
@keyframes grow{from{transform:scaleY(0)}}
@keyframes fill{from{clip-path:inset(100% 0 0 0)}to{clip-path:inset(0)}}
@keyframes dark{to{color:var(--bg)}}
@keyframes lift{to{transform:translateY(-350px)}}
@keyframes zoom{to{transform:scale(1.09)}}
.brand{top:150px;display:flex;align-items:center;gap:18px;font-size:38px;font-weight:600;color:var(--ink2)}
.title{top:232px;height:196px;display:flex;align-items:center;font-size:86px;line-height:1.08;font-weight:700;text-wrap:balance}
.title b{font-weight:700;white-space:nowrap}
.title .claimed{display:inline-block;border:6px solid;border-radius:22px;padding:0 16px 4px 12px;line-height:1.02}
.photo{top:452px;height:640px;border-radius:56px;background:rgb(${back.join()});overflow:hidden;animation:shrink .5s ${T.reveal}s cubic-bezier(.3,0,.1,1) forwards}
.photo img{width:100%;height:100%;object-fit:contain;padding:36px;animation:zoom ${T.stamp}s 0s linear both}
.info{top:1122px;animation:lift .5s ${T.reveal}s cubic-bezier(.3,0,.1,1) forwards}
.name{font-size:46px;line-height:1.2;font-weight:500;color:var(--ink2);display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.prices{margin-top:18px;display:flex;align-items:center;gap:46px;white-space:nowrap}
.price{position:relative;z-index:0;font-size:120px;line-height:1.1;font-weight:750;letter-spacing:-.035em${r.real ? `;animation:dark .15s ${T.stamp + 0.1}s linear forwards` : ''}}
${r.real ? `.price:before{content:'';position:absolute;z-index:-1;inset:4px -24px -2px;border-radius:28px;background:var(--good);animation:fill .3s ${T.stamp}s cubic-bezier(.2,.9,.25,1) both}` : ''}
.old{position:relative;font-size:60px;font-weight:600;color:var(--dim)}
.old:after{content:'';position:absolute;left:-6px;right:-6px;top:51%;height:7px;border-radius:9px;background:var(--bad);transform-origin:left;animation:strike .35s .9s ease-out both}
.ask{top:1402px;display:flex;align-items:center;justify-content:space-between;animation:${show(T.question)},${hide(T.reveal)}}
.pill{width:340px;height:132px;border-radius:40px;line-height:124px;text-align:center;white-space:nowrap;font-size:48px;font-weight:700;color:var(--bg)}
.count{position:relative;width:130px;height:130px}
.count span{position:absolute;inset:0;display:grid;place-items:center;padding-bottom:12px;font-size:124px;line-height:1;font-weight:750}
.chart{top:1112px;height:${CHART_H}px;animation:${show(T.reveal + 0.15)}}
.star{margin:0 .03em 0 .09em}
.was,.now{fill:var(--ink);transform-box:fill-box;transform-origin:bottom;animation:grow .3s cubic-bezier(.2,.9,.25,1) both}
.was{fill-opacity:.28}
.now{animation:grow .3s cubic-bezier(.2,.9,.25,1) both,verdict .25s linear forwards}
.claim{stroke:var(--dim)${r.real ? '' : `;animation:claim .25s ${T.stamp}s linear forwards`}}
.old-tag{position:absolute;left:0;bottom:calc(100% + 10px);font-size:36px;line-height:1;font-weight:600;white-space:nowrap;color:var(--ink2)}
.days{top:1374px;display:flex;justify-content:space-between;font-size:30px;color:var(--dim);animation:${show(T.reveal + 0.15)}}
.fact{top:1430px;font-size:42px;line-height:1.26;font-weight:500;text-wrap:pretty;animation:${show(T.fact)}}
.stamp{background:var(--verdict);color:var(--bg);border-radius:34px;padding:${r.real ? '26px 40px 34px' : '20px 44px 36px'};font-size:${r.real ? 88 : 122}px;line-height:1;font-weight:750;white-space:nowrap;transform:rotate(-3deg);animation:slam .4s ${T.stamp}s ease-out both}
.end{top:470px;height:900px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:52px}
.end h2{font-size:118px;line-height:1.02;font-weight:700;letter-spacing:-.035em;animation:${show(T.outro + 0.15)}}
.squares{display:flex;flex-wrap:wrap;justify-content:center;gap:18px;width:560px}
.squares span{width:92px;height:92px;border-radius:22px;display:grid;place-items:center}
.end p{font-size:50px;line-height:1.3;font-weight:500;color:var(--ink2);animation:${show(T.outro + 0.6)}}
.bio{border-radius:40px;background:var(--good);color:var(--bg);padding:32px 54px 38px;font-size:52px;line-height:1.1;font-weight:700;animation:${show(T.outro + 1, 'pop', 0.4)}}
.foot{display:flex;align-items:center;gap:20px;font-size:42px;font-weight:600;color:var(--ink2);animation:${show(T.outro + 0.3)}}
</style><body>
<div class="main">
  <div class="abs brand">${mark(48)}<span>Справжні знижки · ціни на ${dayText}</span></div>
  <div class="abs title" style="animation:${hide(T.question - 0.1, 0.15)}"><span>Магазин обіцяє <b class="claimed">−${pct}</b> Віримо?</span></div>
  <div class="abs title" style="animation:${show(T.question)},${hide(T.reveal, 0.15)}"><span>Це знижка чи <b>${WORD}</b>?</span></div>
  <div class="abs title" style="animation:${show(T.reveal + 0.1)},${hide(T.stamp, 0.08)}"><span>Ось як було насправді</span></div>
  <div class="abs title"><span class="stamp">${r.real ? 'Справжня знижка' : WORD}</span></div>
  <div class="abs photo"><img src="${photo}" alt=""></div>
  <div class="abs info"><p class="name">${nb(r.name)}</p><p class="prices"><span class="price">${price}</span><span class="old">${old}</span></p></div>
  <div class="abs ask"><span class="pill" style="background:var(--ink)">${WORD}</span><span class="count">${T.count.map((at, i) => `<span style="animation:tick .9s ${at}s linear both">${3 - i}</span>`).join('')}</span><span class="pill" style="background:var(--good)">знижка</span></div>
  <div class="abs chart">${c.svg}
    <span class="old-tag" style="margin-bottom:-${c.oldY}px">закреслена ${old}</span>
  </div>
  <div class="abs days"><span>${r.history.length} дн. тому</span><span>сьогодні</span></div>
  <p class="abs fact">${nb(gameFact(r))}</p>
</div>
<div class="abs end">
  <h2>А скільки вгадаєш ти?</h2>
  <div class="squares">${SQUARES.map((ok, i) => `<span style="background:var(--${ok ? 'good' : 'bad'});animation:pop .3s ${squareAt(i)}s ease-out both">${sign(ok)}</span>`).join('')}</div>
  <p>Щодня 10 нових товарів</p>
  <span class="bio">Гра за посиланням у профілі</span>
  <div class="foot">${mark(52)}Справжні знижки</div>
</div>
</body></html>`
}
