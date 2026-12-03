// CONG CU DO LUONG MAT BANG - BHX (03/12/2026). Chay hoan toan tren may nguoi dung: noc nha doc tu o n/*.bin, so shop tu d.bin (da khoa).
'use strict';
var DL = null, MUC = null, O = {}, BD = null, GHIM = null, DIEM = null, KQ = null, LOP = {}, HIEN_NOC = true, VE_TINH = false;   // HIEN_NOC luon bat (03/12 anh Nam bo nut an noc nha)
var DEG = 6371008.8 * Math.PI / 180;   // met / do tren mat cau (giong ST_DISTANCE cua BigQuery)
function $(i) { return document.getElementById(i); }
function kc(a1, o1, a2, o2) { var x = (o2 - o1) * Math.cos((a1 + a2) / 2 * Math.PI / 180), y = a2 - a1; return DEG * Math.sqrt(x * x + y * y); }
function so(x, d) { d = d || 0; return Number(x).toLocaleString('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d }); }
function tien(tr) { return tr >= 1000 ? so(tr / 1000, 2) + ' tỷ' : so(tr, 0) + ' tr'; }
function khoang(a, b) { return (a >= 1000) === (b >= 1000) ? tien(a).replace(/ (tr|tỷ)$/, '') + ' - ' + tien(b) : tien(a) + ' - ' + tien(b); }
function pt(x) { var v = x * 100; return so(v, Math.abs(v - Math.round(v)) < 0.05 ? 0 : 1) + '%'; }
function met(d) { return d >= 1000 ? so(d / 1000, d >= 10000 ? 0 : 1) + ' km' : so(Math.round(d / 10) * 10) + ' m'; }
function giua(v) { v = v.slice().sort(function (a, b) { return a - b; }); var n = v.length; return n ? (n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2) : 0; }
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function luu(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
function doc(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function xoa(k) { try { localStorage.removeItem(k); } catch (e) {} }

// ---------- MO KHOA DU LIEU ----------
function b64(u) { var s = ''; for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); }
function ub64(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
async function taiDbin() { var r = await fetch('d.bin', { cache: 'no-cache' }); if (!r.ok) throw new Error('Không tải được dữ liệu siêu thị'); return new Uint8Array(await r.arrayBuffer()); }
async function giaiMa(b, khoa) {
  var p = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(19, 31) }, khoa, b.slice(31));
  return JSON.parse(new TextDecoder().decode(p));
}
async function moBangMa(ma) {
  var b = await taiDbin(); ma = ma.replace(/\s+/g, '').toLowerCase();
  var k0 = await crypto.subtle.importKey('raw', new TextEncoder().encode(ma), 'PBKDF2', false, ['deriveBits']);
  var bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: b.slice(3, 19), iterations: 300000, hash: 'SHA-256' }, k0, 256));
  var khoa = await crypto.subtle.importKey('raw', bits, 'AES-GCM', false, ['decrypt']);
  var d = await giaiMa(b, khoa); luu('mb_k', b64(bits)); return d;
}
async function moBangKhoaLuu() {   // tra du lieu | 'mang' (chua tai duoc d.bin) | 'doi' (khoa luu khong con mo duoc = ma da doi) | null (chua tung nhap ma)
  var s = doc('mb_k'), b; if (!s) return null;
  try { b = await taiDbin(); } catch (e) { return 'mang'; }
  try { return await giaiMa(b, await crypto.subtle.importKey('raw', ub64(s), 'AES-GCM', false, ['decrypt'])); } catch (e) { xoa('mb_k'); return 'doi'; }
}

// ---------- NOC NHA ----------
function taiO(k) {   // nho luon LOI HUA dang tai: cac o tai song song, khong tai trung; loi thi bo de lan sau tai lai
  if (O[k] !== undefined) return O[k];
  if (!(k in MUC)) return (O[k] = Promise.resolve(null));
  return (O[k] = fetch('n/' + k + '.bin').then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (a) {
    var b = new Uint8Array(a), ix = new Int32Array(65536).fill(-1);
    for (var j = 0; j < b.length;) { var c = b[j] << 8 | b[j + 1]; if (ix[c] < 0) ix[c] = j; j += 3 + b[j + 2]; }
    return { b: b, ix: ix };
  }).catch(function () { delete O[k]; throw new Error('Không tải được dữ liệu nóc nhà'); }));
}
async function nocQuanh(lat, lng, R) {
  var da = R / DEG, dn = R / (DEG * Math.cos(lat * Math.PI / 180)), la = [], ln = [];
  var x0 = Math.floor((lng - dn) * 5), x1 = Math.floor((lng + dn) * 5), y0 = Math.floor((lat - da) * 5), y1 = Math.floor((lat + da) * 5);
  var tai = []; for (var ax = x0; ax <= x1; ax++) for (var ay = y0; ay <= y1; ay++) tai.push(taiO(ax + '_' + ay));
  await Promise.all(tai);
  for (var bx = x0; bx <= x1; bx++) for (var by = y0; by <= y1; by++) {
    var o = await taiO(bx + '_' + by); if (!o) continue;
    var cx0 = Math.max(0, Math.floor(((lng - dn) * 5 - bx) * 256)), cx1 = Math.min(255, Math.floor(((lng + dn) * 5 - bx) * 256));
    var cy0 = Math.max(0, Math.floor(((lat - da) * 5 - by) * 256)), cy1 = Math.min(255, Math.floor(((lat + da) * 5 - by) * 256));
    for (var cy = cy0; cy <= cy1; cy++) for (var cx = cx0; cx <= cx1; cx++) {
      var c = cy * 256 + cx, j = o.ix[c]; if (j < 0) continue;
      while (j < o.b.length && (o.b[j] << 8 | o.b[j + 1]) === c) {
        var n = o.b[j + 2];
        for (var i = 0; i < n; i++) {
          var m = o.b[j + 3 + i], pl = (bx + (cx * 16 + (m >> 4) + 0.5) / 4096) / 5, pa = (by + (cy * 16 + (m & 15) + 0.5) / 4096) / 5;
          if (kc(lat, lng, pa, pl) <= R) { la.push(pa); ln.push(pl); }
        }
        j += 3 + n;
      }
    }
  }
  return { la: la, ln: ln };
}

// ---------- DANH SACH BHX: co san + chuan bi mo ----------
function dsLuu() { try { return JSON.parse(doc('mb_sm') || '[]'); } catch (e) { return []; } }
function tatCaBHX() {
  var a = DL.st.map(function (s) { return { ma: s[0], ten: s[1], lat: s[2], lng: s[3], kt: s[4], nd: s[5], bill: s[6], dt: s[7], gtb: s[8], loai: 'co' }; });
  (DL.sm || []).forEach(function (s) { a.push({ ma: s[0] || '', ten: s[1], lat: s[2], lng: s[3], loai: 'sm' }); });
  dsLuu().forEach(function (s) { a.push({ ma: '', ten: s.ten, lat: s.lat, lng: s.lng, loai: 'sm', rieng: true }); });
  return a;
}

// ---------- PHAN TICH 1 DIEM ----------
function uoc(c, x) { return Math.exp(c[0] + c[1] * Math.log(x + 1)); }
function hang(v, x) { var n = 0; for (var i = 0; i < v.length; i++) if (v[i] < x) n++; return v.length ? n / v.length : 0; }
async function phanTich(lat, lng, thue) {
  var m = DL.mh, V = DL.vung, trongVung = lng >= V[0] && lng <= V[2] && lat >= V[1] && lat <= V[3];
  var a3 = 3000 / DEG, n3 = 3000 / (DEG * Math.cos(lat * Math.PI / 180)), ria = trongVung && (lng - n3 < V[0] || lng + n3 > V[2] || lat - a3 < V[1] || lat + a3 > V[3]);
  var B = tatCaBHX(), chinh = null;
  B.forEach(function (s) { s.d = kc(lat, lng, s.lat, s.lng); });
  B.sort(function (a, b) { return a.d - b.d; });
  if (B.length && B[0].d <= 40) { chinh = B[0]; B = B.slice(1); }   // ghim trung 1 shop: do lai chinh shop do, khong tu chia khach voi minh
  var gan = B.filter(function (s) { return s.d <= 5000; }), lc = gan.filter(function (s) { return s.d <= 2000; });
  lc.forEach(function (s) { s.truoc = 0; s.mat = 0; });
  var P = trongVung ? await nocQuanh(lat, lng, 3000) : { la: [], ln: [] }, N = P.la.length, n = [0, 0, 0], r = [0, 0, 0], rg = new Uint8Array(N), d0s = new Float32Array(N);
  for (var i = 0; i < N; i++) {
    var a = P.la[i], o = P.ln[i], d0 = kc(lat, lng, a, o), dm = Infinity, sm = null;
    for (var j = 0; j < gan.length; j++) { var d = kc(gan[j].lat, gan[j].lng, a, o); if (d < dm) { dm = d; sm = gan[j]; } }
    d0s[i] = d0; if (d0 < dm) rg[i] = 1;
    if (d0 <= 2000) { n[2]++; if (rg[i]) r[2]++; if (d0 <= 1000) { n[1]++; if (rg[i]) r[1]++; if (d0 <= 500) { n[0]++; if (rg[i]) r[0]++; } } }
    if (sm && dm <= 1000 && sm.d <= 2000) { sm.truoc++; if (d0 < dm) sm.mat++; }
  }
  // luot bill (nam 2 = muc cua nhom shop mo duoi 24 thang, tuoi giua 16 thang)
  var b = [uoc(m.b500.c, r[0]), uoc(m.b1000.c, r[1]), m.b2000.c[1] > 0 ? uoc(m.b2000.c, r[2]) : m.tre.bill[1]];
  var co = B.filter(function (s) { return s.loai === 'co' && s.nd >= 28; }), g5 = giua(co.slice(0, 5).map(function (s) { return s.gtb; })) || m.tre.gtb;
  var gtb = Math.exp(m.gtb.c[0] + m.gtb.c[1] * Math.log(n[1] + 1) + m.gtb.c[2] * Math.log(g5));
  var dtN = b[0] * gtb / 1000, q = m.dt.q;   // trieu / ngay, nam 2
  var gd = [['Tháng 1 - 3', m.gd.t1_3], ['Tháng 4 - 12', m.gd.t4_12], ['Năm 2 (tháng 13 - 24)', 1]].map(function (g) {
    var t = dtN * 30 * g[1]; return { ten: g[0], bill: b[0] * g[1], dt: t, thap: t * q[1], cao: t * q[2], tl: thue > 0 ? thue / t : null };
  });
  var lcHien = B.filter(function (s) { return s.loai === 'co' && s.d <= 3000; }); if (lcHien.length < 3) lcHien = B.filter(function (s) { return s.loai === 'co'; }).slice(0, 3);
  lcHien = lcHien.slice(0, 8);
  var smGan = B.filter(function (s) { return s.loai === 'sm' && s.d <= 3000; });
  return { lat: lat, lng: lng, thue: thue, trongVung: trongVung, ria: ria, chinh: chinh, n: n, r: r, b: b, gtb: gtb, g5: g5, dtN: dtN, gd: gd, lc: lcHien, smGan: smGan, gan1: B[0] || null,
           P: P, rg: rg, hang: [hang(m.pb.n500, n[0]), hang(m.pb.n1000, n[1]), hang(m.pb.n2000, n[2])], hangR: hang(m.pb.r500, r[0]), cu: uoc(m.cu500.c, r[0]) };
}

// ---------- DANH GIA ----------
function danhGia(k) {
  var m = DL.mh, ng = DL.nguong, g3 = k.gd[2], rr = [], ly = [], gy = [], muc, cau;
  if (k.thue > 0) {
    var tg = k.thue / g3.dt, tt = k.thue / g3.thap, tl = k.thue / g3.cao;
    if (tt <= ng) { muc = ['xanh', 'HIỆU QUẢ']; cau = 'Thuê / doanh thu năm 2 khoảng ' + pt(tg) + '; kịch bản thận trọng ' + pt(tt) + ' vẫn trong ngưỡng ' + pt(ng) + '.'; }
    else if (tg <= ng) { muc = ['vang', 'HIỆU QUẢ, BIÊN MỎNG']; cau = 'Thuê / doanh thu năm 2 khoảng ' + pt(tg) + ', đạt ' + pt(ng) + '; kịch bản thận trọng lên ' + pt(tt) + '.'; }
    else if (tl <= ng) { muc = ['cam', 'RỦI RO']; cau = 'Thuê / doanh thu năm 2 khoảng ' + pt(tg) + ', vượt ' + pt(ng) + '. Chỉ đạt khi doanh thu vào nhóm cao.'; }
    else { muc = ['do', 'KHÔNG ĐẠT ' + pt(ng)]; cau = 'Thuê / doanh thu năm 2 khoảng ' + pt(tg) + '; kịch bản cao vẫn ' + pt(tl) + '.'; }
    if (k.gd[0].tl > ng) ly.push('Thuê / doanh thu 3 tháng đầu khoảng ' + pt(k.gd[0].tl) + ', tháng 4 - 12 khoảng ' + pt(k.gd[1].tl) + ': tính dòng tiền giai đoạn đầu.');
  } else { muc = ['xam', 'CHƯA CÓ GIÁ THUÊ']; cau = 'Nhập giá thuê để đánh giá theo ngưỡng ' + pt(ng) + '.'; }
  var g = k.gan1;
  if (g) {
    var ten = (g.loai === 'sm' ? 'điểm chuẩn bị mở ' : 'BHX ') + g.ten;
    if (g.d < 500) rr.push('RẤT DÀY: cách ' + ten + ' chỉ ' + met(g.d) + '.');
    else if (g.d < 1000) rr.push('DÀY: cách ' + ten + ' ' + met(g.d) + '. Shop có BHX khác trong 1 km chỉ đạt ' + so(m.chia.co, 1) + ' bill / 100 nóc, không có thì ' + so(m.chia.khong, 1) + '.');
    else if (g.d > 2000) gy.push('Vùng trắng: BHX gần nhất (' + g.ten + ') cách ' + met(g.d) + '.');
  }
  k.lc.concat(k.smGan).forEach(function (s) {
    if (!k.chinh && s.truoc > 50 && s.mat / s.truoc >= 0.2) rr.push('Lấy ' + pt(s.mat / s.truoc) + ' nóc riêng 1 km của ' + s.ten + (s.dt ? ' (đang bán ' + so(s.dt, 1) + ' tr / ngày)' : '') + '.');
  });
  if (k.n[1] > 0 && k.r[1] / k.n[1] < 0.5) rr.push('Chỉ ' + pt(k.r[1] / k.n[1]) + ' nóc nhà trong 1 km là nóc riêng.');
  if (k.r[0] < m.tre.r500[0]) rr.push('Nóc riêng 500 m (' + so(k.r[0]) + ') thấp hơn 90% shop mới của miền.');
  else if (k.r[0] < m.tre.r500[1]) ly.push('Nóc riêng 500 m (' + so(k.r[0]) + ') thuộc nhóm 25% thấp của shop mới.');
  else if (k.r[0] >= m.tre.r500[3]) gy.push('Nóc riêng 500 m (' + so(k.r[0]) + ') thuộc nhóm 25% cao của shop mới.');
  if (!k.trongVung) { muc = ['xam', 'NGOÀI VÙNG DỮ LIỆU']; cau = 'Điểm ghim nằm ngoài vùng có dữ liệu nóc nhà nên không ước được bill và doanh thu.'; }
  else if (k.n[2] < 300) ly.push('Nóc nhà 2 km rất thưa (' + so(k.n[2]) + '): kiểm lại vị trí ghim hoặc xem lớp vệ tinh.');
  if (k.ria) ly.push('Điểm ghim sát mép vùng dữ liệu: một phần vòng 3 km chưa có nóc nhà.');
  var manh = k.lc.filter(function (s) { return s.d <= 2500 && s.bill >= m.cu.bill[2]; })[0];
  if (manh) gy.push(manh.ten + ' cách ' + met(manh.d) + ' đang chạy ' + so(manh.bill) + ' bill / ngày (nhóm cao): có dư địa giãn tải.');
  ly.push('Shop trên 2 năm cùng mức nóc riêng đang chạy khoảng ' + so(k.cu) + ' bill / ngày (tham chiếu, không phải dự báo).');
  if (DL.thieu_toa_do) ly.push('Còn ' + DL.thieu_toa_do + ' shop đang bán chưa có tọa độ: quanh các shop đó chưa tính chia khách.');
  ly.push('Sai số trung vị của doanh thu ước ' + pt(m.dt.sai) + '. Cần khảo sát thực địa trước khi chốt.');
  return { muc: muc, cau: cau, rr: rr, ly: ly, gy: gy };
}

// ---------- HIEN KET QUA ----------
function mauTl(t) { var ng = DL.nguong; return t == null ? '' : t <= ng ? 'c-xanh' : t <= ng * 1.25 ? 'c-vang' : t <= ng * 1.6 ? 'c-cam' : 'c-do'; }
function chonTab(t) {
  ['kl', 'data', 'lc', 'khac'].forEach(function (x) { $('t_' + x).hidden = x !== t; });
  [].forEach.call($('tab').children, function (b) { b.className = b.getAttribute('data-t') === t ? 'chon' : ''; });
}
function hien(k) {
  var m = DL.mh, dg = danhGia(k), g3 = k.gd[2], ng = DL.nguong; k.dg = dg;
  // tom tat: nhan danh gia + 3 so chinh
  $('tom').innerHTML = '<div class="huy ' + dg.muc[0] + '">' + dg.muc[1] + '<small>' + dg.cau + '</small></div>'
    + '<div class="o3"><div><b>' + tien(g3.dt) + '</b><span>Doanh thu / tháng, năm 2<br>' + khoang(g3.thap, g3.cao) + '</span></div>'
    + '<div><b class="' + mauTl(g3.tl) + '">' + (g3.tl == null ? '-' : pt(g3.tl)) + '</b><span>Thuê / doanh thu<br>ngưỡng ' + pt(ng) + '</span></div>'
    + '<div><b>' + tien(g3.dt * ng) + '</b><span>Thuê tối đa để đạt ' + pt(ng) + '<br>thận trọng ' + tien(g3.thap * ng) + '</span></div></div>';
  // KET LUAN
  var c = '<div class="cuon"><table><thead><tr><th>Giai đoạn</th><th>Bill<small>/ ngày</small></th><th>Doanh thu<small>/ tháng</small></th><th>Thuê<small>/ doanh thu</small></th></tr></thead><tbody>';
  k.gd.forEach(function (g, i) {
    c += '<tr' + (i === 2 ? ' class="dam"' : '') + '><td>' + g.ten.replace(/ \(.*/, '') + '</td><td>' + so(g.bill) + '</td><td>' + tien(g.dt) + '</td><td class="' + mauTl(g.tl) + '">' + (g.tl == null ? '-' : pt(g.tl)) + '</td></tr>';
  });
  c += '</tbody></table></div>';
  function ds(ten, a) { return a.length ? '<h3>' + ten + '</h3><ul>' + a.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : ''; }
  c += ds('Rủi ro', dg.rr) + ds('Gợi ý', dg.gy);
  c += '<details><summary>Lưu ý (' + dg.ly.length + ')</summary><ul>' + dg.ly.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></details>';
  $('kl').innerHTML = c;
  // DATA
  var h = '<div class="cuon"><table><thead><tr><th>DATA</th><th>500 m</th><th>1 km</th><th>2 km</th></tr></thead><tbody>';
  h += '<tr><td>Nóc nhà<small>dân ước ' + so(DL.nguoi_noc, 1) + ' người / nóc</small></td>' + k.n.map(function (x) { return '<td>' + so(x) + '<small>≈ ' + so(Math.round(x * DL.nguoi_noc / 100) * 100) + ' dân</small></td>'; }).join('') + '</tr>';
  h += '<tr><td>Nóc riêng<small>gần điểm này hơn mọi BHX</small></td>' + k.r.map(function (x, i) { return '<td>' + so(x) + '<small>' + (k.n[i] ? pt(x / k.n[i]) : '') + '</small></td>'; }).join('') + '</tr>';
  h += '<tr><td>Cao hơn<small>% trong ' + m.so_tat + ' shop miền</small></td>' + k.hang.map(function (x) { return '<td>' + so(x * 100) + '%</td>'; }).join('') + '</tr>';
  h += '<tr class="dam"><td>Bill ước / ngày<small>mức năm 2 shop mới</small></td><td>' + so(k.b[0]) + '</td><td>' + so(k.b[1]) + '</td><td>' + so(k.b[2]) + (m.b2000.c[1] > 0 ? '' : ' *') + '</td></tr>';
  h += '</tbody></table></div>';
  h += '<div class="mo" style="margin-top:5px">Dự phóng dùng cột 500 m. GTB ước ' + so(k.gtb, 1) + ' nghìn (5 shop gần nhất: ' + so(k.g5, 1) + ').' + (m.b2000.c[1] > 0 ? '' : ' * 2 km: nóc nhà không còn liên quan tới bill shop mới, lấy trung vị ' + m.so_tre + ' shop.') + '</div>';
  if (k.chinh) h += '<div class="mo" style="margin-top:5px"><b>Đang đo lại shop có sẵn ' + esc(k.chinh.ten) + '</b>' + (k.chinh.bill ? ': thực tế tháng ' + DL.thang + ' là ' + so(k.chinh.bill) + ' bill / ngày, ' + so(k.chinh.dt, 1) + ' tr / ngày, GTB ' + so(k.chinh.gtb, 1) + ' nghìn (khai trương ' + thangNam(k.chinh.kt) + ').' : '.') + '</div>';
  $('bang_noc').innerHTML = h;
  // SHOP LAN CAN
  var t = '<div class="cuon"><table class="lc"><thead><tr><th>Cách</th><th>Siêu thị</th><th>DT<small>tr / ngày</small></th><th>Bill<small>/ ngày</small></th><th>GTB<small>nghìn</small></th></tr></thead><tbody>';
  k.lc.slice(0, 6).forEach(function (s) {
    var phu = thangNam(s.kt) + (s.nd < 28 ? ' · mới bán ' + s.nd + ' ngày' : '') + (s.truoc > 50 && s.mat / s.truoc >= 0.005 ? ' · <span class="' + (s.mat / s.truoc >= 0.2 ? 'c-do' : '') + '">bị chia ' + pt(s.mat / s.truoc) + ' nóc riêng</span>' : '');
    t += '<tr><td>' + met(s.d) + '</td><td>' + esc(s.ten) + '<small>' + s.ma + ' · ' + phu + '</small></td><td>' + so(s.dt, 1) + '</td><td>' + so(s.bill) + '</td><td>' + so(s.gtb, 1) + '</td></tr>';
  });
  k.smGan.forEach(function (s) { t += '<tr><td>' + met(s.d) + '</td><td>' + esc(s.ten) + '<small>chuẩn bị mở' + (s.truoc > 50 ? ' · bị chia ' + pt(s.mat / s.truoc) + ' nóc riêng' : '') + '</small></td><td>-</td><td>-</td><td>-</td></tr>'; });
  var du = k.lc.slice(0, 6).filter(function (s) { return s.nd >= 28; });
  if (du.length >= 2) t += '<tr class="dam"><td colspan="2">Mẫu số chung (trung vị ' + du.length + ' shop)</td><td>' + so(giua(du.map(function (s) { return s.dt; })), 1) + '</td><td>' + so(giua(du.map(function (s) { return s.bill; }))) + '</td><td>' + so(giua(du.map(function (s) { return s.gtb; })), 1) + '</td></tr>';
  t += '</tbody></table></div><div class="mo" style="margin-top:5px">Số thật tháng ' + DL.thang + '. ' + (k.gan1 ? 'BHX gần nhất cách ' + met(k.gan1.d) + '; trung vị shop mới của miền ' + met(m.tre.gan) + '.' : '') + '</div>';
  $('bang_lc').innerHTML = t;
  if (!k.trongVung) {   // ngoai vung: khong hien so uoc (tinh voi 0 noc la sai)
    $('tom').innerHTML = '<div class="huy xam">' + dg.muc[1] + '<small>' + dg.cau + '</small></div>';
    $('kl').innerHTML = '<div class="mo">Chưa có dữ liệu nóc nhà cho điểm này. Vẫn xem được shop lân cận ở thẻ LÂN CẬN.</div>'; $('bang_noc').innerHTML = '<div class="mo">Chưa có dữ liệu nóc nhà cho điểm này.</div>';
  }
}
function thangNam(s) { return s && s.length >= 7 ? s.slice(5, 7) + '/' + s.slice(0, 4) : '?'; }
function banChep(k) {
  var L = [], dg = k.dg;
  L.push('ĐO LƯỜNG MẶT BẰNG - ' + k.lat.toFixed(6) + ', ' + k.lng.toFixed(6));
  L.push('Nóc nhà 500 m / 1 km / 2 km: ' + k.n.map(function (x) { return so(x); }).join(' / ') + ' (riêng: ' + k.r.map(function (x) { return so(x); }).join(' / ') + ')');
  k.gd.forEach(function (g) { L.push(g.ten + ': ' + so(g.bill) + ' bill / ngày, doanh thu ' + tien(g.dt) + ' / tháng (' + khoang(g.thap, g.cao) + ')' + (g.tl == null ? '' : ', thuê / DT ' + pt(g.tl))); });
  if (k.thue > 0) L.push('Giá thuê: ' + so(k.thue, k.thue % 1 ? 1 : 0) + ' tr / tháng. Thuê tối đa để đạt ' + pt(DL.nguong) + ': ' + tien(k.gd[2].dt * DL.nguong) + '.');
  L.push('Đánh giá: ' + dg.muc[1] + '. ' + dg.cau);
  if (k.lc.length) L.push('Shop lân cận: ' + k.lc.slice(0, 4).map(function (s) { return s.ten + ' ' + met(s.d) + ' (' + so(s.dt, 1) + ' tr, ' + so(s.bill) + ' bill, GTB ' + so(s.gtb, 1) + ')'; }).join('; '));
  if (dg.rr.length) L.push('Rủi ro: ' + dg.rr.join(' '));
  if (dg.gy.length) L.push('Gợi ý: ' + dg.gy.join(' '));
  L.push('Số shop tháng ' + DL.thang + '. Ước tính, cần khảo sát thực địa.');
  return L.join('\n');
}

// ---------- BAN DO ----------
var LopNoc = null;
function taoBanDo() {
  BD = L.map('bando', { zoomControl: true, attributionControl: true });
  // Nen duong: thu lan luot 3 may chu gach; noi nao mang khong vao duoc (3 o loi, chua o nao len) thi tu doi sang noi ke tiep
  var NEN = [['https://tile.openstreetmap.org/{z}/{x}/{y}.png', '© OpenStreetMap'], ['https://tile.openstreetmap.de/{z}/{x}/{y}.png', '© OpenStreetMap'],
             ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', 'Bản đồ: Esri']];
  function nen(i) {
    var lop = L.tileLayer(NEN[i][0], { maxZoom: 19, attribution: NEN[i][1] }), loi = 0, duoc = 0, doi = false;
    lop.on('tileload', function () { duoc++; });
    lop.on('tileerror', function () {
      if (++loi < 3 || duoc > 0 || doi || i + 1 >= NEN.length) return; doi = true;
      var co = BD.hasLayer(lop); BD.removeLayer(lop); LOP.duong = nen(i + 1); luu('mb_nen', String(i + 1)); if (co) LOP.duong.addTo(BD);
    });
    return lop;
  }
  LOP.duong = nen(Math.min(NEN.length - 1, +(doc('mb_nen') || 0) || 0)).addTo(BD);
  LOP.vetinh = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Ảnh: Esri' });
  LopNoc = L.Layer.extend({
    onAdd: function (map) { this._m = map; var c = this._c = L.DomUtil.create('canvas', 'leaflet-zoom-hide'); c.style.pointerEvents = 'none'; map.getPanes().overlayPane.appendChild(c); map.on('moveend zoomend resize', this._ve, this); this._ve(); },
    onRemove: function (map) { L.DomUtil.remove(this._c); map.off('moveend zoomend resize', this._ve, this); },
    dat: function (P, rg) { this._P = P; this._rg = rg; if (this._m) this._ve(); },
    _ve: function () {
      var m = this._m, s = m.getSize(), c = this._c, dpr = window.devicePixelRatio || 1; L.DomUtil.setPosition(c, m.containerPointToLayerPoint([0, 0]));
      c.width = s.x * dpr; c.height = s.y * dpr; c.style.width = s.x + 'px'; c.style.height = s.y + 'px';
      var g = c.getContext('2d'); g.scale(dpr, dpr); if (!this._P || !HIEN_NOC) return;
      var z = m.getZoom(), w = z >= 17 ? 5 : z >= 16 ? 3.5 : z >= 15 ? 2.5 : 1.6, al = z >= 15 ? 0.9 : 0.7, la = this._P.la, ln = this._P.ln, bd = m.getBounds().pad(0.02);
      for (var lop = 0; lop < 2; lop++) {
        g.fillStyle = lop ? 'rgba(228,87,46,' + al + ')' : 'rgba(90,108,124,' + (al - 0.15) + ')';
        for (var i = 0; i < la.length; i++) { if (this._rg[i] !== lop || !bd.contains([la[i], ln[i]])) continue; var p = m.latLngToContainerPoint([la[i], ln[i]]); g.fillRect(p.x - w / 2, p.y - w / 2, w, w); }
      }
    }
  });
  LOP.noc = new LopNoc().addTo(BD); LOP.st = L.layerGroup().addTo(BD); LOP.vong = L.layerGroup().addTo(BD);
  veShop();
  var b = L.latLngBounds(DL.st.map(function (s) { return [s[2], s[3]]; })); BD.fitBounds(b.isValid() ? b : [[8.5, 105], [10.4, 106.3]]);
  BD.on('click', function (e) { datDiem(e.latlng.lat, e.latlng.lng); });
}
function veShop() {
  LOP.st.clearLayers();
  tatCaBHX().forEach(function (s) {
    var co = s.loai === 'co', mk = L.circleMarker([s.lat, s.lng], { radius: 6, color: '#fff', weight: 1.5, fillColor: co ? '#0b7a3e' : '#d9680c', fillOpacity: 1 }).addTo(LOP.st);
    var tt = '<b>' + esc(s.ten) + '</b>' + (co ? '<br>' + s.ma + ' · khai trương ' + thangNam(s.kt) + '<br>Tháng ' + DL.thang + ': ' + so(s.dt, 1) + ' tr / ngày · ' + so(s.bill) + ' bill · GTB ' + so(s.gtb, 1) : '<br>Chuẩn bị mở');
    mk.bindPopup(tt + '<br><button class="nut nho" style="margin-top:6px" onclick="datDiem(' + s.lat + ',' + s.lng + ')">Đo tại đây</button>');
    mk.on('click', function (e) { L.DomEvent.stopPropagation(e); });
  });
}
var DANG = 0;
async function datDiem(lat, lng, giuKhung) {
  DIEM = { lat: lat, lng: lng }; BD.closePopup();
  if (!GHIM) GHIM = L.marker([lat, lng], { icon: L.divIcon({ className: '', html: '<div class="ghim"></div>', iconSize: [26, 26], iconAnchor: [13, 30] }), interactive: false }).addTo(BD); else GHIM.setLatLng([lat, lng]);
  LOP.vong.clearLayers();
  [[500, '500 m'], [1000, '1 km'], [2000, '2 km']].forEach(function (v) {
    L.circle([lat, lng], { radius: v[0], color: '#c62828', weight: 1.5, fill: false, dashArray: '6 5', interactive: false }).addTo(LOP.vong);
    L.marker([lat + v[0] / DEG, lng], { interactive: false, icon: L.divIcon({ className: 'nhan-vong', html: v[1], iconSize: [46, 16], iconAnchor: [23, 8] }) }).addTo(LOP.vong);
  });
  if (!giuKhung) BD.fitBounds(L.latLng(lat, lng).toBounds(2300), { animate: false });
  var toaDo = lat.toFixed(6) + ', ' + lng.toFixed(6); $('td_hien').textContent = 'Điểm ghim: ' + toaDo;
  hanhChinh(lat, lng).then(function (t) { if (t && DIEM && DIEM.lat === lat && DIEM.lng === lng) $('td_hien').innerHTML = 'Điểm ghim: <b>' + esc(t) + '</b> · ' + toaDo; }).catch(function () {});
  $('b_gg').href = 'https://www.google.com/maps/search/?api=1&query=' + lat.toFixed(6) + ',' + lng.toFixed(6); $('b_gg').hidden = false;
  await chay();
}
function docThue() {   // trieu / thang. Go theo DONG (45000000, 45.000.000) hoac NGHIN (45000) thi tu doi ve trieu va SUA LAI o nhap cho nguoi dung thay
  var s = String($('o_thue').value).replace(/\s/g, ''), v;
  if (/^\d{1,3}([.,]\d{3})+$/.test(s)) v = +s.replace(/[.,]/g, ''); else v = parseFloat(s.replace(',', '.'));
  if (!(v > 0)) return 0;
  if (v >= 1000) { v = Math.round(v / (v >= 100000 ? 1e5 : 100)) / 10; $('o_thue').value = String(v).replace('.', ','); }
  return v;
}
async function taiMucLuc() { MUC = await (await fetch('n/muc_luc.json', { cache: 'no-cache' })).json(); }
async function chay() {
  if (!DIEM) return; var lan = ++DANG; $('cho').hidden = false;
  try {
    if (!MUC) { try { await taiMucLuc(); } catch (e) { MUC = null; throw new Error('Chưa tải được dữ liệu nóc nhà'); } }
    var thue = docThue();
    var k = await phanTich(DIEM.lat, DIEM.lng, thue); if (lan !== DANG) return;
    var dau = !KQ; KQ = k; LOP.noc.dat(k.P, k.rg); hien(k); if (dau) chonTab('kl');
  } catch (e) { if (lan !== DANG) return; $('td_hien').textContent = 'Lỗi khi đo: ' + (e && e.message || e) + '. Kiểm tra mạng rồi thử lại.'; }
  finally { if (lan === DANG) $('cho').hidden = true; }
}
function docToaDo(s) {
  s = String(s || '').trim(); if (!s) return null; var m, a, b;
  if ((m = s.match(/(\d+)°\s*(\d+)['′]\s*([\d.]+)["″]?\s*([NS])[,\s]+(\d+)°\s*(\d+)['′]\s*([\d.]+)["″]?\s*([EW])/i))) { a = (+m[1] + m[2] / 60 + m[3] / 3600) * (/s/i.test(m[4]) ? -1 : 1); b = (+m[5] + m[6] / 60 + m[7] / 3600) * (/w/i.test(m[8]) ? -1 : 1); }
  else if ((m = s.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/)) || (m = s.match(/[?&](?:q|ll|query|destination|center|daddr)=(?:loc:)?(-?\d+\.\d+)(?:,|%2C)\s*(-?\d+\.\d+)/i)) || (m = s.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/)) || (m = s.match(/#(-?\d+\.\d+),(-?\d+\.\d+)/))) { a = +m[1]; b = +m[2]; }
  else if (/https?:\/\/\S+/i.test(s)) return 'link';
  else if ((m = s.match(/(-?\d{1,3}[.,]\d+)\s*[,; ]\s*(-?\d{1,3}[.,]\d+)/))) { a = +m[1].replace(',', '.'); b = +m[2].replace(',', '.'); }
  else return null;
  if (Math.abs(a) > 90 && Math.abs(b) <= 90) { var t = a; a = b; b = t; }
  return (Math.abs(a) <= 90 && Math.abs(b) <= 180) ? [a, b] : null;
}

// ---------- DON VI HANH CHINH (xa / phuong + tinh sau sap nhap 2025; ranh tu hc.json) ----------
var HC = null;
function taiHC() {
  if (!HC) HC = fetch('hc.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) {
    d.xa.forEach(function (x) { x[3].forEach(function (v) { for (var i = 2; i < v.length; i++) v[i] += v[i - 2]; }); });   // doi hieu so ve toa do that
    return d;
  }).catch(function (e) { HC = null; throw e; });
  return HC;
}
async function hanhChinh(lat, lng) {
  var d = await taiHC(), y = lat * 1e5, x = lng * 1e5;
  for (var k = 0; k < d.xa.length; k++) {
    var q = d.xa[k], b = q[2]; if (y < b[0] || y > b[2] || x < b[1] || x > b[3]) continue;
    var trong = false;
    q[3].forEach(function (v) { for (var i = 0, j = v.length - 2; i < v.length; j = i, i += 2) { if ((v[i] > y) !== (v[j] > y) && x < (v[j + 1] - v[i + 1]) * (y - v[i]) / (v[j] - v[i]) + v[i + 1]) trong = !trong; } });
    if (trong) return q[0] + (q[1] >= 0 ? ', ' + d.tinh[q[1]] : '');
  }
  return null;
}

// ---------- DIEM CHUAN BI MO (luu tren may) ----------
function veDsLuu() {
  var a = dsLuu(), h = '';
  (DL.sm || []).forEach(function (s) { h += '<div class="sm-dong"><span><b>' + esc(s[1]) + '</b><br><small class="mo">danh sách chung · ' + s[2].toFixed(5) + ', ' + s[3].toFixed(5) + '</small></span><button class="nut phu nho" onclick="datDiem(' + s[2] + ',' + s[3] + ')">Đo</button></div>'; });
  a.forEach(function (s, i) { h += '<div class="sm-dong"><span><b>' + esc(s.ten) + '</b><br><small class="mo">' + s.lat.toFixed(5) + ', ' + s.lng.toFixed(5) + '</small></span><button class="nut phu nho" onclick="datDiem(' + s.lat + ',' + s.lng + ')">Đo</button><button class="nut phu nho" onclick="xoaLuu(' + i + ')">Xóa</button></div>'; });
  $('ds_sm').innerHTML = h || '<div class="mo" style="margin-top:8px">Chưa có điểm nào.</div>';
}
function xoaLuu(i) { var a = dsLuu(); if (!a[i] || !confirm('Xóa điểm "' + a[i].ten + '"?')) return; a.splice(i, 1); luu('mb_sm', JSON.stringify(a)); veDsLuu(); veShop(); chay(); }
function luuDiem() {
  var ten = $('o_ten').value.trim(); if (!DIEM) { alert('Chưa ghim điểm nào.'); return; } if (!ten) { alert('Nhập tên điểm trước khi lưu.'); $('o_ten').focus(); return; }
  var a = dsLuu(); a.push({ ten: ten, lat: +DIEM.lat.toFixed(6), lng: +DIEM.lng.toFixed(6) }); luu('mb_sm', JSON.stringify(a)); $('o_ten').value = ''; veDsLuu(); veShop(); chay();
}

// ---------- GHI CHU CACH TINH ----------
function veCachTinh() {
  var m = DL.mh;
  $('cachtinh').innerHTML = '<ul>' + [
    'Nóc nhà: đếm các công trình từ 20 m² trở lên trong bộ Overture Maps (gộp Microsoft, Google, OpenStreetMap; nhận dạng từ ảnh vệ tinh). Khu mới xây có thể thiếu; 1 nóc không phải lúc nào cũng là 1 hộ (dãy trọ, chung cư, kho xưởng).',
    'Nóc riêng: nóc nhà mà điểm ghim gần hơn mọi BHX có sẵn và điểm chuẩn bị mở.',
    'Lượt bill: khớp trên ' + m.so_tre + ' shop của miền mở dưới 24 tháng (số thật tháng ' + DL.thang + ', trung vị ' + so(m.tre.bill[1]) + ' bill / ngày). Mật độ nóc nhà chỉ giải thích một phần nhỏ: nóc riêng 500 m tăng gấp đôi thì bill tăng khoảng ' + so((Math.pow(2, m.b500.c[1]) - 1) * 100) + '%. Sai số trung vị ' + pt(m.b500.sai) + '.',
    'Giai đoạn: theo đường tăng trưởng thật của shop mở từ 2025: tháng 1 - 3 bằng ' + pt(m.gd.t1_3) + ', tháng 4 - 12 bằng ' + pt(m.gd.t4_12) + ' mức tháng 13 - 24 (trung vị ' + so(m.gd.bill[0]) + ' / ' + so(m.gd.bill[1]) + ' / ' + so(m.gd.bill[2]) + ' bill).',
    'GTB: theo 5 shop gần nhất và mật độ 1 km; sai số trung vị ' + pt(m.gtb.sai) + '.',
    'Doanh thu = lượt bill x GTB x 30 ngày. Khoảng thường gặp: x' + so(m.dt.q[1], 2) + ' đến x' + so(m.dt.q[2], 2) + ' (một nửa số shop); khoảng rộng: x' + so(m.dt.q[0], 2) + ' đến x' + so(m.dt.q[3], 2) + ' (8 / 10 shop).',
    'Shop trên 24 tháng (' + m.so_cu + ' shop) chạy trung vị ' + so(m.cu.bill[1]) + ' bill / ngày, nhưng phần lớn đã mở trên 4 năm ở vị trí chọn trước: không dùng để dự phóng shop mới.',
    'Ngưỡng hiệu quả: giá thuê / doanh thu năm 2 không quá ' + pt(DL.nguong) + '.',
    'Shop có sẵn: ' + DL.st.length + ' shop có tọa độ; còn ' + DL.thieu_toa_do + ' shop đang bán chưa có tọa độ. Chưa có dữ liệu đối thủ.'
  ].map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>';
}

// ---------- KHOI DONG ----------
async function vao(d) {
  if (!window.L) { var e0 = new Error('Chưa tải được bản đồ. Kiểm tra mạng rồi tải lại trang.'); e0.banDo = true; throw e0; }
  DL = d; $('khoa').hidden = true; $('app').hidden = false;
  $('phu').textContent = 'Bách Hóa Xanh · ' + DL.st.length + ' shop · số tháng ' + DL.thang;
  try { await taiMucLuc(); } catch (e) { MUC = null; }   // loi mang: lan do dau se tai lai va bao ro
  taoBanDo(); veDsLuu(); veCachTinh(); $('s_kq').hidden = false; chonTab('khac');
  $('tom').innerHTML = '<div class="mo">Chưa có điểm ghim. Chạm vào bản đồ, dán link Google Maps hoặc bấm "Lấy vị trí hiện tại" để đo.</div>';
  var h = docToaDo(location.hash); if (h && h !== 'link') { var t = (location.hash.match(/,t=([\d.]+)/) || [])[1]; if (t) $('o_thue').value = t; datDiem(h[0], h[1]); }
}
function ganSuKien() {
  $('mo').onclick = async function () {
    var ma = $('ma').value; if (!ma.trim()) return; $('loi_ma').textContent = 'Đang mở...';
    try { await vao(await moBangMa(ma)); } catch (e) { $('loi_ma').textContent = (e && e.name === 'OperationError') ? 'Mã truy cập không đúng.' : 'Không mở được dữ liệu: ' + (e && e.message || e); }
  };
  $('ma').onkeydown = function (e) { if (e.key === 'Enter') $('mo').click(); };
  $('b_ghim').onclick = async function () {
    var s = $('o_td').value, r = docToaDo(s), HD = 'Trong Google Maps: nhấn giữ vào điểm, chép dòng tọa độ rồi dán vào đây.';
    if (r === 'link') {   // link rut gon (maps.app.goo.gl): trinh duyet khong tu mo duoc -> nho script do-mat-bang-link mo ho va tra toa do
      var link = (s.match(/https?:\/\/\S+/) || [''])[0]; r = null;
      if (!DL.gm || !DL.gm.url) { $('td_hien').textContent = 'Link rút gọn không chứa tọa độ. ' + HD; return; }
      $('td_hien').textContent = 'Đang đọc link Google Maps...';
      var kq = null; try { kq = await (await fetch(DL.gm.url + '?k=' + encodeURIComponent(DL.gm.k) + '&u=' + encodeURIComponent(link))).json(); if (kq && kq.lat) r = [kq.lat, kq.lng]; } catch (e) {}
      if (!r && kq && kq.gan) {   // dia diem co ten: Google chi cho vi tri gan dung -> dua ban do toi do, nguoi dung cham dung diem
        BD.setView(kq.gan, 15, { animate: false }); $('td_hien').textContent = 'Link này là địa điểm có tên, Google không kèm tọa độ. Bản đồ đã chuyển tới gần đó (có thể lệch vài km): chạm đúng vị trí để ghim. Muốn chính xác: trong Google Maps nhấn giữ để thả ghim rồi chia sẻ link đó.'; return;
      }
      if (!r) { $('td_hien').textContent = 'Chưa đọc được tọa độ từ link này. ' + HD; return; }
    }
    if (!r) { $('td_hien').textContent = 'Chưa đọc được tọa độ. Ví dụ: 10.034512, 105.786734'; return; }
    datDiem(r[0], r[1]);
  };
  $('o_td').addEventListener('paste', function () { setTimeout(function () { hienXoa(); $('b_ghim').click(); }, 60); });   // dan xong tu ghim, khoi bam them
  $('o_td').onkeydown = function (e) { if (e.key === 'Enter') $('b_ghim').click(); };
  $('b_toi').onclick = function () {
    if (!navigator.geolocation) { $('td_hien').textContent = 'Máy không hỗ trợ định vị.'; return; }
    $('td_hien').textContent = 'Đang lấy vị trí...';
    navigator.geolocation.getCurrentPosition(function (p) { datDiem(p.coords.latitude, p.coords.longitude); }, function () { $('td_hien').textContent = 'Không lấy được vị trí. Bật định vị và cho phép app dùng vị trí.'; }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  };
  [].forEach.call($('che_do').children, function (b) { b.onclick = function () {   // che do xem: Mac dinh (duong) / Ve tinh
    var vt = b.getAttribute('data-c') === 'vetinh'; if (vt === VE_TINH) return; VE_TINH = vt;
    if (vt) { BD.removeLayer(LOP.duong); LOP.vetinh.addTo(BD); } else { BD.removeLayer(LOP.vetinh); LOP.duong.addTo(BD); }
    [].forEach.call($('che_do').children, function (x) { x.className = x === b ? 'chon' : ''; });
  }; });
  var hienXoa = function () { $('b_xoa').hidden = !$('o_td').value; };
  $('o_td').addEventListener('input', hienXoa);
  $('b_xoa').onclick = function () { $('o_td').value = ''; hienXoa(); $('o_td').focus(); };
  $('o_thue').oninput = function () { clearTimeout(CHO_THUE); CHO_THUE = setTimeout(function () { CHO_THUE = null; chay(); }, 500); };
  $('b_luu').onclick = luuDiem;
  $('b_thoat').onclick = function () { if (confirm('Xóa mã truy cập đã nhớ trên máy này?')) { xoa('mb_k'); location.reload(); } };
  [].forEach.call($('tab').children, function (b) { b.onclick = function () { chonTab(b.getAttribute('data-t')); }; });
  function chep(s, bao) {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(s).then(function () { $('xem_bao').textContent = bao; }, function () { prompt('Chép nội dung:', s); }); else prompt('Chép nội dung:', s);
  }
  $('b_xuat').onclick = xuatKetQua; $('b_chiase').onclick = chiaSeAnh; $('b_taianh').onclick = taiAnhVe;
  $('b_chepchu').onclick = function () { if (ANH_XUAT) chep(ANH_XUAT.loi, 'Đã chép tóm tắt kèm link Google Maps.'); };
  $('b_dongxem').onclick = function () { if (history.state && history.state.xem) history.back(); else $('xem').hidden = true; };
  window.addEventListener('popstate', function () { if ($('xem')) $('xem').hidden = true; });
  try { if (history.state && history.state.xem) history.replaceState(null, ''); } catch (x) {}   // tai lai trang luc dang xem truoc: bo dau cu, khong thi nut Dong se lui ra khoi app
}
// ---------- XUAT KET QUA: 1 anh PNG "phieu danh gia mat bang", ve bang canvas (khong can thu vien) ----------
//  Be ngang 500 x 2,4 = 1.200 px, chu doc duoc tren dien thoai. KHONG co chu chu thich duoi chan: co so tinh nam o dau phieu.
var CHO_THUE = null, ANH_XUAT = null, MAU_DG = { xanh: '#0b7a3e', vang: '#a67c00', cam: '#d9680c', 'do': '#c62828', xam: '#5d6b62' }, MAU_TL = { 'c-xanh': '#0b7a3e', 'c-vang': '#a67c00', 'c-cam': '#d9680c', 'c-do': '#c62828', '': '#17251c' };
function taiAnh(u) { return new Promise(function (ok) { var i = new Image(), t = setTimeout(function () { ok(null); }, 6000); i.crossOrigin = 'anonymous'; i.onload = function () { clearTimeout(t); ok(i); }; i.onerror = function () { clearTimeout(t); ok(null); }; i.src = u; }); }
async function veBanDo(g, x0, y0, w, h, k) {
  // o ban do muc 15 ve nho mot nua (net khi phong to), ti le bang muc 14: vong 2 km nam gon trong khung
  var z = 15, TI = 128, n = Math.pow(2, z) * TI, q = function (lat, lng) { var s = Math.sin(lat * Math.PI / 180); return [(lng + 180) / 360 * n, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n]; };
  var c = q(k.lat, k.lng), L = c[0] - w / 2, T = c[1] - h / 2, px = function (lat, lng) { var p = q(lat, lng); return [x0 + p[0] - L, y0 + p[1] - T]; };
  g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip(); g.fillStyle = '#e9ede6'; g.fillRect(x0, y0, w, h);
  var NEN = VE_TINH ? [function (x, y) { return 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/' + z + '/' + y + '/' + x; }]
    : [function (x, y) { return 'https://tile.openstreetmap.org/' + z + '/' + x + '/' + y + '.png'; }, function (x, y) { return 'https://tile.openstreetmap.de/' + z + '/' + x + '/' + y + '.png'; },
       function (x, y) { return 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/' + z + '/' + y + '/' + x; }];
  var o = [], tot = null, soTot = 0; for (var tx = Math.floor(L / TI); tx <= Math.floor((L + w) / TI); tx++) for (var ty = Math.floor(T / TI); ty <= Math.floor((T + h) / TI); ty++) o.push([tx, ty]);
  for (var b = 0; b < NEN.length; b++) {
    var anh = await Promise.all(o.map(function (t) { return taiAnh(NEN[b](t[0], t[1])); })), thieu = [], du;
    anh.forEach(function (im, i) { if (!im) thieu.push(i); });
    if (thieu.length && thieu.length <= o.length / 2) { var lai = await Promise.all(thieu.map(function (i) { return taiAnh(NEN[b](o[i][0], o[i][1])); })); thieu.forEach(function (i, j) { anh[i] = lai[j]; }); }   // o hong: thu lai 1 lan cung may chu
    du = anh.filter(Boolean).length;
    if (du > soTot) { tot = anh; soTot = du; } if (du === o.length || (!du && navigator.onLine === false)) break;
  }
  if (tot) tot.forEach(function (im, i) { if (im) g.drawImage(im, x0 + o[i][0] * TI - L, y0 + o[i][1] * TI - T, TI, TI); });
  if (!VE_TINH && tot) { g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(x0, y0, w, h); }
  for (var lop = 0; lop < 2; lop++) {   // noc nha: xam truoc, cam (noc rieng) sau
    g.fillStyle = lop ? 'rgba(228,87,46,.95)' : 'rgba(80,98,114,.85)';
    for (var i = 0; i < k.P.la.length; i++) { if ((k.rg[i] ? 1 : 0) !== lop) continue; var p = px(k.P.la[i], k.P.ln[i]); if (p[0] < x0 || p[0] > x0 + w || p[1] < y0 || p[1] > y0 + h) continue; g.fillRect(p[0] - 0.9, p[1] - 0.9, 1.8, 1.8); }
  }
  var mpp = 156543.03392 * Math.cos(k.lat * Math.PI / 180) / Math.pow(2, 14), tam = px(k.lat, k.lng);
  [[500, '500 m'], [1000, '1 km'], [2000, '2 km']].forEach(function (v) {
    var r = v[0] / mpp; g.lineWidth = 1.5; g.strokeStyle = '#c62828'; g.setLineDash([6, 5]); g.beginPath(); g.arc(tam[0], tam[1], r, 0, 2 * Math.PI); g.stroke(); g.setLineDash([]);
    if (tam[1] - r > y0 + 8) { g.font = '700 11px system-ui, Arial, sans-serif'; var tw = g.measureText(v[1]).width + 8; g.fillStyle = 'rgba(255,255,255,.92)'; g.fillRect(tam[0] - tw / 2, tam[1] - r - 8, tw, 16); g.fillStyle = '#333'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(v[1], tam[0], tam[1] - r); }
  });
  tatCaBHX().forEach(function (s) {
    var p = px(s.lat, s.lng); if (p[0] < x0 - 10 || p[0] > x0 + w + 10 || p[1] < y0 - 10 || p[1] > y0 + h + 10) return; if (k.chinh && s.ma === k.chinh.ma && s.ten === k.chinh.ten) return;
    g.beginPath(); g.arc(p[0], p[1], 6, 0, 2 * Math.PI); g.fillStyle = s.loai === 'co' ? '#0b7a3e' : '#d9680c'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
    g.font = '700 11px system-ui, Arial, sans-serif'; g.textAlign = p[0] > x0 + w - 120 ? 'right' : 'left'; g.textBaseline = 'middle'; var tx2 = p[0] + (g.textAlign === 'right' ? -10 : 10);
    g.lineWidth = 3; g.lineJoin = 'round'; g.strokeStyle = 'rgba(255,255,255,.95)'; g.strokeText(s.ten, tx2, p[1]); g.fillStyle = '#0b3d20'; g.fillText(s.ten, tx2, p[1]);
  });
  g.beginPath(); g.moveTo(tam[0], tam[1]); g.lineTo(tam[0] - 7, tam[1] - 11); g.arc(tam[0], tam[1] - 16, 8.6, Math.PI * 0.8, Math.PI * 2.2); g.closePath(); g.fillStyle = '#c62828'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
  g.beginPath(); g.arc(tam[0], tam[1] - 16, 3, 0, 2 * Math.PI); g.fillStyle = '#fff'; g.fill();
  g.restore(); g.lineWidth = 1; g.strokeStyle = '#d5ded7'; g.strokeRect(x0 + 0.5, y0 + 0.5, w - 1, h - 1);
}
async function vePhieu(k, ghiChu, hc) {
  var W = 500, S = 2.4, CAO = 3400, c = document.createElement('canvas'), m = DL.mh, dg = k.dg, g3 = k.gd[2], ng = DL.nguong, y = 0, LE = 14, R = W - LE, RONG = W - 2 * LE, MO = '#5d6b62';
  c.width = W * S; c.height = CAO * S; var g = c.getContext('2d'); g.scale(S, S); g.fillStyle = '#fff'; g.fillRect(0, 0, W, CAO);
  var F = function (px, dam) { return (dam ? '700 ' : '400 ') + px + 'px system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif'; };
  function chu(t, x, yy, px, mau, dam, can) { g.font = F(px, dam); g.fillStyle = mau || '#17251c'; g.textAlign = can || 'left'; g.textBaseline = 'alphabetic'; g.fillText(t, x, yy); }
  function tach(t, rong, px, dam) { g.font = F(px, dam); var tu = String(t).split(' '), dong = '', a = []; for (var i = 0; i < tu.length; i++) { var thu = dong ? dong + ' ' + tu[i] : tu[i]; if (g.measureText(thu).width > rong && dong) { a.push(dong); dong = tu[i]; } else dong = thu; } if (dong) a.push(dong); return a; }
  function goi(t, x, yy, rong, px, mau, dam) { var cao = Math.round(px * 1.38); tach(t, rong, px, dam).forEach(function (d) { chu(d, x, yy, px, mau, dam); yy += cao; }); return yy; }
  function cat(t, rong, px, dam) { g.font = F(px, dam); if (g.measureText(t).width <= rong) return t; while (t.length > 1 && g.measureText(t + '…').width > rong) t = t.slice(0, -1); return t + '…'; }
  function hop(x, yy, w, h, mau, r) { g.fillStyle = mau; g.beginPath(); if (g.roundRect) g.roundRect(x, yy, w, h, r || 0); else g.rect(x, yy, w, h); g.fill(); }
  function ke(yy) { g.fillStyle = '#d5ded7'; g.fillRect(LE, yy, RONG, 1); }
  function muc(t) { y += 24; chu(t, LE, y, 13, '#0b7a3e', true); y += 7; g.fillStyle = '#0b7a3e'; g.fillRect(LE, y, RONG, 1.5); y += 1; }
  // 1) dau phieu: co so tinh nam o day
  var n = new Date(), hai = function (x) { return (x < 10 ? '0' : '') + x; }, ngay = hai(n.getDate()) + '/' + hai(n.getMonth() + 1) + '/' + n.getFullYear() + ' ' + hai(n.getHours()) + ':' + hai(n.getMinutes());
  var td = k.lat.toFixed(6) + ', ' + k.lng.toFixed(6), cao1 = ghiChu ? 112 : 92;
  hop(0, 0, W, cao1, '#0b7a3e'); chu('ĐÁNH GIÁ MẶT BẰNG', LE, 30, 20, '#fff', true); chu(ngay, R, 30, 12, 'rgba(255,255,255,.9)', false, 'right'); y = 52;
  if (ghiChu) { chu(cat(ghiChu, RONG, 15, true), LE, y, 15, '#fff', true); y += 20; }
  chu(cat((hc ? hc + ' · ' : '') + td, RONG, 12.5, !ghiChu), LE, y, 12.5, '#fff', !ghiChu); y += 19;
  chu(cat('Số tháng ' + DL.thang + ' · ước theo ' + m.so_tre + ' shop mở dưới 24 tháng · sai số trung vị ' + pt(m.dt.sai), RONG, 11, false), LE, y, 11, 'rgba(255,255,255,.88)'); y = cao1 + 10;
  // 2) nhan danh gia
  var dc = tach(dg.cau, RONG - 24, 13, false), caoNhan = 34 + dc.length * 18 + 4;
  hop(LE, y, RONG, caoNhan, MAU_DG[dg.muc[0]], 10); chu(dg.muc[1], LE + 12, y + 24, 17, '#fff', true); goi(dg.cau, LE + 12, y + 44, RONG - 24, 13, '#fff'); y += caoNhan + 8;
  // 3) ba so chinh
  var ow = (RONG - 12) / 3, O3 = [[tien(g3.dt), '#17251c', 'Doanh thu / tháng, năm 2', khoang(g3.thap, g3.cao)],
    [g3.tl == null ? '-' : pt(g3.tl), MAU_TL[mauTl(g3.tl)], 'Thuê / doanh thu năm 2', k.thue > 0 ? 'thuê ' + so(k.thue, k.thue % 1 ? 1 : 0) + ' tr · ngưỡng ' + pt(ng) : 'chưa nhập giá thuê'],
    [tien(g3.dt * ng), '#17251c', 'Thuê tối đa để đạt ' + pt(ng), 'thận trọng ' + tien(g3.thap * ng)]];
  O3.forEach(function (o, i) { var x = LE + i * (ow + 6); hop(x, y, ow, 70, '#f1f5f0', 9); chu(o[0], x + ow / 2, y + 27, 19, o[1], true, 'center'); chu(cat(o[2], ow - 6, 11, false), x + ow / 2, y + 46, 11, MO, false, 'center'); chu(cat(o[3], ow - 6, 11, false), x + ow / 2, y + 61, 11, MO, false, 'center'); });
  y += 70 + 10;
  // 4) ban do
  await veBanDo(g, LE, y, RONG, 452, k); y += 452 + 15;
  var xg = LE; [['#e4572e', 'Nóc riêng điểm ghim'], ['#506272', 'Nóc gần BHX khác hơn'], ['#0b7a3e', 'BHX có sẵn'], ['#d9680c', 'Chuẩn bị mở']].forEach(function (a) { g.fillStyle = a[0]; g.fillRect(xg, y - 8, 8, 8); chu(a[1], xg + 11, y, 10.5, MO); xg += 11 + g.measureText(a[1]).width + 12; });
  // 6) doanh thu du kien
  var D = [R - 232, R - 96, R - 4];
  muc('DOANH THU DỰ KIẾN'); y += 16; ['Bill / ngày', 'Doanh thu / tháng', 'Thuê / DT'].forEach(function (t, i) { chu(t, D[i], y, 11.5, MO, true, 'right'); }); y += 6; ke(y);
  k.gd.forEach(function (gd, i) {
    var dam = i === 2; if (dam) hop(LE, y + 1, RONG, 39, '#e3f1e7'); y += 18; chu(gd.ten, LE + (dam ? 4 : 0), y, 13, null, dam); chu(so(gd.bill), D[0], y, 13.5, null, dam, 'right'); chu(tien(gd.dt), D[1], y, 13.5, null, dam, 'right');
    chu(gd.tl == null ? '-' : pt(gd.tl), D[2], y, 13.5, MAU_TL[mauTl(gd.tl)], true, 'right'); y += 14; chu(khoang(gd.thap, gd.cao), D[1], y, 10.5, MO, false, 'right'); y += 6; if (!dam) ke(y);
  });
  y += 16; chu('GTB ước ' + so(k.gtb, 1) + ' nghìn (5 shop gần nhất: ' + so(k.g5, 1) + ' nghìn). Số nhỏ dưới doanh thu: từ mức thận trọng đến mức cao.', LE, y, 10.5, MO);
  if (k.chinh) { y += 16; y = goi('Đang đo lại shop có sẵn ' + k.chinh.ten + (k.chinh.bill ? ': thực tế tháng ' + DL.thang + ' là ' + so(k.chinh.bill) + ' bill / ngày, ' + so(k.chinh.dt, 1) + ' tr / ngày, GTB ' + so(k.chinh.gtb, 1) + ' nghìn (khai trương ' + thangNam(k.chinh.kt) + ').' : '.'), LE, y, RONG, 11.5, '#17251c', true) - 16; }
  // 8) rui ro, luu y, goi y: phieu ket thuc bang noi dung
  function ds(ten, a, cham) { if (!a.length) return; muc(ten); y += 4; a.forEach(function (t) { y += 16; g.fillStyle = cham; g.beginPath(); g.arc(LE + 4, y - 4.5, 2.4, 0, 2 * Math.PI); g.fill(); y = goi(t, LE + 14, y, RONG - 16, 13, '#17251c') - 18 + 4; }); }
  ds('RỦI RO', dg.rr, '#c62828'); ds('LƯU Ý', dg.ly, MO); ds('GỢI Ý', dg.gy, '#0b7a3e');
  // 5) DATA
  var C = [R - 160, R - 80, R - 4], sao = !(m.b2000.c[1] > 0);
  muc('DATA'); y += 16; ['500 m', '1 km', '2 km'].forEach(function (t, i) { chu(t, C[i], y, 11.5, MO, true, 'right'); }); y += 6; ke(y);
  [['Nóc nhà', 'dân ước ' + so(DL.nguoi_noc, 1) + ' người / nóc', k.n.map(function (x) { return so(x); }), k.n.map(function (x) { return '≈ ' + so(Math.round(x * DL.nguoi_noc / 100) * 100) + ' dân'; })],
   ['Nóc riêng', 'gần điểm này hơn mọi BHX', k.r.map(function (x) { return so(x); }), k.r.map(function (x, i) { return k.n[i] ? pt(x / k.n[i]) : ''; })],
   ['Xếp hạng nóc nhà', 'cao hơn bao nhiêu % trong ' + m.so_tat + ' shop của miền', k.hang.map(function (x) { return so(x * 100) + '%'; }), null]
  ].forEach(function (r) { y += 18; chu(r[0], LE, y, 13); r[2].forEach(function (t, i) { chu(t, C[i], y, 13.5, null, false, 'right'); }); y += 14; chu(r[1], LE, y, 10.5, MO); if (r[3]) r[3].forEach(function (t, i) { chu(t, C[i], y, 10.5, MO, false, 'right'); }); y += 6; ke(y); });
  hop(LE, y + 1, RONG, 39, '#e3f1e7'); y += 18; chu('Bill ước / ngày', LE + 4, y, 13, null, true); k.b.forEach(function (t, i) { chu(so(t) + (i === 2 && sao ? ' *' : ''), C[i], y, 13.5, null, true, 'right'); }); y += 14; chu('mức năm 2 shop mới, dự phóng dùng cột 500 m', LE + 4, y, 10.5, MO); y += 8;
  if (sao) { y += 14; chu('* 2 km: nóc nhà không còn liên quan tới bill shop mới, lấy trung vị ' + m.so_tre + ' shop.', LE, y, 10.5, MO); }
  // 7) shop lan can
  var E = [LE + 50, R - 144, R - 68, R - 4], lc = k.lc.slice(0, 6);
  if (lc.length || k.smGan.length) {
    muc('SHOP LÂN CẬN (số thật tháng ' + DL.thang + ')'); if (k.gan1) { y += 15; chu('BHX gần nhất cách ' + met(k.gan1.d) + '; trung vị shop mới của miền ' + met(m.tre.gan) + '.', LE, y, 10.5, MO); y += 2; } y += 16; chu('Cách', LE, y, 11.5, MO, true); chu('Siêu thị', E[0], y, 11.5, MO, true); ['DT tr / ngày', 'Bill / ngày', 'GTB nghìn'].forEach(function (t, i) { chu(t, E[i + 1], y, 11.5, MO, true, 'right'); }); y += 6; ke(y);
    lc.forEach(function (s) {
      var chia = s.truoc > 50 && s.mat / s.truoc >= 0.005 ? s.mat / s.truoc : 0, phu = s.ma + ' · khai trương ' + thangNam(s.kt) + (s.nd < 28 ? ' · mới bán ' + s.nd + ' ngày' : '');
      y += 18; chu(met(s.d), LE, y, 13); chu(cat(s.ten, E[1] - E[0] - 62, 13, true), E[0], y, 13, null, true); chu(so(s.dt, 1), E[1], y, 13.5, null, false, 'right'); chu(so(s.bill), E[2], y, 13.5, null, false, 'right'); chu(so(s.gtb, 1), E[3], y, 13.5, null, false, 'right');
      y += 14; chu(phu, E[0], y, 10.5, MO); if (chia) { var w0 = g.measureText(phu).width; chu(' · bị chia ' + pt(chia) + ' nóc riêng', E[0] + w0, y, 10.5, chia >= 0.2 ? '#c62828' : MO, chia >= 0.2); }
      y += 6; ke(y);
    });
    k.smGan.slice(0, 6).forEach(function (s) { y += 18; chu(met(s.d), LE, y, 13); chu(cat(s.ten, RONG - 60, 13, true), E[0], y, 13, '#d9680c', true); y += 14; chu('chuẩn bị mở' + (s.truoc > 50 ? ' · bị chia ' + pt(s.mat / s.truoc) + ' nóc riêng' : ''), E[0], y, 10.5, MO); y += 6; ke(y); });
    if (k.smGan.length > 6) { y += 18; chu('Còn ' + (k.smGan.length - 6) + ' điểm chuẩn bị mở khác trong 3 km, xem trong app.', E[0], y, 11.5, MO); y += 7; ke(y); }
    var du = lc.filter(function (s) { return s.nd >= 28; });
    if (du.length >= 2) { hop(LE, y + 1, RONG, 27, '#e3f1e7'); y += 19; chu('Mẫu số chung (trung vị ' + du.length + ' shop)', LE + 4, y, 13, null, true); chu(so(giua(du.map(function (s) { return s.dt; })), 1), E[1], y, 13.5, null, true, 'right'); chu(so(giua(du.map(function (s) { return s.bill; }))), E[2], y, 13.5, null, true, 'right'); chu(so(giua(du.map(function (s) { return s.gtb; })), 1), E[3], y, 13.5, null, true, 'right'); y += 9; }
  }
  y += 18;
  var kq = document.createElement('canvas'); kq.width = W * S; kq.height = Math.round(Math.min(CAO, y) * S); kq.getContext('2d').drawImage(c, 0, 0); c.width = c.height = 0; return kq;
}
async function xuatKetQua() {
  if (!KQ || !KQ.dg) return; if (!KQ.trongVung) { $('xuat_bao').textContent = 'Điểm ngoài vùng dữ liệu, chưa có gì để xuất.'; return; }
  if (CHO_THUE) { clearTimeout(CHO_THUE); CHO_THUE = null; await chay(); }   // vua go gia thue: do lai roi moi xuat
  if (!$('cho').hidden) { $('xuat_bao').textContent = 'Đang đo, chờ xong rồi bấm xuất.'; return; }
  var k = KQ, ghi = $('o_ghichu').value.trim(); $('xuat_bao').textContent = 'Đang tạo ảnh...'; $('b_xuat').disabled = true;
  try {
    var hc = null; try { hc = await hanhChinh(k.lat, k.lng); } catch (e) {}
    var c = await vePhieu(k, ghi, hc), b = await new Promise(function (ok) { c.toBlob(ok, 'image/png'); }); if (!b) throw new Error('máy không tạo được ảnh');
    var ten = 'mat-bang-' + ((ghi || (hc || '').split(',')[0] || 'diem').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40).toLowerCase() || 'diem') + '.png';
    if (ANH_XUAT) URL.revokeObjectURL(ANH_XUAT.url);
    var toa = k.lat.toFixed(6) + ',' + k.lng.toFixed(6);
    ANH_XUAT = { tep: new File([b], ten, { type: 'image/png' }), url: URL.createObjectURL(b), ten: ten,
      loi: (ghi ? ghi + '\n' : '') + (hc ? hc + '\n' : '') + banChep(k) + '\nGoogle Maps: https://www.google.com/maps/search/?api=1&query=' + toa + '\nMở lại trong app: ' + location.origin + location.pathname + '#' + toa + (k.thue > 0 ? ',t=' + k.thue : '') };
    $('xem_anh').src = ANH_XUAT.url; $('xem').hidden = false; try { if (!(history.state && history.state.xem)) history.pushState({ xem: 1 }, ''); } catch (x) {} $('xem_anh').parentNode.scrollTop = 0; $('xuat_bao').textContent = '';
    $('xem_bao').textContent = navigator.canShare && navigator.canShare({ files: [ANH_XUAT.tep] }) ? '' : 'Máy này không chia sẻ ảnh trực tiếp được: bấm Tải ảnh rồi gửi từ thư viện ảnh.';
  } catch (e) { $('xuat_bao').textContent = 'Chưa tạo được ảnh: ' + (e && e.message || e); }
  finally { $('b_xuat').disabled = false; }
}
function taiAnhVe() { if (!ANH_XUAT) return; if (navigator.standalone) { $('xem_bao').textContent = 'Nhấn giữ vào ảnh rồi chọn Lưu vào Ảnh.'; return; } var a = document.createElement('a'); a.href = ANH_XUAT.url; a.download = ANH_XUAT.ten; document.body.appendChild(a); a.click(); a.remove(); $('xem_bao').textContent = 'Đã tải ảnh về máy: ' + ANH_XUAT.ten; }
async function chiaSeAnh() {
  if (!ANH_XUAT) return;
  if (navigator.canShare && navigator.canShare({ files: [ANH_XUAT.tep] })) { try { await navigator.share({ files: [ANH_XUAT.tep], title: 'Đánh giá mặt bằng', text: ANH_XUAT.loi }); } catch (e) { if (e && e.name !== 'AbortError') $('xem_bao').textContent = 'Chưa chia sẻ được: bấm Tải ảnh rồi gửi từ thư viện ảnh.'; } }
  else taiAnhVe();
}

// LECH BAN: ngay sau khi len ban moi, may co the cam index.html cu + app.js moi (hoac nguoc lai) -> gan su kien vao nut khong ton tai -> truoc day dung mai o "Dang mo..." (03/12 16:11).
//  Gio: tai lai 3 file goc bo qua bo dem roi tu mo lai 1 lan; van loi thi hien nut Tai lai + ly do, khong de man hinh treo.
function nutTaiLai(chu, e) {
  var o = $('dang_mo'); if (!o) return; o.hidden = false;
  o.innerHTML = '<div class="hop"><div class="mo">' + chu + '</div><button class="nut" style="margin-top:10px" id="b_tailai">Tải lại</button>' + (e ? '<div class="loi">' + esc(String(e && e.message || e)) + '</div>' : '') + '</div>';
  $('b_tailai').onclick = function () { taiLaiSach(); };
}
function taiLaiSach() {   // lam moi 3 file goc (bo qua bo dem 10 phut), xoa ban app trong may (giu o noc nha), goi sw cap nhat; qua 5 giay thi cu mo lai
  var the = document.querySelector('script[src^="app.js"]'), ds = ['./', 'index.html', 'app.js', 'sw.js'], src = the && the.getAttribute('src'); if (src && ds.indexOf(src) < 0) ds.push(src);
  var viec = ds.map(function (f) { return fetch(f, { cache: 'reload' }).catch(function () {}); });
  try {
    // chi xoa ban app trong may khi mang THAT SU song: hoi HEAD (service worker chi xu ly GET nen HEAD di thang ra mang). 4G yeu / mat mang -> giu nguyen, khong de app mat luon ban dang co.
    if (window.caches) viec.push(fetch('index.html', { method: 'HEAD', cache: 'no-store' }).then(function (r) { if (!r || !r.ok) return; return caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== 'mb-noc-1'; }).map(function (k) { return caches.delete(k); })); }); }).catch(function () {}));
    if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) viec.push(navigator.serviceWorker.getRegistration().then(function (r) { return r && r.update(); }).catch(function () {}));
  } catch (x) {}
  return Promise.race([Promise.all(viec), new Promise(function (xong) { setTimeout(xong, 5000); })]).then(function () { location.reload(); });
}
function lechBan(e) {
  var da = '1'; try { da = sessionStorage.getItem('mb_tl'); sessionStorage.setItem('mb_tl', '1'); } catch (x) { da = '1'; }
  if (!da) { nutTaiLai('Đang cập nhật bản mới, app sẽ tự mở lại sau vài giây.'); taiLaiSach(); return; }
  nutTaiLai('App vừa cập nhật, máy còn giữ một phần bản cũ. Bấm Tải lại; nếu vẫn vậy, chờ vài phút rồi mở lại.', e);
}
(async function () {
  try { ganSuKien(); } catch (e) { lechBan(e); return; }
  if (location.protocol === 'https:' && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
  var cham = setTimeout(function () { if (!$('dang_mo').hidden) nutTaiLai('Mạng chậm, chưa tải xong dữ liệu. Chờ thêm hoặc bấm Tải lại.'); }, 12000);
  var d = await moBangKhoaLuu(); clearTimeout(cham); $('dang_mo').hidden = true;
  if (d && typeof d === 'object') await vao(d);
  else { $('khoa').hidden = false; $('loi_ma').textContent = d === 'doi' ? 'Mã truy cập đã đổi, nhập mã mới.' : d === 'mang' ? 'Chưa tải được dữ liệu. Kiểm tra mạng rồi nhập lại mã.' : ''; $('ma').focus(); }
  try { sessionStorage.removeItem('mb_tl'); } catch (x) {}
})().catch(function (e) { if (e && e.banDo) nutTaiLai(e.message); else lechBan(e); });
