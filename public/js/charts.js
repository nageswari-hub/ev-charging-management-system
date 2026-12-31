export function renderBarChart(items, { valueKey = 'amount', labelKey = 'label', color = '#2563eb', unit = '' } = {}) {
  if (!items || !items.length) return '<div class="empty-state">No data available</div>';
  const maxVal = Math.max(...items.map((x) => Number(x[valueKey]) || 0), 1);
  const w = 520;
  const h = 195;
  const padL = 44;
  const padB = 28;
  const plotW = w - padL - 12;
  const plotH = h - padB - 18;
  const barW = Math.max(20, Math.min(44, plotW / items.length - 16));

  const gridLines = [0, 0.25, 0.5, 0.75, 1].map((t) => {
    const y = 14 + plotH * (1 - t);
    const val = Math.round(maxVal * t);
    return `
      <line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - 8}" y2="${y.toFixed(1)}" stroke="#f3f4f6" stroke-width="1"/>
      <text x="${padL - 8}" y="${(y + 3).toFixed(1)}" text-anchor="end" fill="#9ca3af" font-size="10">${val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val}</text>`;
  }).join('');

  const bars = items.map((d, idx) => {
    const val = Number(d[valueKey]) || 0;
    const bh = Math.max(3, (val / maxVal) * plotH);
    const x = padL + idx * (plotW / items.length) + ((plotW / items.length) - barW) / 2;
    const y = 14 + (plotH - bh);
    return `
      <g>
        <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="4" fill="${color}" />
        <text x="${(x + barW / 2).toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle" fill="#374151" font-size="10" font-weight="500">${val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val}${unit}</text>
        <text x="${(x + barW / 2).toFixed(1)}" y="${h - 8}" text-anchor="middle" fill="#6b7280" font-size="11">${d[labelKey]}</text>
      </g>`;
  }).join('');

  return `
    <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block;">
      ${gridLines}
      <line x1="${padL}" y1="${14 + plotH}" x2="${w - 8}" y2="${14 + plotH}" stroke="#e5e7eb" stroke-width="1"/>
      ${bars}
    </svg>`;
}

export function renderLineAreaChart(points, { valueKey = 'load', capKey = 'cap', labelKey = 'label', color = '#4f46e5' } = {}) {
  if (!points || !points.length) return '<div class="empty-state">No telemetry available</div>';
  const w = 540;
  const h = 205;
  const padL = 44;
  const padB = 28;
  const plotW = w - padL - 16;
  const plotH = h - padB - 18;
  const maxVal = Math.max(...points.map((p) => Math.max(Number(p[valueKey]) || 0, Number(p[capKey]) || 0)), 100);

  const gridLines = [0, 0.5, 1].map((t) => {
    const y = 14 + plotH * (1 - t);
    return `
      <line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - 10}" y2="${y.toFixed(1)}" stroke="#f3f4f6" stroke-width="1"/>
      <text x="${padL - 8}" y="${(y + 3).toFixed(1)}" text-anchor="end" fill="#9ca3af" font-size="10">${Math.round(maxVal * t)}</text>`;
  }).join('');

  const coords = points.map((p, i) => {
    const x = padL + (i / Math.max(1, points.length - 1)) * plotW;
    const y = 14 + plotH - ((Number(p[valueKey]) || 0) / maxVal) * plotH;
    return { x, y, val: p[valueKey], label: p[labelKey] };
  });
  const capY = 14 + plotH - ((Number(points[0][capKey]) || maxVal) / maxVal) * plotH;
  const lineD = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
  const areaD = `${lineD} L ${coords[coords.length - 1].x.toFixed(1)} ${(14 + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(14 + plotH).toFixed(1)} Z`;

  return `
    <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block;">
      <defs>
        <linearGradient id="areaGradLight" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${color}" stop-opacity="0.14"/>
          <stop offset="100%" stop-color="${color}" stop-opacity="0.01"/>
        </linearGradient>
      </defs>
      ${gridLines}
      <line x1="${padL}" y1="${capY.toFixed(1)}" x2="${w - 10}" y2="${capY.toFixed(1)}" stroke="#dc2626" stroke-dasharray="4 4" stroke-width="1.2"/>
      <text x="${w - 12}" y="${(capY - 5).toFixed(1)}" text-anchor="end" fill="#dc2626" font-size="10" font-weight="500">Limit: ${points[0][capKey]} kW</text>
      <line x1="${padL}" y1="${14 + plotH}" x2="${w - 10}" y2="${14 + plotH}" stroke="#e5e7eb" stroke-width="1"/>
      <path d="${areaD}" fill="url(#areaGradLight)"/>
      <path d="${lineD}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linejoin="round"/>
      ${coords.map((c) => `
        <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="3.2" fill="#ffffff" stroke="${color}" stroke-width="2"/>
        <text x="${c.x.toFixed(1)}" y="${(c.y - 8).toFixed(1)}" text-anchor="middle" fill="#374151" font-size="9.5" font-weight="500">${c.val}</text>
        <text x="${c.x.toFixed(1)}" y="${h - 8}" text-anchor="middle" fill="#6b7280" font-size="10.5">${c.label}</text>
      `).join('')}
    </svg>`;
}

export function renderDonutChart(segments) {
  const total = segments.reduce((s, x) => s + (Number(x.value) || 0), 0) || 1;
  const r = 56;
  const cx = 78;
  const cy = 78;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  const arcs = segments.map((seg) => {
    const frac = (Number(seg.value) || 0) / total;
    const len = frac * circ;
    const el = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${seg.color}" stroke-width="16" stroke-dasharray="${len.toFixed(2)} ${(circ - len).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"/>`;
    offset += len;
    return el;
  }).join('');

  const legend = segments.map((seg) => `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:12.5px;padding:5px 0;border-bottom:1px solid #f3f4f6;">
      <span style="display:flex;align-items:center;gap:8px;color:#374151;"><span style="width:9px;height:9px;border-radius:2px;background:${seg.color};display:inline-block;"></span>${seg.label}</span>
      <strong style="color:#111827;font-variant-numeric:tabular-nums;">${seg.value}%</strong>
    </div>`).join('');

  return `
    <div style="display:flex;align-items:center;gap:22px;flex-wrap:wrap;">
      <svg viewBox="0 0 156 156" style="width:142px;height:142px;flex-shrink:0;">
        ${arcs}
        <text x="${cx}" y="${cy - 2}" text-anchor="middle" fill="#111827" font-size="18" font-weight="600">${segments[0].centerValue || ''}</text>
        <text x="${cx}" y="${cy + 14}" text-anchor="middle" fill="#6b7280" font-size="10">${segments[0].centerLabel || ''}</text>
      </svg>
      <div style="flex:1;min-width:150px;">${legend}</div>
    </div>`;
}
