import { formatPercent, formatPrice, gameFact, VIDEO_WORD, type GameRoundDto } from '@znyzhky/shared'
import { HEIGHT, SQUARES, squareAt, T, WIDTH } from './timeline'

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
/** Число з «₴» не розривається між рядками */
const nb = (s: string) => esc(s.replace(/ (?=₴|%|\d{3}\b)/g, '\u00a0'))
/** Зірочка не має чіплятись за крапки над «ї» */
const WORD = esc(VIDEO_WORD).replace('*', '<span class="star">*</span>')
const n2 = (x: number) => Math.round(x * 100) / 100

const CHART_W = 860
const CHART_H = 300

/** Справжня ціна по днях сходинками, закреслена пунктиром. Точка біжить по лінії разом із малюванням */
function chart(r: GameRoundDto): { svg: string; dot: string; oldY: number; priceY: number } {
  const low = Math.min(...r.history)
  const top = Math.max(r.oldPrice, ...r.history)
  const bottom = low - (top - low) * 0.3
  const y = (v: number) => n2(12 + (1 - (v - bottom) / (top - bottom || 1)) * (CHART_H - 24))
  const x = (i: number) => n2((i / Math.max(1, r.history.length - 1)) * CHART_W)
  const line = r.history.map((v, i) => (i === 0 ? `M0 ${y(v)}` : `H${x(i)} V${y(v)}`)).join(' ')
  const steps = r.history.flatMap((v, i) => {
    const prev = r.history[i - 1] ?? v
    const at = (i / Math.max(1, r.history.length - 1)) * 100
    return prev === v ? [[at, x(i), y(v)]] : [[Math.max(0, at - 0.01), x(i), y(prev)], [at, x(i), y(v)]]
  })
  return {
    oldY: y(r.oldPrice),
    priceY: y(r.price),
    dot: steps.map(([at, px, py]) => `${(at as number).toFixed(3)}%{transform:translate(${px}px,${py}px)}`).join(''),
    svg: `<svg width="${CHART_W}" height="${CHART_H}" viewBox="0 0 ${CHART_W} ${CHART_H}" style="overflow:visible;display:block">
      <line x1="0" x2="${CHART_W}" y1="${y(r.oldPrice)}" y2="${y(r.oldPrice)}" stroke="var(--dim)" stroke-width="5" stroke-dasharray="16 14"/>
      <g class="draw"><path d="${line} V${CHART_H} H0 Z" class="fill"/><path d="${line}" class="line" fill="none" stroke-width="10" stroke-linejoin="round" stroke-linecap="round"/></g>
      <g class="dot"><circle r="17" class="spot"/><circle r="8" fill="var(--bg)"/></g></svg>`,
  }
}

/** Рух: назва, коли починається, скільки триває. out без «both», щоб не чіпати елемент до свого часу */
const show = (at: number, name = 'in', dur = 0.35) => `${name} ${dur}s ${at}s cubic-bezier(.2,.9,.25,1) both`
const hide = (at: number, dur = 0.2) => `out ${dur}s ${at}s ease-in forwards`

const mark = (size: number) => `<svg width="${size}" height="${size}" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="var(--good)"/><path d="M9 16.5l4.5 4.5L23 11.5" fill="none" stroke="var(--bg)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`
const sign = (ok: boolean) => `<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="var(--bg)" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="${ok ? 'M5 12.5l4.5 4.5L19 7.5' : 'M6.5 6.5l11 11M17.5 6.5l-11 11'}"/></svg>`

/**
 * Одна сторінка на весь ролик: усі рухи — CSS-анімації на паузі, кадр отримуємо, виставивши їм час.
 * Важливе тримаємо між 150 і 1500 px по висоті й ближче до середини: зверху, знизу і праворуч застосунки
 * малюють свої кнопки й підписи.
 */
export function sceneHtml(r: GameRoundDto, day: string, photo: string, fontCss: string): string {
  const c = chart(r)
  const old = nb(formatPrice(r.oldPrice))
  const price = nb(formatPrice(r.price))
  const pct = nb(formatPercent(r.claimedPercent))
  const dayText = `${Number(day.slice(8))}.${day.slice(5, 7)}.${day.slice(0, 4)}`
  return `<!doctype html><html lang="uk"><meta charset="utf-8"><style>${fontCss}
:root{--bg:#0e1114;--card:#161a1e;--ink:#f3f5f7;--ink2:#c3cad2;--dim:#8c96a2;--good:#45c4af;--bad:#ff7a6e;--verdict:var(--${r.real ? 'good' : 'bad'})}
*{box-sizing:border-box;margin:0;padding:0;animation-play-state:paused!important}
body{width:${WIDTH}px;height:${HEIGHT}px;overflow:hidden;background:var(--bg);color:var(--ink);font-family:'Onest Variable',sans-serif;font-feature-settings:'tnum';position:relative}
.abs{position:absolute;left:110px;width:860px}
.main{position:absolute;inset:0;animation:${hide(T.outro)}}
@keyframes in{from{opacity:0;transform:translateY(40px)}}
@keyframes out{to{opacity:0}}
@keyframes slam{0%{opacity:0;transform:scale(1.9) rotate(-9deg)}60%{opacity:1;transform:scale(.95) rotate(-3deg)}100%{transform:scale(1) rotate(-3deg)}}
@keyframes pop{0%{opacity:0;transform:scale(.3)}70%{opacity:1;transform:scale(1.12)}}
@keyframes tick{0%{opacity:0;transform:scale(1.7)}25%,85%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(.8)}}
@keyframes strike{from{transform:scaleX(0)}}
@keyframes shrink{to{height:290px}}
@keyframes line{to{stroke:var(--verdict)}}
@keyframes spot{to{fill:var(--verdict)}}
@keyframes lift{to{transform:translateY(-350px)}}
@keyframes zoom{to{transform:scale(1.09)}}
@keyframes draw{from{clip-path:inset(-30px 100% -30px -30px)}to{clip-path:inset(-30px -30px -30px -30px)}}
@keyframes run{${c.dot}}
.brand{top:150px;display:flex;align-items:center;gap:16px;font-size:36px;font-weight:650;color:var(--ink2)}
.title{top:232px;height:196px;display:flex;align-items:center;font-size:84px;line-height:1.08;font-weight:850;letter-spacing:-.025em;text-wrap:balance}
.title b{color:var(--bad);font-weight:850;white-space:nowrap}.title i{font-style:normal;color:var(--good)}
.photo{top:452px;height:640px;border-radius:52px;background:#fff;overflow:hidden;animation:shrink .5s ${T.reveal}s cubic-bezier(.3,0,.1,1) forwards}
.photo img{width:100%;height:100%;object-fit:contain;padding:36px;animation:zoom ${T.stamp}s 0s linear both}
.info{top:1122px;animation:lift .5s ${T.reveal}s cubic-bezier(.3,0,.1,1) forwards}
.name{font-size:44px;line-height:1.22;font-weight:600;color:var(--ink2);display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.prices{margin-top:18px;display:flex;align-items:center;gap:30px;white-space:nowrap}
.price{font-size:112px;line-height:1.1;font-weight:850;letter-spacing:-.03em}
.old{position:relative;font-size:60px;font-weight:600;color:var(--dim)}
.old:after{content:'';position:absolute;left:-6px;right:-6px;top:51%;height:7px;border-radius:9px;background:var(--bad);transform-origin:left;animation:strike .35s .9s ease-out both}
.ask{top:1402px;display:flex;align-items:center;justify-content:space-between;animation:${show(T.question)},${hide(T.reveal)}}
.pill{width:340px;height:132px;border-radius:66px;line-height:126px;text-align:center;white-space:nowrap;font-size:42px;font-weight:800;color:var(--bg)}
.count{position:relative;width:130px;height:130px}
.count span{position:absolute;inset:0;display:grid;place-items:center;font-size:120px;font-weight:850}
.chart{top:1060px;height:${CHART_H}px;animation:${show(T.reveal + 0.15)}}
.star{margin:0 .03em 0 .09em}
.line{stroke:var(--ink);animation:line .25s ${T.stamp}s linear forwards}
.fill{fill:var(--ink);fill-opacity:.13;animation:spot .25s ${T.stamp}s linear forwards}
.spot{fill:var(--ink);animation:spot .25s ${T.stamp}s linear forwards}
.draw{animation:draw ${T.stamp - T.reveal - 0.5}s ${T.reveal + 0.5}s linear both}
.dot{animation:run ${T.stamp - T.reveal - 0.5}s ${T.reveal + 0.5}s linear both}
.tag{position:absolute;font-size:34px;font-weight:650;white-space:nowrap}
.days{top:1372px;display:flex;justify-content:space-between;font-size:30px;color:var(--dim);animation:${show(T.reveal + 0.15)}}
.fact{top:1428px;font-size:40px;line-height:1.28;font-weight:560;text-wrap:pretty;animation:${show(T.fact)}}
.stamp{color:var(--verdict);border:12px solid var(--verdict);border-radius:32px;padding:14px 38px 20px;font-size:${r.real ? 68 : 92}px;font-weight:900;text-transform:uppercase;white-space:nowrap;letter-spacing:-.01em;transform:rotate(-3deg);animation:slam .4s ${T.stamp}s ease-out both}
.end{top:470px;height:900px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:52px}
.end h2{font-size:112px;line-height:1.05;font-weight:850;letter-spacing:-.03em;animation:${show(T.outro + 0.15)}}
.squares{display:flex;flex-wrap:wrap;justify-content:center;gap:18px;width:560px}
.squares span{width:92px;height:92px;border-radius:22px;display:grid;place-items:center}
.end p{font-size:50px;line-height:1.3;font-weight:600;color:var(--ink2);animation:${show(T.outro + 0.6)}}
.bio{border-radius:70px;background:var(--good);color:var(--bg);padding:34px 60px;font-size:50px;font-weight:800;animation:${show(T.outro + 1, 'pop', 0.4)}}
.foot{display:flex;align-items:center;gap:18px;font-size:40px;font-weight:650;color:var(--ink2);animation:${show(T.outro + 0.3)}}
</style><body>
<div class="main">
  <div class="abs brand">${mark(48)}<span>Справжні знижки · ціни на ${dayText}</span></div>
  <div class="abs title" style="animation:${hide(T.question - 0.1, 0.15)}"><span>Магазин обіцяє <b>−${pct}</b>. Віримо?</span></div>
  <div class="abs title" style="animation:${show(T.question)},${hide(T.reveal, 0.15)}"><span>Це знижка чи <b>${WORD}</b>?</span></div>
  <div class="abs title" style="animation:${show(T.reveal + 0.1)},${hide(T.stamp, 0.08)}"><span>Ось як було насправді</span></div>
  <div class="abs title"><span class="stamp">${r.real ? 'Справжня знижка' : WORD}</span></div>
  <div class="abs photo"><img src="${photo}" alt=""></div>
  <div class="abs info"><p class="name">${nb(r.name)}</p><p class="prices"><span class="price">${price}</span><span class="old">${old}</span></p></div>
  <div class="abs ask"><span class="pill" style="background:var(--bad)">${WORD}</span><span class="count">${T.count.map((at, i) => `<span style="animation:tick .9s ${at}s linear both">${3 - i}</span>`).join('')}</span><span class="pill" style="background:var(--good)">знижка</span></div>
  <div class="abs chart">${c.svg}
    <span class="tag" style="left:0;top:${c.oldY + 12}px;color:var(--ink2);background:color-mix(in srgb,var(--bg) 78%,transparent);padding:0 10px;border-radius:10px">закреслена ${old}</span>
    <span class="tag" style="right:0;top:${c.priceY + 22}px;font-size:42px;font-weight:800;animation:${show(T.stamp - 0.1)}">${price}</span>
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
