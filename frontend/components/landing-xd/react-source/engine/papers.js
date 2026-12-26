import { F, N } from '../data/templates';
import { due, formatMoney, sums } from '../lib/invoice';

/* ---------- papers on 2D canvas, 400 x 566 units. The same drawing feeds the 3D invoice, the cards and the live preview ---------- */
export var PW = 400,
  PH = 566;
export function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
function tx(c, s, x, y, z, w, col, al, mw, fam) {
  c.font = w + ' ' + z + 'px ' + (fam || 'Archivo, Arial, sans-serif');
  c.fillStyle = col;
  c.textAlign = al || 'left';
  var m = c.measureText(s).width;
  if (mw && m > mw) {
    c.font = w + ' ' + (z * mw) / m + 'px ' + (fam || 'Archivo, Arial, sans-serif');
  }
  c.fillText(s, x, y);
}
export function front(cv, i, W, d) {
  var money = function (n) {
    return formatMoney(n, d.currency);
  };
  var t = F[i],
    c = cv.getContext('2d');
  cv.width = W;
  cv.height = Math.round((W * PH) / PW);
  c.scale(W / PW, W / PW);
  c.fillStyle = t.pb;
  c.fillRect(0, 0, PW, PH);
  var h = t.hh,
    g;
  c.save();
  c.beginPath();
  c.rect(0, 0, PW, h);
  c.clip();
  if (i === 0) {
    g = c.createLinearGradient(0, 0, PW, h);
    g.addColorStop(0, '#f0a861');
    g.addColorStop(1, '#db5f3c');
    c.fillStyle = g;
    c.fillRect(0, 0, PW, h);
    g = c.createRadialGradient(262, 96, 4, 262, 96, 62);
    g.addColorStop(0, '#fff6d6');
    g.addColorStop(0.62, '#ffd684');
    g.addColorStop(1, 'rgba(255,214,132,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, PW, h);
    c.fillStyle = t.pb;
    c.beginPath();
    c.ellipse(200, h + 20, 250, 44, 0, 0, 7);
    c.fill();
  }
  if (i === 1) {
    g = c.createLinearGradient(0, 0, PW, h);
    g.addColorStop(0, '#22337f');
    g.addColorStop(1, '#3247ab');
    c.fillStyle = g;
    c.fillRect(0, 0, PW, h);
    c.fillStyle = '#4a5cbb';
    c.beginPath();
    c.arc(PW, 0, 172, 0, 7);
    c.fill();
    c.fillStyle = '#6274cf';
    c.beginPath();
    c.arc(PW, 0, 96, 0, 7);
    c.fill();
  }
  if (i === 2) {
    c.fillStyle = '#1f2a1f';
    c.fillRect(0, 0, PW, h);
    g = c.createLinearGradient(0, 0, PW, 0);
    g.addColorStop(0, '#d3ec77');
    g.addColorStop(1, '#97c23e');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, h - 32);
    c.lineTo(PW, h - 15);
    c.lineTo(PW, h);
    c.lineTo(0, h);
    c.fill();
    c.fillStyle = '#2f3d2c';
    c.beginPath();
    c.moveTo(262, 0);
    c.lineTo(PW, 0);
    c.lineTo(PW, 84);
    c.fill();
  }
  if (i === 3) {
    c.fillStyle = '#8f4a5c';
    c.fillRect(0, 0, PW, h);
    c.fillStyle = '#ab6276';
    c.beginPath();
    c.arc(352, 34, 82, 0, 7);
    c.fill();
    c.fillStyle = '#c78293';
    c.beginPath();
    c.arc(352, 34, 38, 0, 7);
    c.fill();
  }
  if (i === 4) {
    c.fillStyle = '#d6efea';
    c.fillRect(0, 0, PW, h);
    c.fillStyle = '#4aa79b';
    c.beginPath();
    c.moveTo(150, h - 26);
    c.bezierCurveTo(210, 50, 310, 62, PW, 52);
    c.lineTo(PW, h - 26);
    c.fill();
    c.fillStyle = '#2f8c80';
    c.fillRect(0, h - 13, PW, 13);
  }
  c.restore();
  var L = 26,
    Rr = 374,
    by = h - (i === 0 ? 48 : i === 2 ? 46 : i === 4 ? 34 : 20);
  tx(c, d.business, L, 44, 25, 700, t.hc, 'left', i === 3 ? 230 : 300, 'Aclonica, Georgia, serif');
  tx(c, 'Invoice', L, by, 30, 400, t.hc, 'left', 0, 'Aclonica, Georgia, serif');
  tx(c, 'INV-0042', Rr, by, 11, 700, t.nc, 'right');
  var y = h + 28;
  tx(c, 'Billed to', L, y, 10.5, 600, t.ac);
  tx(c, 'Due', Rr, y, 10.5, 600, t.ac, 'right');
  tx(c, d.client, L, y + 17, 14, 700, t.tx, 'left', 220);
  tx(c, due, Rr, y + 17, 14, 700, t.tx, 'right');
  y += 34;
  c.fillStyle = t.rb;
  rr(c, L, y, 348, 24, 4);
  c.fill();
  tx(c, 'Description', L + 10, y + 16, 10.5, 600, t.thc);
  tx(c, 'Amount', Rr - 10, y + 16, 10.5, 600, t.thc, 'right');
  y += 24;
  var rh = d.items.length > 4 ? 31 : 37;
  d.items.forEach(function (r) {
    tx(c, r[0] || 'Item', L + 10, y + rh * 0.46, 12.5, 500, t.tx, 'left', 220);
    tx(c, (+r[1] || 0) + ' × ' + money(+r[2] || 0), L + 10, y + rh * 0.46 + 12, 9.5, 400, t.so);
    tx(c, money((+r[1] || 0) * (+r[2] || 0)), Rr - 10, y + rh * 0.54, 12.5, 700, t.tx, 'right', 110);
    y += rh;
    c.fillStyle = t.ln;
    c.fillRect(L, y, 348, 1);
  });
  var s = sums(d);
  y += 20;
  [
    ['Subtotal', s.s],
    ['Tax (' + (+d.tax || 0) + '%)', s.x],
  ].forEach(function (q) {
    tx(c, q[0], 214, y, 11, 400, t.so);
    tx(c, money(q[1]), Rr - 10, y, 11, 500, t.so, 'right');
    y += 17;
  });
  y -= 5;
  c.fillStyle = t.tb;
  rr(c, L, y, 348, 38, t.tr);
  c.fill();
  tx(c, 'Total due', L + 16, y + 24, 12.5, 600, t.tc);
  tx(c, money(s.t), Rr - 16, y + 25.5, 19, 700, t.tc, 'right', 210);
  tx(c, 'Pay within 14 days by bank transfer.', L, PH - 18, 8.5, 400, t.so);
  tx(c, 'We appreciate your business.', Rr, PH - 18, 8.5, 400, t.so, 'right');
}
export function back(cv, i, W, logo) {
  var t = F[i],
    c = cv.getContext('2d'),
    A = 'Aclonica, Georgia, serif';
  cv.width = W;
  cv.height = Math.round((W * PH) / PW);
  c.scale(W / PW, W / PW);
  var g = c.createLinearGradient(0, 0, PW, PH);
  g.addColorStop(0, t.sw);
  g.addColorStop(1, F[(i + 1) % N].sw);
  c.fillStyle = g;
  c.fillRect(0, 0, PW, PH);
  c.fillStyle = '#fffdf9';
  rr(c, 24, 24, 352, 518, 16);
  c.fill();
  tx(c, 'Invoice facts', 44, 76, 40, 400, '#1c1916', 'left', 312, A);
  tx(c, 'Serving size: 1 client, 1 page', 44, 98, 12.5, 500, '#5c554c');
  c.fillStyle = '#1c1916';
  c.fillRect(44, 110, 312, 9);
  var y = 119;
  [
    ['Setup time', '60 seconds', 1],
    ['Totals', 'Automatic', 1],
    ['Tax', 'Automatic'],
    ['Format', 'A4 PDF'],
    ['Sends by', 'WhatsApp, email'],
    ['Signup needed', 'None'],
    ['Price', 'Free', 1],
  ].forEach(function (r) {
    tx(c, r[0], 44, y + 24, r[2] ? 17 : 15.5, r[2] ? 700 : 500, '#1c1916');
    tx(c, r[1], 356, y + 24, r[2] ? 17 : 15.5, 700, '#1c1916', 'right');
    y += 35;
    c.fillStyle = '#d9cfc0';
    c.fillRect(44, y, 312, 1);
  });
  c.fillStyle = '#1c1916';
  c.fillRect(44, y, 312, 5);
  tx(c, 'Ingredients', 44, y + 29, 12.5, 700, '#1c1916');
  tx(c, 'Your name, your client, your prices.', 44, y + 46, 12.5, 500, '#5c554c');
  tx(c, 'No spreadsheets added.', 44, y + 62, 12.5, 500, '#5c554c');
  var x = 44,
    k = i * 7 + 3;
  c.fillStyle = '#1c1916';
  while (x < 222) {
    k = (k * 37 + 11) % 101;
    var w = 1 + (k % 4);
    c.fillRect(x, 466, w, 42);
    x += w + 1.5 + (k % 3);
  }
  tx(c, '0 042 2026 ' + (i + 1), 44, 522, 10, 500, '#1c1916');
  if (logo.width) {
    var o = document.createElement('canvas');
    o.width = 260;
    o.height = 170;
    var q = o.getContext('2d');
    q.drawImage(logo, 0, 0, 260, 170);
    q.globalCompositeOperation = 'source-in';
    q.fillStyle = t.sw;
    q.fillRect(0, 0, 260, 170);
    c.drawImage(o, 268, 458, 90, 59);
  }
}
