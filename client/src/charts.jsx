// Gráficos em SVG, sem biblioteca externa.
// Cores: entradas = azul, saídas = laranja, em todas as telas (a cor segue a entidade).
// O que ainda não foi realizado (a receber, a pagar, projeção) usa a mesma cor, mais clara.
import { useLayoutEffect, useRef, useState } from 'react';
import { brl, brlCurto, mesCurto, nomeMes, maiuscula } from './util.js';

function useLargura() {
  const ref = useRef(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setW(Math.floor(e.contentRect.width)));
    ro.observe(el);
    setW(Math.floor(el.clientWidth));
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

// Eixo com números redondos (0, 5 mil, 10 mil...).
function escala(min, max, divisoes = 4) {
  const amplitude = Math.max(max - Math.min(0, min), 1);
  const bruto = amplitude / divisoes;
  const pot = 10 ** Math.floor(Math.log10(bruto));
  const f = bruto / pot;
  const passo = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * pot;
  const piso = min < 0 ? Math.floor(min / passo) * passo : 0;
  const teto = Math.max(passo, Math.ceil(max / passo) * passo);
  const ticks = [];
  for (let v = piso; v <= teto + passo / 2; v += passo) ticks.push(Math.round(v * 100) / 100);
  return { piso, teto, ticks };
}

// Retângulo com o topo arredondado e a base reta (a barra "nasce" da linha de base).
function topo(x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, h, w / 2));
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`;
}

function Coluna({ x, w, y, real, prev, classe }) {
  const base = y(0);
  const hReal = base - y(real);
  const hPrev = base - y(prev);
  const vao = hReal > 0.5 && hPrev > 0.5 ? 2 : 0;
  return (
    <>
      {hReal > 0.5 && <path d={topo(x, base - hReal, w, hReal, hPrev > 0.5 ? 0 : 4)} className={`barra ${classe}`} />}
      {hPrev > 0.5 && <path d={topo(x, base - hReal - vao - hPrev, w, hPrev, 4)} className={`barra ${classe} prev`} />}
    </>
  );
}

const rotuloMes = (s, i) => `${mesCurto(s.mes)}${i === 0 || s.mes.endsWith('-01') ? ` ${s.mes.slice(2, 4)}` : ''}`;

// ------------------------------------------------------------------ Entradas x saídas por mês
export function GraficoFluxo({ serie, altura = 280 }) {
  const [ref, w] = useLargura();
  const [ativo, setAtivo] = useState(null);
  const m = { t: 16, r: 8, b: 30, l: 64 };
  const temPrev = serie.some((s) => s.entradas_prev > 0 || s.saidas_prev > 0);
  // Sem movimento ainda, o eixo usa uma escala de referência em vez de repetir zeros.
  const max = Math.max(0, ...serie.map((s) => Math.max(s.entradas + s.entradas_prev, s.saidas + s.saidas_prev))) || 1000;
  const { teto, ticks } = escala(0, max);
  const iw = Math.max(0, w - m.l - m.r);
  const ih = altura - m.t - m.b;
  const banda = serie.length ? iw / serie.length : 0;
  const lb = Math.max(4, Math.min(24, (banda - 16) / 2 - 1));
  const y = (v) => m.t + ih - (v / teto) * ih;
  const s = ativo != null ? serie[ativo] : null;

  return (
    <div className="viz" ref={ref}>
      <div className="viz-legenda">
        <span><i className="sw s1" />Entradas</span>
        <span><i className="sw s2" />Saídas</span>
        {temPrev && <span><i className="sw s1 prev" /><i className="sw s2 prev" />A realizar ou previsto</span>}
      </div>
      <div className="viz-area" style={{ height: altura }}>
        {w > 0 && (
          <svg width={w} height={altura} role="img" aria-label="Entradas e saídas por mês">
            {ticks.map((t) => (
              <g key={t}>
                <line x1={m.l} x2={w - m.r} y1={y(t)} y2={y(t)} className={t === 0 ? 'eixo' : 'grade-l'} />
                <text x={m.l - 10} y={y(t) + 4} textAnchor="end" className="tick">{brlCurto(t)}</text>
              </g>
            ))}
            {serie.map((p, i) => {
              const cx = m.l + banda * i + banda / 2;
              return (
                <g key={p.mes}>
                  {ativo === i && <rect x={m.l + banda * i + 3} y={m.t - 6} width={Math.max(0, banda - 6)} height={ih + 6} rx="6" className="banda-ativa" />}
                  <Coluna x={cx - lb - 1} w={lb} y={y} real={p.entradas} prev={p.entradas_prev} classe="s1" />
                  <Coluna x={cx + 1} w={lb} y={y} real={p.saidas} prev={p.saidas_prev} classe="s2" />
                  <text x={cx} y={altura - 9} textAnchor="middle" className={`tick ${p.atual ? 'forte' : ''}`}>{rotuloMes(p, i)}</text>
                  <rect x={m.l + banda * i} y={0} width={banda} height={altura} fill="transparent" onMouseEnter={() => setAtivo(i)} onMouseLeave={() => setAtivo(null)} />
                </g>
              );
            })}
          </svg>
        )}
        {s && (
          <div
            className="viz-dica"
            style={{
              left: Math.min(Math.max(m.l + banda * ativo + banda / 2, 118), Math.max(118, w - 118)),
              top: Math.max(4, y(Math.max(s.entradas + s.entradas_prev, s.saidas + s.saidas_prev)) - 10),
            }}
          >
            <strong>{maiuscula(nomeMes(s.mes))}{s.futuro ? ' · previsão' : ''}</strong>
            <div className="dica-linha"><i className="sw s1" />Entradas<b>{brl(s.entradas)}</b></div>
            {s.entradas_prev > 0 && <div className="dica-linha mudo"><i className="sw s1 prev" />{s.futuro ? 'Previsto' : 'A receber'}<b>{brl(s.entradas_prev)}</b></div>}
            <div className="dica-linha"><i className="sw s2" />Saídas<b>{brl(s.saidas)}</b></div>
            {s.saidas_prev > 0 && <div className="dica-linha mudo"><i className="sw s2 prev" />{s.futuro ? 'Previsto' : 'A pagar'}<b>{brl(s.saidas_prev)}</b></div>}
            <div className="dica-linha total">{s.futuro ? 'Resultado previsto' : 'Resultado'}<b>{brl(s.futuro ? s.entradas_prev - s.saidas_prev : s.entradas - s.saidas)}</b></div>
          </div>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Linha (resultado acumulado)
export function GraficoLinha({ pontos, altura = 230 }) {
  const [ref, w] = useLargura();
  const [ativo, setAtivo] = useState(null);
  const m = { t: 18, r: 84, b: 30, l: 64 };
  const valores = pontos.map((p) => p.valor);
  const { piso, teto, ticks } = escala(Math.min(0, ...valores), Math.max(0, ...valores) || (Math.min(0, ...valores) < 0 ? 1 : 1000));
  const iw = Math.max(0, w - m.l - m.r);
  const ih = altura - m.t - m.b;
  const n = pontos.length;
  const x = (i) => m.l + (n > 1 ? (iw * i) / (n - 1) : iw / 2);
  const y = (v) => m.t + ih - ((v - piso) / (teto - piso)) * ih;
  const linha = pontos.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.valor)}`).join('');
  const ultimo = pontos[n - 1];
  const mover = (e) => {
    if (n < 2) return setAtivo(0);
    const caixa = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - caixa.left - m.l) / iw) * (n - 1));
    return setAtivo(Math.max(0, Math.min(n - 1, i)));
  };
  const p = ativo != null ? pontos[ativo] : null;

  return (
    <div className="viz" ref={ref}>
      <div className="viz-area" style={{ height: altura }}>
        {w > 0 && n > 0 && (
          <svg width={w} height={altura} role="img" aria-label="Resultado acumulado no período" onMouseMove={mover} onMouseLeave={() => setAtivo(null)}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={m.l} x2={w - m.r} y1={y(t)} y2={y(t)} className={t === 0 ? 'eixo' : 'grade-l'} />
                <text x={m.l - 10} y={y(t) + 4} textAnchor="end" className="tick">{brlCurto(t)}</text>
              </g>
            ))}
            <path d={`${linha}L${x(n - 1)},${y(0)}L${x(0)},${y(0)}Z`} className="area s3" />
            <path d={linha} className="traco s3" />
            {pontos.map((pt, i) => (
              <text key={pt.mes} x={x(i)} y={altura - 9} textAnchor="middle" className="tick">{rotuloMes(pt, i)}</text>
            ))}
            {p && <line x1={x(ativo)} x2={x(ativo)} y1={m.t} y2={m.t + ih} className="mira" />}
            {p && <circle cx={x(ativo)} cy={y(p.valor)} r="5" className="ponto s3" />}
            <circle cx={x(n - 1)} cy={y(ultimo.valor)} r="5" className="ponto s3" />
            <text x={x(n - 1) + 11} y={y(ultimo.valor) + 4} className="rotulo-fim">{brlCurto(ultimo.valor)}</text>
          </svg>
        )}
        {p && (
          <div className="viz-dica" style={{ left: Math.min(Math.max(x(ativo), 100), Math.max(100, w - 100)), top: Math.max(4, y(p.valor) - 12) }}>
            <strong>{maiuscula(nomeMes(p.mes))}</strong>
            <div className="dica-linha"><i className="sw s3" />Acumulado<b>{brl(p.valor)}</b></div>
            <div className="dica-linha mudo">Resultado do mês<b>{brl(p.resultado)}</b></div>
          </div>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Barras horizontais (ranking)
export function BarrasH({ itens, classe = 's2' }) {
  const max = Math.max(1, ...itens.map((i) => i.valor));
  const total = itens.reduce((t, i) => t + i.valor, 0) || 1;
  return (
    <div className="viz barras-h">
      {itens.map((i) => {
        const pct = Math.round((i.valor / total) * 100);
        return (
          <div key={i.nome} className="bh-linha" title={`${i.nome}: ${brl(i.valor)} (${pct}% do total)`}>
            <span className="bh-nome">{i.nome}</span>
            <span className="bh-trilho">
              <i className={`bh-barra ${classe}`} style={{ width: `${Math.max(1.5, (i.valor / max) * 100)}%` }} />
            </span>
            <span className="bh-valor">
              {brlCurto(i.valor)}
              <small>{pct}%</small>
            </span>
          </div>
        );
      })}
    </div>
  );
}

// ------------------------------------------------------------------ Barra fina segmentada (situação de um total)
export function Medidor({ partes }) {
  const visiveis = partes.filter((p) => p.valor > 0);
  return (
    <div className="medidor" role="img" aria-label={partes.map((p) => `${p.nome}: ${brl(p.valor)}`).join(', ')}>
      {visiveis.length ? (
        visiveis.map((p) => <i key={p.nome} className={`seg ${p.tom}`} style={{ flexGrow: p.valor }} title={`${p.nome}: ${brl(p.valor)}`} />)
      ) : (
        <i className="seg nada" style={{ flexGrow: 1 }} />
      )}
    </div>
  );
}
