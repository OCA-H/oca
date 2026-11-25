'use client';

import React, { useEffect, useRef, useState } from 'react';
import { SIZE_CHARTS, type ShopProduct } from '@/app/api/(features)/sv/shop/catalog/shopCatalog';

const cmOf = (v: number) => String(Math.round(v * 2.54));
const inch = (v: number) => String(v);

/** A shirt with the four measurements marked, A to D. */
const ChartDiagram: React.FC = () => (
  <svg className="sp-diagram" viewBox="0 0 220 200" role="img" aria-label="A shirt with four measurements marked: A chest, B length, C shoulder, D sleeve">
    <path d="M78 28 L40 44 L18 84 L44 98 L56 80 L56 178 L164 178 L164 80 L176 98 L202 84 L180 44 L142 28 Q110 50 78 28 Z" fill="#EAF5EE" stroke="#14803C" strokeWidth="2" strokeLinejoin="round" />
    <g stroke="#0F5E2D" strokeWidth="1.6" strokeDasharray="4 3" fill="none">
      <path d="M58 96 H162" />
      <path d="M110 52 V176" />
      <path d="M46 40 H174" />
      <path d="M52 52 L30 92" />
    </g>
    <g fontFamily="Inter, sans-serif" fontSize="11" fontWeight="700" textAnchor="middle" fill="#fff">
      {[
        ['A', 110, 96],
        ['B', 110, 148],
        ['C', 110, 40],
        ['D', 40, 72],
      ].map(([l, x, y]) => (
        <g key={l as string}>
          <circle cx={x} cy={y} r="10" fill="#14803C" />
          <text x={x} y={(y as number) + 4}>
            {l}
          </text>
        </g>
      ))}
    </g>
  </svg>
);

/**
 * The size chart pop-up, opened from the shop page, a product page and the cart. `size` highlights
 * the member's chosen row. A native <dialog>, so focus stays inside and Escape closes it.
 */
export const SizeChartDialog: React.FC<{ product: ShopProduct | null; size?: string; onClose: () => void }> = ({ product, size, onClose }) => {
  const ref = useRef<HTMLDialogElement>(null);
  const [unit, setUnit] = useState<'in' | 'cm'>('in');
  const chart = product?.chart ? SIZE_CHARTS[product.chart] : null;

  useEffect(() => {
    const d = ref.current;
    if (!d || !chart) return;
    if (!d.open) {
      if (typeof d.showModal === 'function') d.showModal();
      else d.setAttribute('open', '');
    }
    d.querySelector<HTMLButtonElement>('.sp-x')?.focus();
  }, [chart]);

  if (!product || !chart) return null;
  const cm = unit === 'cm';
  const f = cm ? cmOf : inch;
  const words = cm ? 'centimetres' : 'inches';

  return (
    <dialog
      ref={ref}
      className="sp-dlg"
      aria-labelledby="spChartT"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) ref.current?.close();
      }}
    >
      <div className="sp-dlg-h">
        <div>
          <h2 id="spChartT">Size chart</h2>
          <p>
            <b>{chart.title}</b> · {chart.fit}
            {size && (
              <>
                {' '}
                · <span className="sp-yours">Your size: {size}</span>
              </>
            )}
          </p>
        </div>
        <button type="button" className="sp-x" aria-label="Close the size chart" onClick={() => ref.current?.close()}>
          ×
        </button>
      </div>
      <div className="sp-dlg-b">
        <div className="sp-chart-top">
          <p className="sp-fit">
            <b>{chart.fit}.</b> {chart.tip}
          </p>
          <div className="sp-units" role="group" aria-label="Units">
            <button type="button" aria-pressed={!cm} onClick={() => setUnit('in')}>
              Inches
            </button>
            <button type="button" aria-pressed={cm} onClick={() => setUnit('cm')}>
              Centimetres
            </button>
          </div>
        </div>
        <div className="sp-chart-wrap">
          <table className="sp-chart">
            <caption className="sr-only">Measurements in {words}</caption>
            <thead>
              <tr>
                <th scope="col">Size</th>
                <th scope="col">Fits your chest</th>
                <th scope="col">
                  <i className="let">A</i>Garment chest
                </th>
                <th scope="col">
                  <i className="let">B</i>Length
                </th>
                <th scope="col">
                  <i className="let">C</i>Shoulder
                </th>
                <th scope="col">
                  <i className="let">D</i>
                  {chart.sleeve}
                </th>
              </tr>
            </thead>
            <tbody>
              {chart.rows.map((r) => (
                <tr key={r.s} className={r.s === size ? 'is-sel' : undefined}>
                  <th scope="row">{r.s}</th>
                  <td>
                    {f(r.body[0])}–{f(r.body[1])}
                  </td>
                  <td>{f(r.chest)}</td>
                  <td>{f(r.len)}</td>
                  <td>{f(r.sh)}</td>
                  <td>{f(r.sl)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="sp-unit-note">All measurements are in {words}. A to D are measured on the garment lying flat.</p>
        <div className="sp-howto">
          <div className="sp-howto-fig">
            <ChartDiagram />
          </div>
          <div>
            <h3>How to choose your size</h3>
            <ol>
              <li>
                <b>Measure your chest.</b> Wrap a tape around the fullest part of your chest, under your arms. Keep it level and snug.
              </li>
              <li>
                <b>Find your row.</b> Look at “Fits your chest”. Between two sizes? Choose the larger one.
              </li>
              <li>
                <b>Think about the fit you like.</b> Compare the garment chest (A) with how loose you like your clothes.
              </li>
              <li>
                <b>Or use a shirt you love.</b> Lay it flat, measure armpit to armpit and double it, then compare with A.
              </li>
            </ol>
          </div>
        </div>
      </div>
    </dialog>
  );
};

export default SizeChartDialog;
