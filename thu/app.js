// CONG CU DO LUONG MAT BANG - BHX (03/12/2026). Chay hoan toan tren may nguoi dung: noc nha doc tu o n/*.bin, so shop tu d.bin (da khoa).
'use strict';
var TD = null;   // THUC DIA (ban thu 07/12): so noc dem tay tai diem dang ghim {n:[500 m, 1 km, 2 km]}; doi diem ghim la bo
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
async function taiDbin() { var r = await fetch('../d.bin', { cache: 'no-cache' }); if (!r.ok) throw new Error('Không tải được dữ liệu siêu thị'); return new Uint8Array(await r.arrayBuffer()); }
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
  return (O[k] = fetch('../n/' + k + '.bin').then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (a) {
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
function tatCaBHX() {
  var a = DL.st.map(function (s) { return { ma: s[0], ten: s[1], lat: s[2], lng: s[3], kt: s[4], nd: s[5], bill: s[6], dt: s[7], gtb: s[8], loai: 'co' }; });
  (DL.sm || []).forEach(function (s) { a.push({ ma: s[0] || '', ten: s[1], lat: s[2], lng: s[3], kt: s[4] || '', loai: 'sm' }); });
  return a;
}

function nhanSm(s) { return s.kt && s.kt.length >= 10 ? 'khai trương ' + s.kt.slice(8, 10) + '/' + s.kt.slice(5, 7) + '/' + s.kt.slice(0, 4) : 'sắp mở'; }   // shop co vi tri nhung chua co so ban trong thang du lieu

// ---------- PHAN TICH 1 DIEM ----------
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
  var P = trongVung ? await nocQuanh(lat, lng, 3000) : { la: [], ln: [] }, N = P.la.length, n = [0, 0, 0], r = [0, 0, 0], n200 = 0, r200 = 0, rg = new Uint8Array(N), d0s = new Float32Array(N);
  for (var i = 0; i < N; i++) {
    var a = P.la[i], o = P.ln[i], d0 = kc(lat, lng, a, o), dm = Infinity, sm = null;
    for (var j = 0; j < gan.length; j++) { var d = kc(gan[j].lat, gan[j].lng, a, o); if (d < dm) { dm = d; sm = gan[j]; } }
    d0s[i] = d0; if (d0 < dm) rg[i] = 1;
    if (d0 <= 2000) { n[2]++; if (rg[i]) r[2]++; if (d0 <= 1000) { n[1]++; if (rg[i]) r[1]++; if (d0 <= 500) { n[0]++; if (rg[i]) r[0]++; if (d0 <= 200) { n200++; if (rg[i]) r200++; } } } }
    if (sm && dm <= 1000 && sm.d <= 2000) { sm.truoc++; if (d0 < dm) sm.mat++; }
  }
  // LUOT BILL DU KIEN (ban thu 06/12 toi): duong cong theo noc tong 500 m + cho trong 300 m (soiDon). Nhom shop moi cung hoan canh (nh) chi con dung cho phan Rui ro / Diem cong.
  var DSCHO = await taiCho(), cho1 = null; DSCHO.forEach(function (c) { var d = kc(lat, lng, c[0], c[1]); if (d <= 3000 && (!cho1 || d < cho1.d)) cho1 = { ten: c[2], lat: c[0], lng: c[1], d: d }; });
  var d1 = B.length ? B[0].d : Infinity, nh = nhomMoi(d1);
  var lcHien = B.filter(function (s) { return s.loai === 'co' && s.d <= 3000; }); if (lcHien.length < 3) lcHien = B.filter(function (s) { return s.loai === 'co'; }).slice(0, 3);
  lcHien = lcHien.slice(0, 8);
  var smGan = B.filter(function (s) { return s.loai === 'sm' && s.d <= 3000; });
  var ngung = dsNgung(); ngung.forEach(function (s) { s.d = kc(lat, lng, s.lat, s.lng); }); ngung = ngung.filter(function (s) { return s.d <= 3000; }).sort(function (a, b) { return a.d - b.d; });
  var kq = { lat: lat, lng: lng, thue: thue, trongVung: trongVung, ria: ria, chinh: chinh, n: n, r: r, n200: n200, r200: r200, nh: nh, d1: d1, lc: lcHien, smGan: smGan, ngung: ngung, gan1: B[0] || null, cho: cho1,
             P: P, rg: rg, hang: [hang(m.pb.n500, n[0]), hang(m.pb.n1000, n[1]), hang(m.pb.n2000, n[2])], h200: m.pb.n200 ? hang(m.pb.n200, n200) : null };
  kq.sn = soiDon(kq); return kq;
}
// shop co toa do, co ban trong nam nhung KHONG con doanh thu thang du lieu (da ngung ban)
function dsNgung() { return (DL.dn || []).map(function (s) { return { ma: s[0], ten: s[1], lat: s[2], lng: s[3], kt: s[4], ngung: s[5], dt: s[6], bill: s[7], tuoi: s[8] }; }); }
// nhom shop moi cung hoan canh. dt = [muc xau (1 / 10 shop duoi muc nay), muc thap (1 / 4), muc giua], tr / ngay. Du lieu cu chua co DL.moi: lay chung nhom shop mo duoi 24 thang.
function nhomMoi(d) {
  var m = DL.mh, mo = DL.moi;
  if (!mo) return { ma: 'cu', so: m.so_tre, ngung: null, dt: [m.tre.dt[0], m.tre.dt[0], m.tre.dt[1]], bill: [m.tre.bill[0], m.tre.bill[1]], gtb: m.tre.gtb };
  var g = null; (mo.nhom || []).forEach(function (x) { if (d >= x.tu && d < x.den) g = x; });
  return g && g.so >= 8 ? g : { ma: 'tat', so: mo.so, ngung: mo.ngung, dt: mo.dt, bill: mo.bill, gtb: mo.gtb };
}
function tenNhom(nh) { return nh.ma === 'gan' ? 'cách BHX khác dưới 2 km' : nh.ma === 'xa' ? 'ở nơi không có BHX nào trong 2 km' : 'trong 2 năm qua'; }

// ---------- LUOT BILL DU KIEN THEO VONG (ban 11, 04/12/2026) ----------
//  BAN THU 06/12 toi (anh Nam duyet): bo ty le theo vong 48/9/4/4 (doan tung shop lech 29%, thua lay bill giua 23%; cho thua doan thap, cho dong doan cao).
//  Duong cong do tren 78 shop moi 3 thang dau (bo tung shop ra doan lai): bill = 52,7 x (noc tong 500 m + 1)^0,189. Cho: chi bao gan cho, KHONG nhan he so (anh Nam 06/12 toi).
//  1/2 so shop that nam trong x0,79 - x1,26 so du kien; 8/10 shop trong x0,66 - x1,57. Cho: 253 cho tu Overture Maps (con thieu), chi de bao.
//  Doanh thu = luot bill x GTB (khoa cung 100 nghin) x 30 ngay. Luot bill phai co = tien thue / nguong / 30 / GTB.
//  Luot bill phai co duoc LAM TRON truoc khi so (toi thieu 1): nhan va cau chu "Du / Thieu / Vua du" luon khop nhau.
var GTB = 0.1;
// ---------- LAI LO DU KIEN (mau 12, 06/12/2026) ----------
//  Do tren 36 shop mo nam 2026 da chay tu thang thu 3 (P&L T7 - T10/2026, file Thong ke BHX RSM anh Hoang):
//  lai gop 19% DT (gia quyen 36 shop: 19,2%); chi phi ngoai tien thue = 46,8 tr + 6,5% DT (luong 21,5 tr + 4,5% [hoi quy 132 thang-shop], dien 18 tr [size 1,2-2 ty], vat dung - khau hao - khac 7,3 tr + 2%). Anh Nam duyet 06/12 toi.
//  9 thang-shop lo deu co lai gop duoi 18% -> dong thu "lai gop 17%".   Nhan theo lai truoc thue %: tu 5% DAT, tu 2% CAN NHAC, tu 0 RUI RO, lo KHONG DAT.
var TT_FRESH = 0.26, LG_FRESH = 0.075, LG_FMCG = 0.23;   // FMCG 74% DT lai 23%, Fresh 26% DT lai 7,5% -> lai gop 19% (do: 23,3% / 7,5% / fresh 25,9% DT)
var LG_TB = (1 - TT_FRESH) * LG_FMCG + TT_FRESH * LG_FRESH, LG_THAP = 0.17, CP_CD = 46.8, CP_BD = 0.065, LN_DAT = 0.05;
var BILL_A = 83.7, BILL_B = 0.138, W_NGOAI = 0.197, TUOI_B = 0.301, CHO_GAN = 300, KH_BILL = [0.82, 1.29], CUA_BILL = 170, THUE_CAO = 25, HV_DAT = 1.3, CHO_DS = null;   // 07/12 toi (anh Nam: vat kho data): GOP 220 shop 2019 - 2026 (1.890 shop-thang T1 - T11/2026, tu thang thu 2), bill thang 6 = 83,7 x (nha quy doi + 1)^0,138, nha quy doi = noc 500 m + 0,197 x noc vanh 500 m - 2 km (trong so tung vanh do tu data: 200 m va 200 - 500 m bang nhau 1; 500 m - 1 km va 1 - 2 km bang nhau 0,197); tuoi x^0,301. Nhan theo hoa von.
function taiCho() { if (!CHO_DS) CHO_DS = fetch('cho.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).catch(function () { CHO_DS = null; return []; }); return CHO_DS; }
function tlVong() { var v = DL.vong; return v && v.tl && v.tl.length === 4 ? v.tl : [48, 9, 4, 4]; }
// 07/12 toi (anh Nam): nhap 1 trong 4 vong cung tinh. Vong nao co so thuc dia thi dung; vong trong thi lay so ban do x ty le thuc dia / ban do cua vong co nhap GAN NHAT
//  (chi co 200 m thi chan ty le 0,5 - 2: vong 200 m it nha, dem lech vai chuc nha la ty le nhay manh). Luon giu so GOP tu tam ra (vong ngoai >= vong trong).
function vongTd(k) {
  var bd = [k.n200 || 0, k.n[0], k.n[1], k.n[2]], R = bd.slice(), ng = ['bd', 'bd', 'bd', 'bd'], co = [], tin = true;
  if (!TD) return { R: R, ng: ng, td: false, tin: true };
  TD.n.forEach(function (x, i) { if (x > 0) co.push(i); });
  if (!co.length) return { R: R, ng: ng, td: false, tin: true };
  for (var i = 0; i < 4; i++) {
    if (TD.n[i] > 0) { R[i] = TD.n[i]; ng[i] = 'td'; continue; }
    var j = co.slice().sort(function (a, b) { return Math.abs(a - i) - Math.abs(b - i) || a - b; })[0], tl = bd[j] > 0 ? TD.n[j] / bd[j] : 1;
    if (j === 0) tl = Math.min(2, Math.max(0.5, tl));
    R[i] = Math.round(bd[i] * tl); ng[i] = 'suy';
  }
  for (i = 1; i < 4; i++) if (R[i] < R[i - 1] && ng[i] === 'suy') R[i] = R[i - 1];   // DE_32: giu so gop - vong suy ra phia ngoai khong nho hon vong trong
  for (i = 3; i > 0; i--) if (R[i - 1] > R[i] && ng[i - 1] === 'suy') R[i - 1] = R[i];   // vong suy ra phia trong khong lon hon vong ngoai da nhap
  tin = !(co.length === 1 && co[0] === 0);   // chi co so 200 m moi bao do tin thap
  return { R: R, ng: ng, td: true, tin: tin, co: co };
}
function soiDon(k) {
  if (!k.trongVung) return null;
  var ng = DL.nguong, V = vongTd(k), n5 = V.R[1], n1 = Math.max(n5, V.R[2]), n2 = Math.max(n1, V.R[3]);
  var o = { noc5: n5, noc1k: n1, noc2k: n2, nqd: n5 + W_NGOAI * (n2 - n5), nocBd: k.n[0], td: V.td, vong: V, cho: k.cho };   // 07/12: nha quy doi = 500 m tinh du + vanh 500 m - 2 km tinh 0,197
  o.choGan = !!(k.cho && k.cho.d <= CHO_GAN);
  o.billNoc = BILL_A * Math.pow(o.nqd + 1, BILL_B); o.bill = Math.round(o.billNoc);
  o.bill500 = Math.round(BILL_A * Math.pow(n5 + 1, BILL_B));   // 07/12: neu chi tinh nha trong 500 m
  o.kt = [['Trong 500 m', n5, 1], ['Vành 500 m - 1 km', n1 - n5, W_NGOAI], ['Vành 1 - 2 km', n2 - n1, W_NGOAI]].map(function (v) { v[1] = Math.max(0, v[1]); var b = o.nqd > 0 ? o.billNoc * v[1] * v[2] / o.nqd : 0; return { ten: v[0], nha: v[1], bill: b, tl: v[1] > 0 ? b / v[1] * 100 : null }; });   // khai thac theo vong: chia luot bill theo phan nha quy doi
  o.billBd = Math.round(BILL_A * Math.pow(k.n[0] + W_NGOAI * Math.max(0, k.n[2] - k.n[0]) + 1, BILL_B));
  o.billLo = Math.round(o.bill * KH_BILL[0]); o.billHi = Math.round(o.bill * KH_BILL[1]); o.dt = o.bill * GTB * 30;
  o.lgM = o.dt * (1 - TT_FRESH) * LG_FMCG; o.lgF = o.dt * TT_FRESH * LG_FRESH; o.lg = o.lgM + o.lgF; o.luong = 21.5 + 0.045 * o.dt; o.dien = 18; o.khac = 7.3 + 0.02 * o.dt; o.cp = CP_CD + CP_BD * o.dt;
  o.nen = Math.max(0, o.dt * (LG_TB - CP_BD - LN_DAT) - CP_CD);   // thue toi da de con loi 5% doanh thu
  o.de = o.dt * 0.03;   // GIA THUE DE NGHI = 3% doanh thu du kien (anh Nam chot 06/12: bo dieu kien loi 5% vi ep gia vo ly, vd 7 tr)
  o.lnDe = o.lg - o.cp - o.de;   // loi neu thue dung gia de nghi
  if (k.thue > 0) { o.hv = Math.ceil((CP_CD + k.thue) / (LG_TB - CP_BD) / (GTB * 30)); o.l5 = Math.ceil((CP_CD + k.thue) / (LG_TB - CP_BD - LN_DAT) / (GTB * 30)); }   // 07/12: bill / ngay de hoa von va de loi 5%
  if (k.thue > 0) { o.dtCan = k.thue / ng; o.billCan = Math.max(1, Math.round(o.dtCan / 30 / GTB)); o.ts = o.bill / o.billCan; o.tlThue = o.dt > 0 ? k.thue / o.dt : null;
    o.ln = o.lg - o.cp - k.thue; o.lnPt = o.dt > 0 ? o.ln / o.dt : -1; o.lnThap = o.dt * LG_THAP - o.cp - k.thue; }
  return o;
}
// 15/12 (anh Nam "trinh anh xem"): LNTT that cua shop moi 2026 theo khoang cach toi BHX gan nhat (DL.lo, nam trong d.bin da khoa).
function kmChu(m) { return m >= 1000 ? so(m / 1000, m % 1000 ? 1 : 0) + ' km' : so(m) + ' m'; }
function tenKc(x) { return x.tu === 0 ? 'dưới ' + kmChu(x.den) : x.den >= 1e8 ? 'trên ' + kmChu(x.tu) : (x.tu >= 1000 ? so(x.tu / 1000) + ' - ' + kmChu(x.den) : kmChu(x.tu) + ' - ' + kmChu(x.den)); }   // nhan sinh tu moc trong d.bin (DE_102 c)
function trTien(v) { var a = Math.abs(v); return (v < 0 ? '-' : '') + so(a, a < 10 && a % 1 ? 1 : 0) + ' tr'; }
function loVitri(d) { var L = DL.lo; if (!L || !L.nhom) return -1; for (var i = 0; i < L.nhom.length; i++) if (d >= L.nhom[i].tu && (d < L.nhom[i].den || i === L.nhom.length - 1)) return i; return -1; }   // khong co BHX nao (Infinity) -> nhom xa nhat
function ptTron(x) { return so(Math.round(x * 100)) + '%'; }
function lnChu(v) { return v < 0 ? 'lỗ ' + trTien(-v) : 'lời ' + trTien(v); }
function cauLo(i) { var x = DL.lo.nhom[i]; return 'Shop mới mở 2026 cách BHX khác ' + tenKc(x) + ': ' + ptTron(x.lo) + ' số tháng bị lỗ (' + DL.lo.ky + ')' + (x.ln != null ? ', ' + lnChu(x.ln) + ' / tháng ở mức giữa (' + (DL.lo.ky_ln || DL.lo.ky) + ')' : '') + '. ' + x.shop + ' shop' + (x.shop < 10 ? ', mẫu nhỏ' : '') + '.'; }
function cauLech(sn) { var l = sn.bill - sn.billCan; return l > 0 ? 'Dư ' + so(l) + ' lượt bill.' : l < 0 ? 'Thiếu ' + so(-l) + ' lượt bill.' : 'Vừa đủ.'; }
function mauTs(ts) { return ts == null ? '' : ts >= 1.3 ? 'c-xanh' : ts >= 1 ? 'c-vang' : ts >= 0.7 ? 'c-cam' : 'c-do'; }   // mau % thue / doanh thu di theo nhan

// ---------- DANH GIA ----------
//  07/12 toi (ban thu v3): nhan theo HOA VON. KHONG DAT: muc cao (x1,29) van duoi hoa von. RUI RO: BHX khac < 500 m, thue >= 25 tr, hoac bill < hoa von.
//  DAT: bill >= 1,3 lan hoa von va thue <= 3% DT. Con lai CAN NHAC. Muc Rui ro / Diem cong ben duoi de doc them.
function danhGia(k) {
  var m = DL.mh, mo = DL.moi || {}, ng = DL.nguong, sn = k.sn, nh = k.nh, rr = [], cong = [], ly = [], muc, cau;
  var g = k.gan1, tenG = g ? 'BHX ' + g.ten + (g.loai === 'sm' ? ' (' + nhanSm(g) + ')' : '') : '';
  if (g && g.d < 500) rr.push('Quá sát ' + tenG + ': chỉ cách ' + met(g.d) + '.');
  else if (g && g.d < 1000) rr.push('Gần ' + tenG + ': cách ' + met(g.d) + '.');
  var iLo = loVitri(g ? g.d : Infinity); if (iLo >= 0) (DL.lo.nhom[iLo].lo >= 0.2 ? rr : cong).push(cauLo(iLo));   // 15/12: ty le thang lo LNTT theo khoang cach
  if (nh.ngung > 0) { rr.push('Trong ' + nh.so + ' shop mới mở ' + tenNhom(nh) + ', có ' + nh.ngung + ' shop đã ngưng bán.'); }
  else if (nh.ngung === 0 && nh.ma !== 'tat') cong.push('Trong ' + nh.so + ' shop mới mở ' + tenNhom(nh) + ', chưa shop nào ngưng bán.');
  var ngGan = k.ngung.filter(function (s) { return s.d <= 2000 && s.tuoi >= 0 && s.tuoi <= 24; });
  ngGan.forEach(function (s) { rr.push('Cách ' + met(s.d) + ' có shop ' + s.ten + ' mở ' + thangNam(s.kt) + ', ngưng bán tháng ' + thangNam(s.ngung) + ' (3 tháng cuối bán ' + so(s.dt, 1) + ' tr / ngày).'); });
  if (mo.day && k.n[2] >= mo.day.nguong && mo.day.ngung > 0) { rr.push('Khu nhà rất dày (' + so(k.n[2]) + ' nóc trong 2 km): trong ' + mo.day.so + ' shop mới mở ở khu như vậy, có ' + mo.day.ngung + ' shop đã ngưng bán.'); }
  k.lc.concat(k.smGan).forEach(function (s) {
    if ((!k.chinh || k.chinh.loai === 'sm') && s.truoc > 50 && s.mat / s.truoc >= 0.2) { rr.push('Lấy ' + pt(s.mat / s.truoc) + ' số nhà ở gần của ' + s.ten + (s.dt ? ' (đang bán ' + so(s.dt, 1) + ' tr / ngày)' : '') + '.'); }
  });
  var n5 = sn && sn.td ? sn.noc5 : k.n[0], n2 = sn && sn.td ? sn.noc2k : k.n[2];   // 07/12: co so dem thuc dia thi xet nha thua theo so do
  var thua5 = mo.noc500_min > 0 && n5 < mo.noc500_min, thua2 = mo.noc2k_min > 0 && n2 < mo.noc2k_min, thua = k.trongVung && (thua5 || thua2);
  var cauThua = thua5 ? so(n5) + ' nóc trong 500 m (shop mới thưa nhất đang có: ' + so(mo.noc500_min) + ')' : so(n2) + ' nóc trong 2 km (shop mới thưa nhất đang có: ' + so(mo.noc2k_min) + ')';
  if (thua) rr.push('Nhà quá thưa: ' + cauThua + '. Chưa có shop mới nào mở ở nơi thưa như vậy để so.');
  else if (k.trongVung && ((mo.noc500_p10 > 0 && n5 < mo.noc500_p10) || (mo.noc2k_p10 > 0 && n2 < mo.noc2k_p10))) { rr.push('Nhà thưa: ' + so(n5) + ' nóc trong 500 m, ' + so(n2) + ' nóc trong 2 km. Cứ 10 shop mới thì 9 shop mở ở nơi đông nhà hơn.'); }
  var cauThieu = DL.thieu_toa_do > 0 ? 'Còn ' + DL.thieu_toa_do + ' shop mới' + (DL.thieu_tu ? ' (mở từ ' + thangNam(DL.thieu_tu) + ')' : '') + ' chưa có vị trí trên bản đồ: chưa chắc quanh đây không có BHX.' : '';
  if (cauThieu && nh.ma !== 'gan') rr.push(cauThieu);
  if (!sn) { muc = ['xam', 'NGOÀI VÙNG DỮ LIỆU']; cau = 'Điểm ghim nằm ngoài vùng app có dữ liệu nóc nhà.'; }
  else if (!(k.thue > 0)) { muc = ['xam', 'CHƯA NHẬP GIÁ THUÊ']; cau = 'Doanh thu dự kiến ' + tien(sn.dt) + ' / tháng. Giá thuê đề nghị: dưới ' + tien(sn.de) + '.'; }
  else {
    // 07/12 toi: nhan theo HOA VON + dieu kien that. Cham thu 73 shop co P&L (43 mo 2026 + 30 mo 2025), bill du kien bo tung shop ra doan lai: DAT 30 (14 tot, 11 yeu, 5 lo) · CAN NHAC 18 (13 / 4 / 1) · RUI RO 25 (4 / 14 / 7).
    var gd = g ? g.d : Infinity;
    muc = sn.billHi < sn.hv ? ['do', 'KHÔNG ĐẠT'] : (gd < 500 || k.thue >= THUE_CAO || sn.bill < sn.hv) ? ['cam', 'RỦI RO'] : (sn.bill >= HV_DAT * sn.hv && sn.tlThue <= 0.03) ? ['xanh', 'ĐẠT'] : ['vang', 'CÂN NHẮC'];
    cau = 'Dự kiến ' + so(sn.bill) + ' bill / ngày; hòa vốn cần ' + so(sn.hv) + ', lời 5% cần ' + so(sn.l5) + '. Giá thuê đề nghị: dưới ' + tien(sn.de) + '.';
    if (sn.ln >= 0 && sn.lnThap < 0) rr.unshift('Nếu lãi gộp chỉ 17% (như các shop mới đang lỗ) thì lỗ ' + tien(-sn.lnThap) + ' / tháng.');
  }
  // DIEU KIEN CAN (duong cong moi): 200 bill THAT luc on dinh ~ 174 bill 3 thang dau (x1,15) -> nguong 170. 43 shop 2026 co noc nha: bill du kien tu 170 va BHX gan nhat tu 500 m: 22 shop (13 tot, 8 yeu, 1 lo); con lai 21 shop (13 tot, 4 yeu, 4 lo). 8 shop lo 2026 deu co bill THAT duoi 200.
  if (sn && sn.lnDe < 0) rr.unshift('Thuê đúng giá đề nghị ' + tien(sn.de) + ' vẫn lỗ ' + tien(-sn.lnDe) + ' / tháng: doanh thu dự kiến quá thấp so với chi phí.');
  var cua = [];
  if (sn) {   // 07/12 toi: 4 dieu kien, khop voi nhan o tren
    cua.push({ ten: 'Lượt bill dự kiến đủ hòa vốn', gt: k.thue > 0 ? so(sn.bill) + ' / cần ' + so(sn.hv) : 'chưa nhập giá thuê', ok: k.thue > 0 ? sn.bill >= sn.hv : null, chua: 'bill dự kiến ' + so(sn.bill) + ' dưới hòa vốn ' + so(sn.hv) });
    cua.push({ ten: 'BHX gần nhất cách từ 500 m', gt: g ? met(g.d) : 'không có trong 3 km', ok: !g || g.d >= 500, chua: g ? 'cách ' + tenG + ' chỉ ' + met(g.d) : '' });
    cua.push({ ten: 'Thuê dưới ' + THUE_CAO + ' tr', gt: k.thue > 0 ? tien(k.thue) : 'chưa nhập giá thuê', ok: k.thue > 0 ? k.thue < THUE_CAO : null, chua: 'thuê ' + tien(k.thue) + ' (từ ' + THUE_CAO + ' tr là cao)' });
    cua.push({ ten: 'Thuê không quá 3% doanh thu', gt: k.thue > 0 ? pt(sn.tlThue) + ' · đề nghị ' + tien(sn.de) : 'chưa nhập giá thuê', ok: k.thue > 0 ? sn.tlThue <= 0.03 : null, chua: 'thuê bằng ' + pt(sn.tlThue) + ' doanh thu (trên 3%)' });
    var truot = cua.filter(function (c) { return c.ok === false; });
    if (truot.length && k.thue > 0 && muc[0] !== 'xanh') cau += ' Chưa đạt: ' + truot.map(function (c) { return c.chua; }).join('; ') + '.';
  }
  if (thua && muc[0] !== 'do') { muc = ['cam', 'NHÀ QUÁ THƯA']; cau = 'Chỉ ' + cauThua + '. App chưa có shop nào để so: số bên dưới chỉ để tham khảo.'; }   // ngoai kinh nghiem: khong ket luan theo tien thue
  if (k.cho && k.cho.d <= CHO_GAN) cong.push('Gần ' + k.cho.ten + ': cách ' + met(k.cho.d) + '.');
  if (g && g.d >= 2000) cong.push('Chưa thấy BHX nào trong 2 km: gần nhất là ' + tenG + ', cách ' + met(g.d) + '.');
  ly.push('Lượt bill dự kiến là mức tháng thứ 6 sau khai trương (tháng 3 khoảng × 0,81; tháng 12 khoảng × 1,23).');
  ly.push('Nhãn: KHÔNG ĐẠT khi cả mức cao của khoảng thường gặp vẫn dưới hòa vốn; RỦI RO khi BHX khác dưới 500 m, thuê từ ' + THUE_CAO + ' tr hoặc dưới hòa vốn; ĐẠT khi lượt bill dự kiến từ ' + so(HV_DAT, 1) + ' lần hòa vốn và thuê không quá 3% doanh thu. Chấm thử 73 shop có P&L (43 mở 2026, 30 mở 2025): ĐẠT 30 shop (14 lời tốt, 11 lời mỏng, 5 lỗ), CÂN NHẮC 18 (13 / 4 / 1), RỦI RO 25 (4 / 14 / 7).');
  ly.push('Chi phí lấy từ 36 shop mở năm 2026 đã chạy từ tháng thứ 3 (P&L T7 - T10/2026): ngoài tiền thuê là 46,8 tr + 6,5% doanh thu mỗi tháng. Lãi gộp 19% = FMCG 74% doanh thu × lãi 23% + Fresh 26% doanh thu × lãi 7,5%.');
  if (k.chinh && k.chinh.loai === 'co' && k.chinh.dt > 0) {   // ghim trung shop DANG BAN: noi so that cua chinh shop do, khong phan nhu diem moi
    var tc = k.thue > 0 ? k.thue / (k.chinh.dt * 30) : null; muc = [tc == null ? 'xam' : tc <= ng ? 'xanh' : 'do', 'SHOP ĐANG BÁN'];
    cau = k.chinh.ten + ': tháng ' + DL.thang + ' bán ' + so(k.chinh.dt, 1) + ' tr / ngày' + (tc == null ? '.' : ', tiền thuê ' + so(k.thue, k.thue % 1 ? 1 : 0) + ' tr bằng ' + pt(tc) + ' doanh thu.') + ' Số bên dưới là số dự kiến tính theo nóc nhà, để so.';
  }
  if (!k.trongVung) { muc = ['xam', 'NGOÀI VÙNG DỮ LIỆU']; cau = 'Điểm ghim nằm ngoài vùng app có dữ liệu nóc nhà.'; }
  else if (k.n[2] < 300) ly.push('Rất ít nhà trong 2 km (' + so(k.n[2]) + ' nóc): xem lại vị trí ghim hoặc bật Vệ tinh để kiểm.');
  if (k.ria) ly.push('Điểm ghim nằm sát mép vùng dữ liệu: một phần vòng 3 km chưa có số nóc nhà.');
  if (cauThieu && nh.ma === 'gan') ly.push(cauThieu);
  if (DL.lo) ly.push('Tỷ lệ tháng lỗ theo khoảng cách: ' + DL.lo.tong_shop + ' shop mở năm 2026, ' + DL.lo.tong_thang + ' tháng có đủ 20 ngày bán (' + DL.lo.ky + '). Lỗ = lợi nhuận trước thuế âm trong file Thống kê BHX hằng tháng. Khoảng cách tính tới BHX đang bán gần nhất trong tháng đó; ở điểm ghim, app tính cả BHX sắp mở. Lời giữa lấy ' + (DL.lo.ky_ln || DL.lo.ky) + ' (tháng 11 thiếu chi tiết shop lãi). Số đi kèm nhau, chưa chắc là nguyên nhân: shop gần BHX khác còn có lãi gộp thấp hơn (giữa 13 - 20% so với 20% ở nhóm xa).');
  ly.push('Số shop đã ngưng là số ít nhất: kho chỉ có số từ 01/2026, shop ngưng trước đó chưa được đếm.');
  ly.push('App không biết chợ, đối thủ, mặt tiền, chỗ đậu xe. Phải đi xem thực tế trước khi chốt.');
  return { muc: muc, cau: cau, rr: rr, cong: cong, ly: ly, cua: cua };
}

// ---------- HIEN KET QUA ----------
function bangLo(k) {   // 15/12: bang LNTT that shop moi theo khoang cach, to dong cua diem dang ghim
  if (!DL.lo || !DL.lo.nhom) return '';
  var i0 = loVitri(k.gan1 ? k.gan1.d : Infinity);
  return '<div class="lo-kc"><div class="cua-t">Shop mới cùng khoảng cách tới BHX gần nhất</div><div class="cuon"><table class="snb"><thead><tr><th>BHX gần nhất</th><th style="text-align:right">Shop</th><th style="text-align:right">Tháng lỗ</th><th style="text-align:right">Lời giữa / tháng</th></tr></thead><tbody>'
    + DL.lo.nhom.map(function (x, i) { return '<tr' + (i === i0 ? ' class="dam lo-nay"' : '') + '><td>' + tenKc(x) + (i === i0 ? ' <small>điểm này</small>' : '') + '</td><td style="text-align:right">' + x.shop + '</td><td style="text-align:right" class="' + (x.lo >= 0.2 ? 'c-do' : 'c-xanh') + '">' + ptTron(x.lo) + '</td><td style="text-align:right" class="' + (x.ln < 0 ? 'c-do' : '') + '">' + (x.ln == null ? '-' : trTien(x.ln)) + '</td></tr>'; }).join('')
    + '</tbody></table></div><div class="mo" style="margin-top:4px">Lợi nhuận trước thuế thật của ' + DL.lo.tong_shop + ' shop mở 2026 (có shop đổi nhóm giữa các tháng). Tháng lỗ: ' + DL.lo.ky + '. Lời giữa (' + (DL.lo.ky_ln || DL.lo.ky) + '): một nửa số tháng lời hơn, một nửa lời kém hơn.' + (k.gan1 ? ' Điểm này cách ' + esc(k.gan1.ten) + ' ' + met(k.gan1.d) + '.' : '') + '</div></div>';
}
function ghiChuVong() { return 'Mức tháng thứ 6, đo trên 220 shop đang bán (mở 2019 - 2026), mỗi shop được bỏ ra để đoán lại. Shop mới: cứ 2 shop thì 1 shop bán thật nằm trong khoảng thường gặp; 8 / 10 shop nằm trong × 0,78 đến × 1,6.'; }
function tenCho(sn) { return sn.cho ? esc(sn.cho.ten) + ', cách ' + met(sn.cho.d) : 'không có trong 3 km (theo dữ liệu)'; }
function chonTab(t) {
  ['kl', 'data', 'lc'].forEach(function (x) { $('t_' + x).hidden = x !== t; });
  [].forEach.call($('tab').children, function (b) { b.className = b.getAttribute('data-t') === t ? 'chon' : ''; });
}
function dauThue() { var o = $('o_thue'); if (o && o.parentNode) o.parentNode.classList.toggle('thieu', !String(o.value).trim()); }   // chua nhap gia thue: vien cam cho de thay
function hien(k) {
  var m = DL.mh, dg = danhGia(k), sn = k.sn, ng = DL.nguong; k.dg = dg; dauThue();
  if ($('cham')) $('cham').className = dg.muc[0];
  if ($('thue_tl')) {   // ngay o gia thue: thue bang bao nhieu % doanh thu (duoi 3% la tot) + gia de nghi
    var tl = $('thue_tl');
    if (!sn) { tl.hidden = true; } else {
      tl.hidden = false;
      tl.innerHTML = (sn.tlThue != null ? 'Thuê bằng <b class="' + (sn.tlThue < 0.03 ? 'c-xanh' : 'c-do') + '">' + pt(sn.tlThue) + '</b> doanh thu dự kiến <span class="mo">(dưới 3% là tốt)</span> · ' : '')
        + 'Giá thuê đề nghị: <b>dưới ' + tien(sn.de) + '</b> <span class="mo">(3% doanh thu)</span>';
    }
  } if ($('xuat_khung')) $('xuat_khung').hidden = !k.trongVung;
  // nhan danh gia + 3 so chinh (nam trong the KET LUAN)
  $('tom').innerHTML = '<div class="huy ' + dg.muc[0] + '">' + dg.muc[1] + '<small>' + dg.cau + '</small></div>'
    + (sn ? '<div class="o3"><div><b>' + tien(sn.dt) + '</b><span>Doanh thu dự kiến<br>mỗi tháng</span></div>'
      + '<div><b class="' + (sn.ln == null ? '' : sn.ln >= 0 ? 'c-xanh' : 'c-do') + '">' + (sn.ln == null ? '-' : (sn.ln < 0 ? '-' : '') + tien(Math.abs(sn.ln))) + '</b><span>Lời dự kiến<br>' + (sn.ln == null ? 'chưa nhập giá thuê' : pt(sn.lnPt) + ' doanh thu') + '</span></div>'
      + '<div><b>' + tien(sn.de) + '</b><span>Giá thuê đề nghị<br>3% doanh thu</span></div></div>'
      + '<div class="sn">' + so(sn.bill) + ' lượt bill / ngày × GTB 100K × 30 ngày' + (sn.hv ? '<small>Hòa vốn cần <b>' + so(sn.hv) + '</b> bill / ngày · lời 5% cần <b>' + so(sn.l5) + '</b></small>' : '') + (sn.td ? '<small class="c-xanh"><b>Theo số đếm thực địa</b> (nhà quy đổi ' + so(Math.round(sn.nqd)) + '; theo bản đồ ' + so(sn.billBd) + ' bill)</small>' : '') + '</div>'
      + (dg.cua && dg.cua.length ? '<div class="cua"><div class="cua-t">Điều kiện cần</div>' + dg.cua.map(function (c) { return '<div class="cua-d ' + (c.ok === true ? 'qua' : c.ok === false ? 'truot' : 'cho') + '"><i>' + (c.ok === true ? '✓' : c.ok === false ? '✗' : '?') + '</i><span>' + c.ten + '</span><b>' + c.gt + '</b></div>'; }).join('') + '</div>' : '')
      + bangLo(k)
      : '');
  // KET LUAN
  var c = '';
  if (sn) {
    var dong = function (ten, v, cls) { return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td style="white-space:normal">' + ten + '</td><td style="text-align:right">' + (v < 0 ? '-' : '') + tien(Math.abs(v)) + '</td></tr>'; };
    c += '<h3>Lời lỗ dự kiến mỗi tháng</h3><div class="cuon"><table class="snb"><tbody>'
      + dong('Doanh thu', sn.dt, 'dam') + dong('Lãi gộp (19%)', sn.lg) + dong('<span class="mo">&nbsp;&nbsp;FMCG: 74% doanh thu × lãi 23%</span>', sn.lgM) + dong('<span class="mo">&nbsp;&nbsp;Fresh: 26% doanh thu × lãi 7,5%</span>', sn.lgF)
      + dong('Lương (21,5 tr + 4,5% doanh thu)', -sn.luong) + dong('Điện (18 tr)', -sn.dien) + dong('Vật dụng, khấu hao, khác (7,3 tr + 2% doanh thu)', -sn.khac)
      + (k.thue > 0 ? dong('Tiền thuê', -k.thue) + dong('Lời', sn.ln, 'dam') + dong('Nếu lãi gộp chỉ 17%', sn.lnThap) : '<tr><td>Tiền thuê</td><td>chưa nhập</td></tr>')
      + '</tbody></table></div><div class="mo" style="margin-top:4px">Chi phí trung bình của 36 shop mở năm 2026, T7 - T10/2026.</div>';
    c += '<h3>Khai thác theo vòng' + (sn.td ? ' <span class="c-xanh" style="font-size:12px">(có số thực địa)</span>' : '') + '</h3><div class="cuon"><table class="snb"><thead><tr><th>Vòng</th><th style="text-align:right">Nhà</th><th style="text-align:right">Bill / ngày</th><th style="text-align:right">Bill / 100 nhà</th></tr></thead><tbody>'
      + sn.kt.map(function (v) { return '<tr><td>' + v.ten + '</td><td style="text-align:right">' + so(v.nha) + '</td><td style="text-align:right">' + so(Math.round(v.bill)) + '</td><td style="text-align:right">' + (v.tl == null ? '-' : so(v.tl, 1)) + '</td></tr>'; }).join('')
      + '<tr class="dam"><td>Tổng</td><td style="text-align:right">' + so(sn.noc2k) + '</td><td style="text-align:right">' + so(sn.bill) + '</td><td></td></tr></tbody></table></div>'
      + '<div class="mo" style="margin-top:4px">Nếu chỉ tính nhà trong 500 m: ' + so(sn.bill500) + ' bill; thêm vành 500 m - 2 km: + ' + so(sn.bill - sn.bill500) + ' (khách xa phần lớn đã có chỗ mua gần hơn). Bill / 100 nhà là lượt mua mỗi ngày, chưa phải số hộ khách.</div>';
    c += '<h3>Lượt bill dự kiến</h3><div class="cuon"><table class="snb"><tbody>'
      + '<tr><td style="white-space:normal">Chợ gần nhất</td><td style="text-align:right;white-space:normal">' + tenCho(sn) + '</td></tr>'
      + '<tr class="dam"><td>Lượt bill dự kiến</td><td style="text-align:right">' + so(sn.bill) + ' / ngày</td></tr>'
      + '<tr><td style="white-space:normal">Khoảng thường gặp</td><td style="text-align:right">' + so(sn.billLo) + ' - ' + so(sn.billHi) + ' / ngày</td></tr>'
      + '<tr><td style="white-space:normal">Tháng 3 / tháng 12<small>shop mới tăng dần theo tuổi</small></td><td style="text-align:right">' + so(Math.round(sn.bill * Math.pow(0.5, TUOI_B))) + ' / ' + so(Math.round(sn.bill * Math.pow(2, TUOI_B))) + '</td></tr>'
      + (sn.hv ? '<tr><td style="white-space:normal">Hòa vốn cần<small>thuê ' + tien(k.thue) + ', GTB 100K</small></td><td style="text-align:right">' + so(sn.hv) + ' / ngày</td></tr><tr><td style="white-space:normal">Lời 5% cần</td><td style="text-align:right">' + so(sn.l5) + ' / ngày</td></tr>' : '')
      + '</tbody></table></div>'
      + '<div class="mo" style="margin-top:4px">' + ghiChuVong() + '</div>';
  }
  function ds(ten, a) { return a.length ? '<h3>' + ten + '</h3><ul>' + a.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : ''; }
  c += ds('Rủi ro', dg.rr) + ds('Điểm cộng', dg.cong);
  if (sn) c += '<h3>Nếu mở: theo dõi 90 ngày đầu</h3><div class="cuon"><table class="snb td2"><tbody>'
    + '<tr><td>Lượt bill / ngày</td><td>tháng 1 từ 170, tháng 3 từ 200</td></tr>'
    + '<tr><td>Lãi gộp</td><td>từ 19%; dưới 17% là báo động</td></tr>'
    + '<tr><td>Lãi gộp fresh</td><td>phải dương</td></tr>'
    + '<tr><td>Giảm giá fresh</td><td>dưới 30% số lượng nhập</td></tr>'
    + '<tr><td>GTB</td><td>trên 150K mà lãi gộp thấp: đang bán sỉ</td></tr>'
    + '</tbody></table></div><div class="mo" style="margin-top:4px">Mốc lấy từ 47 shop mở 2026: 12 shop lãi gộp dưới 17% thì 8 shop lỗ; 28 shop từ 19% không shop nào lỗ.</div>';
  c += '<details><summary>Lưu ý (' + dg.ly.length + ')</summary><ul>' + dg.ly.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></details>';
  $('kl').innerHTML = c;
  // DATA
  var h = '<div class="cuon"><table><thead><tr><th>DATA</th><th>200 m</th><th>500 m</th><th>1 km</th><th>2 km</th></tr></thead><tbody>';
  var n4 = [k.n200].concat(k.n), r4 = [k.r200].concat(k.r), h4 = [k.h200].concat(k.hang);
  h += '<tr><td>Nóc nhà<small>số dân ước chừng</small></td>' + n4.map(function (x) { return '<td>' + so(x) + '<small>≈ ' + so(Math.round(x * DL.nguoi_noc / 100) * 100) + ' dân</small></td>'; }).join('') + '</tr>';
  h += '<tr><td>Nhà gần điểm này nhất<small>gần hơn mọi BHX khác</small></td>' + r4.map(function (x, i) { return '<td>' + so(x) + '<small>' + (n4[i] ? pt(x / n4[i]) : '') + '</small></td>'; }).join('') + '</tr>';
  h += '<tr><td>Đông nhà hơn<small>so với ' + m.so_tat + ' shop của miền</small></td>' + h4.map(function (x) { return '<td>' + (x == null ? '-' : so(x * 100) + '%') + '</td>'; }).join('') + '</tr>';
  h += '</tbody></table></div>';
  h += '<div class="mo" style="margin-top:5px">Lượt bill dự kiến tính từ nhà quy đổi: nóc trong 500 m tính đủ, nóc vành 500 m - 2 km tính ' + pt(W_NGOAI) + (k.sn && k.sn.td ? '; đang dùng số đếm thực địa (ô bên dưới).' : '. Có số đếm thực địa thì nhập ở ô bên dưới.') + '</div>';
  if (k.chinh) h += '<div class="mo" style="margin-top:5px"><b>' + esc(cauChinh(k)) + '</b>' + (k.chinh.bill ? ': thực tế tháng ' + DL.thang + ' là ' + so(k.chinh.bill) + ' bill / ngày, ' + so(k.chinh.dt, 1) + ' tr / ngày, GTB ' + so(k.chinh.gtb, 1) + ' nghìn (mở ' + thangNam(k.chinh.kt) + ').' : '.') + '</div>';
  $('bang_noc').innerHTML = h;
  // SHOP LAN CAN
  var t = '<div class="cuon"><table class="lc"><thead><tr><th>Cách</th><th>Siêu thị</th><th>DT<small>tr / ngày</small></th><th>Bill<small>/ ngày</small></th><th>GTB<small>nghìn</small></th></tr></thead><tbody>';
  k.lc.slice(0, 6).forEach(function (s) {
    var phu = thangNam(s.kt) + (s.nd < 28 ? ' · mới bán ' + s.nd + ' ngày' : '') + (s.truoc > 50 && s.mat / s.truoc >= 0.005 ? ' · <span class="' + (s.mat / s.truoc >= 0.2 ? 'c-do' : '') + '">bị lấy ' + pt(s.mat / s.truoc) + ' nhà ở gần</span>' : '');
    t += '<tr><td>' + met(s.d) + '</td><td>' + esc(s.ten) + '<small>' + s.ma + ' · ' + phu + '</small></td><td>' + so(s.dt, 1) + '</td><td>' + so(s.bill) + '</td><td>' + so(s.gtb, 1) + '</td></tr>';
  });
  k.smGan.forEach(function (s) { t += '<tr><td>' + met(s.d) + '</td><td>' + esc(s.ten) + '<small>' + (s.ma ? s.ma + ' · ' : '') + nhanSm(s) + (s.truoc > 50 ? ' · bị lấy ' + pt(s.mat / s.truoc) + ' nhà ở gần' : '') + '</small></td><td>-</td><td>-</td><td>-</td></tr>'; });
  k.ngung.forEach(function (s) { t += '<tr class="ngung"><td>' + met(s.d) + '</td><td>' + esc(s.ten) + '<small>' + s.ma + ' · mở ' + thangNam(s.kt) + '<br><span class="c-do">ngưng bán tháng ' + thangNam(s.ngung) + '</span></small></td><td>' + so(s.dt, 1) + '</td><td>' + so(s.bill) + '</td><td>-</td></tr>'; });
  var du = k.lc.slice(0, 6).filter(function (s) { return s.nd >= 28; });
  if (du.length >= 2) t += '<tr class="dam"><td colspan="2" style="white-space:normal">Mẫu số chung<small>mức giữa của ' + du.length + ' shop đang bán</small></td><td>' + so(giua(du.map(function (s) { return s.dt; })), 1) + '</td><td>' + so(giua(du.map(function (s) { return s.bill; }))) + '</td><td>' + so(giua(du.map(function (s) { return s.gtb; })), 1) + '</td></tr>';
  t += '</tbody></table></div><div class="mo" style="margin-top:5px">Số thật tháng ' + DL.thang + (k.ngung.length ? '; shop đã ngưng: số 3 tháng cuối' : '') + '. ' + (k.gan1 ? 'BHX gần nhất cách ' + met(k.gan1.d) + '.' : '') + '</div>';
  $('bang_lc').innerHTML = t;
  if (!k.trongVung) {   // ngoai vung: khong hien so (khong co noc nha de doi chieu)
    $('tom').innerHTML = '<div class="huy xam">' + dg.muc[1] + '<small>' + dg.cau + '</small></div>';
    $('kl').innerHTML = '<div class="mo">Chưa có dữ liệu nóc nhà cho điểm này. Vẫn xem được shop lân cận ở thẻ LÂN CẬN.</div>'; $('bang_noc').innerHTML = '<div class="mo">Chưa có dữ liệu nóc nhà cho điểm này.</div>';
  }
}
// ---------- THUC DIA (ban thu 07/12/2026, anh Nam gat 'so 1'): nhap so noc dem tay -> tinh lai luot bill. Anh Nam 07/12 toi: KHONG luu so (da bo phan so thuc dia).
var CHO_TD = null;
function tdSo(id) { var v = parseInt(String(($(id) || {}).value || '').replace(/[^\d]/g, ''), 10); return v > 0 ? v : 0; }
function tdDoc() { var n = [tdSo('td02'), tdSo('td5'), tdSo('td1'), tdSo('td2')]; TD = (n[0] > 0 || n[1] > 0 || n[2] > 0 || n[3] > 0) ? { n: n } : null; }   // 07/12: nhap 1 vong bat ky cung tinh   // [200 m, 500 m, 1 km, 2 km], so GOP tu tam ra
function tdBo() { TD = null; ['td02', 'td5', 'td1', 'td2'].forEach(function (i) { if ($(i)) $(i).value = ''; }); }
function tdHien(k) {
  var b = $('td_ss'); if (!b) return; var sn = k && k.sn;
  if (!sn || !sn.td) { b.innerHTML = ''; b.hidden = true; return; }
  var V = sn.vong, ten = ['200 m', '500 m', '1 km', '2 km'], bd = [k.n200, k.n[0], k.n[1], k.n[2]], d = [], truoc = 0, sai = '';
  TD.n.forEach(function (x, i) { if (x > 0) { if (x < truoc) sai = ten[i]; truoc = x; } });
  V.R.forEach(function (x, i) { d.push(ten[i] + ': ' + (V.ng[i] === 'td' ? '<b>thực địa ' + so(x) + '</b>' : 'suy ra ≈ ' + so(x)) + ' <span class="mo">(bản đồ ' + so(bd[i]) + (bd[i] > 0 && V.ng[i] === 'td' ? ', × ' + so(x / bd[i], 2) : '') + ')</span>'); });
  b.hidden = false; b.innerHTML = (sai ? '<span class="c-do"><b>Vòng ' + sai + ' nhỏ hơn vòng trong:</b> số phải GỘP từ tâm ra (vòng ngoài tính luôn vòng trong).</span><br>' : '')
    + (V.tin ? '' : '<span class="c-cam"><b>Chỉ có số 200 m: độ tin thấp.</b> Các vòng khác suy theo tỷ lệ vòng 200 m (chặn trong × 0,5 - × 2).</span><br>')
    + d.join('<br>') + '<br>Vòng để trống: lấy số bản đồ × tỷ lệ của vòng có nhập gần nhất.<br>Nhà quy đổi ' + so(Math.round(sn.nqd)) + ' → lượt bill <b>' + so(sn.bill) + '</b> / ngày (theo bản đồ ' + so(sn.billBd) + ').';
}
function cauChinh(k) { return k.chinh.loai === 'sm' ? 'Điểm ghim trùng BHX ' + k.chinh.ten + ' (' + nhanSm(k.chinh) + ')' : 'Đang đo lại shop có sẵn ' + k.chinh.ten; }
function thangNam(s) { return s && s.length >= 7 ? s.slice(5, 7) + '/' + s.slice(0, 4) : '?'; }
function banChep(k) {
  var L = [], dg = k.dg, sn = k.sn, ng = DL.nguong;
  L.push('ĐÁNH GIÁ MẶT BẰNG - ' + k.lat.toFixed(6) + ', ' + k.lng.toFixed(6));
  L.push('Đánh giá: ' + dg.muc[1] + '. ' + dg.cau);
  if (sn) {
    L.push('Lượt bill dự kiến ' + so(sn.bill) + ' / ngày. Doanh thu dự kiến ' + tien(sn.dt) + ' / tháng (GTB 100K).');
    L.push((k.thue > 0 ? 'Giá thuê ' + so(k.thue, k.thue % 1 ? 1 : 0) + ' tr / tháng, bằng ' + pt(sn.tlThue) + ' doanh thu dự kiến (dưới 3% là tốt). Lời dự kiến ' + (sn.ln < 0 ? '-' : '') + tien(Math.abs(sn.ln)) + ' / tháng (' + pt(sn.lnPt) + ' doanh thu). ' : 'Chưa nhập giá thuê. ') + 'Giá thuê đề nghị: dưới ' + tien(sn.de) + ' (3% doanh thu).');
    if (k.dg.cua) L.push('Điều kiện cần: ' + k.dg.cua.map(function (c) { return (c.ok === true ? '[ĐẠT] ' : c.ok === false ? '[CHƯA ĐẠT] ' : '[?] ') + c.ten + ' (' + c.gt + ')'; }).join('; ') + '.');
    L.push('Lượt bill: nóc nhà trong 500 m ' + so(sn.noc5) + ', vành 500 m - 2 km ' + so(sn.noc2k - sn.noc5) + ' (tính ' + pt(W_NGOAI) + ')' + (sn.td ? ' (đếm thực địa; bản đồ ' + so(sn.nocBd) + ')' : '') + '; chợ gần nhất: ' + (sn.cho ? sn.cho.ten + ', cách ' + met(sn.cho.d) : 'không có trong 3 km') + '; dự kiến ' + so(sn.bill) + ' / ngày, khoảng thường gặp ' + so(sn.billLo) + ' - ' + so(sn.billHi) + '.');
  }
  L.push('Nóc nhà 200 m / 500 m / 1 km / 2 km: ' + [k.n200].concat(k.n).map(function (x) { return so(x); }).join(' / ') + ' (nhà gần điểm này nhất: ' + [k.r200].concat(k.r).map(function (x) { return so(x); }).join(' / ') + ')');
  if (k.lc.length) L.push('Shop lân cận: ' + k.lc.slice(0, 4).map(function (s) { return s.ten + ' ' + met(s.d) + ' (' + so(s.dt, 1) + ' tr, ' + so(s.bill) + ' bill)'; }).join('; '));
  if (dg.rr.length) L.push('Rủi ro: ' + dg.rr.join(' '));
  if (dg.cong.length) L.push('Điểm cộng: ' + dg.cong.join(' '));
  if (dg.ly.length) L.push('Lưu ý: ' + dg.ly.join(' '));
  L.push('Số tháng ' + DL.thang + '. Cần đi xem thực tế trước khi chốt.');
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
  var nut = function (s) { return '<br><button class="nut nho" style="margin-top:6px" onclick="datDiem(' + s.lat + ',' + s.lng + ')">Đo tại đây</button>'; };
  dsNgung().forEach(function (s) {   // shop da ngung ban: cham xam, ve truoc de shop dang ban nam tren
    var mk = L.circleMarker([s.lat, s.lng], { radius: 5, color: '#fff', weight: 1.5, fillColor: '#8a8f8c', fillOpacity: 1 }).addTo(LOP.st);
    mk.bindPopup('<b>' + esc(s.ten) + '</b><br>' + s.ma + ' · mở ' + thangNam(s.kt) + '<br><span class="c-do">Ngưng bán tháng ' + thangNam(s.ngung) + '</span><br>3 tháng cuối: ' + so(s.dt, 1) + ' tr / ngày · ' + so(s.bill) + ' bill' + nut(s));
    mk.on('click', function (e) { L.DomEvent.stopPropagation(e); });
  });
  tatCaBHX().forEach(function (s) {
    var co = s.loai === 'co', mk = L.circleMarker([s.lat, s.lng], { radius: 6, color: '#fff', weight: 1.5, fillColor: co ? '#0b7a3e' : '#d9680c', fillOpacity: 1 }).addTo(LOP.st);
    var tt = '<b>' + esc(s.ten) + '</b>' + (co ? '<br>' + s.ma + ' · mở ' + thangNam(s.kt) + '<br>Tháng ' + DL.thang + ': ' + so(s.dt, 1) + ' tr / ngày · ' + so(s.bill) + ' bill · GTB ' + so(s.gtb, 1) : '<br>' + (s.ma ? s.ma + ' · ' : '') + nhanSm(s) + '<br>Chưa có số bán tháng ' + DL.thang);
    mk.bindPopup(tt + nut(s));
    mk.on('click', function (e) { L.DomEvent.stopPropagation(e); });
  });
}
var DANG = 0;
async function datDiem(lat, lng, giuKhung) {
  DIEM = { lat: lat, lng: lng }; BD.closePopup(); tdBo();
  if (!GHIM) GHIM = L.marker([lat, lng], { icon: L.divIcon({ className: '', html: '<div class="ghim"></div>', iconSize: [26, 26], iconAnchor: [13, 30] }), interactive: false }).addTo(BD); else GHIM.setLatLng([lat, lng]);
  LOP.vong.clearLayers();
  [[200, ''], [500, '500 m'], [1000, '1 km'], [2000, '2 km']].forEach(function (v) {
    L.circle([lat, lng], { radius: v[0], color: '#c62828', weight: 1.5, fill: false, dashArray: '6 5', interactive: false }).addTo(LOP.vong);
    if (v[1]) L.marker([lat + v[0] / DEG, lng], { interactive: false, icon: L.divIcon({ className: 'nhan-vong', html: v[1], iconSize: [46, 16], iconAnchor: [23, 8] }) }).addTo(LOP.vong);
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
async function taiMucLuc() { MUC = await (await fetch('../n/muc_luc.json', { cache: 'no-cache' })).json(); }
async function chay() {
  if (!DIEM) return; var lan = ++DANG; $('cho').hidden = false;
  try {
    if (!MUC) { try { await taiMucLuc(); } catch (e) { MUC = null; throw new Error('Chưa tải được dữ liệu nóc nhà'); } }
    var thue = docThue();
    var k = await phanTich(DIEM.lat, DIEM.lng, thue); if (lan !== DANG) return;
    var dau = !KQ; KQ = k; LOP.noc.dat(k.P, k.rg); hien(k); tdHien(k); if (dau) chonTab('kl');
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
  if (!HC) HC = fetch('../hc.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) {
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

// ---------- GHI CHU CACH TINH ----------
function veCachTinh() {
  var mo = DL.moi, ng = pt(DL.nguong), v = DL.vong || {}, TL = tlVong(), pc = function (x) { return so(x, x % 1 ? 1 : 0); };
  $('cachtinh').innerHTML = '<ul>' + [
    'Nóc nhà: đếm nhà và công trình từ 20 m² trở lên nhìn thấy trên ảnh vệ tinh. Khu mới xây có thể thiếu. Một nóc chưa chắc là một hộ (dãy trọ, chung cư, kho xưởng).',
    'Lượt bill dự kiến (mức tháng thứ 6) = 83,7 × (nhà quy đổi + 1)^0,138. Nhà quy đổi = số nóc trong 500 m tính đủ + số nóc vành 500 m - 2 km tính 19,7%. Trọng số từng vành đo từ 220 shop đang bán mở 2019 - 2026 (1.890 tháng bán, từ tháng thứ 2): vành 0 - 200 m và 200 - 500 m bằng nhau; vành 500 m - 1 km và 1 - 2 km bằng nhau, bằng khoảng 1 / 5 vành trong. Tháng 3 khoảng × 0,81, tháng 12 khoảng × 1,23 so với tháng 6. Có số đếm thực địa thì app dùng số đó.',
    'Mỗi 100 nhà thêm trong 500 m: khoảng + 3 bill / ngày; mỗi 100 nhà thêm ở vành 500 m - 2 km: khoảng + 0,6 bill / ngày (ở điểm khoảng 500 nóc 500 m, 2.500 nóc 2 km).',
    'Đã thử: chỉ nóc 500 m (lệch 21,9%), từng vành riêng không ràng buộc (hệ số vành 200 m âm, không đứng vững), thêm nóc riêng, BHX gần nhất, số BHX 1 km / 3 km, chợ, tỉnh: không cách nào tốt rõ hơn cách nhà quy đổi (lệch 21,5%, 3 / 4 shop mới lệch dưới 30%).',
    'Chợ: 253 chợ lấy từ dữ liệu mở Overture Maps, còn thiếu nhiều chợ. Chỉ để biết điểm có gần chợ hay không, không cộng vào lượt bill.',
    'Sai số với shop mới (đoán lại từng shop): lệch giữa 21,5%, 3 / 4 shop lệch dưới 30% (cách cũ chỉ theo shop 2026: lệch 26%, 6 / 10 shop dưới 30%). Khoảng thường gặp × 0,82 đến × 1,29. Phần còn lại do đối thủ, mặt tiền, vận hành: dữ liệu vị trí không đo được.',
    'Doanh thu dự kiến = lượt bill × GTB 100K × 30 ngày.',
    'Lời = doanh thu × 19% lãi gộp − (46,8 tr + 6,5% doanh thu) − tiền thuê. Lãi gộp 19% = FMCG 74% doanh thu × lãi 23% + Fresh 26% doanh thu × lãi 7,5%. Trong đó: lương 21,5 tr + 4,5% doanh thu; điện 18 tr; vật dụng, khấu hao, khác 7,3 tr + 2% doanh thu. Số chi phí đo trên 36 shop mở năm 2026, đã chạy từ tháng thứ 3.',
    'Hòa vốn cần = (46,8 tr + tiền thuê) ÷ (19% − 6,5%) ÷ (GTB 100K × 30) bill / ngày. Lời 5% cần: chia cho (19% − 6,5% − 5%).',
    'Giá thuê đề nghị = 3% doanh thu dự kiến.',
    'KHÔNG ĐẠT: mức cao của khoảng thường gặp vẫn dưới hòa vốn. RỦI RO: BHX khác dưới 500 m, hoặc thuê từ ' + THUE_CAO + ' tr, hoặc bill dự kiến dưới hòa vốn. ĐẠT: bill dự kiến từ ' + so(HV_DAT, 1) + ' lần hòa vốn và thuê không quá 3% doanh thu. Còn lại: CÂN NHẮC.',
    'Chấm thử trên 73 shop có P&L thật (43 mở 2026, 30 mở 2025; LNTT từ 5% là lời tốt): ĐẠT 30 shop (14 lời tốt, 11 lời mỏng, 5 lỗ); CÂN NHẮC 18 (13 / 4 / 1); RỦI RO 25 (4 / 14 / 7). 30 shop 2025 chỉ gồm shop có ít nhất 1 tháng lời dưới 5% (mới biết giá thuê) nên mẫu nghiêng về shop yếu. Shop lỗ còn do vận hành (giảm giá fresh, bán sỉ lãi thấp) mà app không biết trước.',
    'Dòng "lãi gộp 17%": shop mới (từ tháng thứ 3) có 22 tháng lỗ, 20 tháng trong đó lãi gộp dưới 18% (fresh hủy nhiều).',
    'Mục Rủi ro và Điểm cộng: để đọc thêm. ' + (mo ? 'Lấy từ ' + mo.so + ' shop mở trong 2 năm qua, kể cả ' + mo.ngung + ' shop đã ngưng bán.' : ''),
    'NHÀ QUÁ THƯA: thưa hơn mọi shop mới đã mở, app không kết luận.',
    'App không biết: chợ, đối thủ, mặt tiền, chỗ đậu xe, sức mua. Có ' + (DL.st.length + (DL.sm || []).length) + ' shop có vị trí trên bản đồ; còn ' + DL.thieu_toa_do + ' shop đang bán chưa có. Kho chỉ có số từ 01/2026 nên shop ngưng trước đó chưa được đếm.'
  ].map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>';
}

// ---------- KHOI DONG ----------
// Ban 10 bo phan tu luu diem SAP MO tren may (moi may mot danh sach rieng, nguoi khac khong thay). Diem sap mo chi con di theo danh sach chung DL.sm.
function donLuuCu() {
  xoa('mb_sm');   // diem tu luu cua ban cu: bo, khong de no am tham lam lech ket qua
  var cu = document.querySelector('#tab [data-t="khac"]'); if (cu) cu.parentNode.removeChild(cu);   // index ban 9 con trong bo dem: go nut tab cu
  $('tab').style.gridTemplateColumns = 'repeat(' + $('tab').children.length + ', 1fr)';
  if ($('cg_sm')) $('cg_sm').hidden = !(DL.sm || []).length;
}
async function vao(d) {
  if (!window.L) { var e0 = new Error('Chưa tải được bản đồ. Kiểm tra mạng rồi tải lại trang.'); e0.banDo = true; throw e0; }
  DL = d; $('khoa').hidden = true; $('app').hidden = false;
  $('phu').textContent = 'Bách Hóa Xanh · ' + DL.st.length + ' shop · số tháng ' + DL.thang;
  try { await taiMucLuc(); } catch (e) { MUC = null; }   // loi mang: lan do dau se tai lai va bao ro
  donLuuCu(); taoBanDo(); veCachTinh(); $('s_kq').hidden = false; chonTab('kl'); dauThue(); if ($('xuat_khung')) $('xuat_khung').hidden = true;
  $('tom').innerHTML = '<div class="mo">Chưa có điểm ghim. Chạm vào bản đồ, dán link Google Maps hoặc bấm "Lấy vị trí hiện tại" để đo. Nhớ nhập giá thuê.</div>';
  var h = docToaDo(location.hash); if (h && h !== 'link') { var t = (location.hash.match(/,t=([\d.]+)/) || [])[1]; if (t) $('o_thue').value = t; datDiem(h[0], h[1]); }
  xoa('mb_td_cho'); xoa('mb_td_nguoi');   // 07/12 toi: bo phan luu so thuc dia -> don du lieu tam cua ban co nut Luu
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
  ['td02', 'td5', 'td1', 'td2'].forEach(function (i) { if ($(i)) $(i).oninput = function () { tdDoc(); clearTimeout(CHO_TD); CHO_TD = setTimeout(function () { CHO_TD = null; chay(); }, 600); }; });
  $('o_thue').oninput = function () { dauThue(); clearTimeout(CHO_THUE); CHO_THUE = setTimeout(function () { CHO_THUE = null; chay(); }, 500); };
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
  [[200, ''], [500, '500 m'], [1000, '1 km'], [2000, '2 km']].forEach(function (v) {
    var r = v[0] / mpp; g.lineWidth = 1.5; g.strokeStyle = '#c62828'; g.setLineDash([6, 5]); g.beginPath(); g.arc(tam[0], tam[1], r, 0, 2 * Math.PI); g.stroke(); g.setLineDash([]);
    if (v[1] && tam[1] - r > y0 + 8) { g.font = '700 11px system-ui, Arial, sans-serif'; var tw = g.measureText(v[1]).width + 8; g.fillStyle = 'rgba(255,255,255,.92)'; g.fillRect(tam[0] - tw / 2, tam[1] - r - 8, tw, 16); g.fillStyle = '#333'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(v[1], tam[0], tam[1] - r); }
  });
  dsNgung().forEach(function (s) {   // shop da ngung ban: cham xam
    var p = px(s.lat, s.lng); if (p[0] < x0 - 10 || p[0] > x0 + w + 10 || p[1] < y0 - 10 || p[1] > y0 + h + 10) return;
    g.beginPath(); g.arc(p[0], p[1], 5, 0, 2 * Math.PI); g.fillStyle = '#8a8f8c'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
    g.font = '700 10.5px system-ui, Arial, sans-serif'; g.textAlign = p[0] > x0 + w - 150 ? 'right' : 'left'; g.textBaseline = 'middle'; var tx3 = p[0] + (g.textAlign === 'right' ? -9 : 9), t3 = s.ten + ' (đã ngưng)';
    g.lineWidth = 3; g.lineJoin = 'round'; g.strokeStyle = 'rgba(255,255,255,.95)'; g.strokeText(t3, tx3, p[1]); g.fillStyle = '#5d6b62'; g.fillText(t3, tx3, p[1]);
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
  var W = 500, S = 2.4, CAO = 3400, c = document.createElement('canvas'), m = DL.mh, dg = k.dg, sn = k.sn, ng = DL.nguong, y = 0, LE = 14, R = W - LE, RONG = W - 2 * LE, MO = '#5d6b62';
  c.width = W * S; c.height = CAO * S; var g = c.getContext('2d'); g.scale(S, S); g.fillStyle = '#fff'; g.fillRect(0, 0, W, CAO);
  var F = function (px, dam) { return (dam ? '700 ' : '400 ') + px + 'px system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif'; };
  function chu(t, x, yy, px, mau, dam, can) { g.font = F(px, dam); g.fillStyle = mau || '#17251c'; g.textAlign = can || 'left'; g.textBaseline = 'alphabetic'; g.fillText(t, x, yy); }
  function tach(t, rong, px, dam) { g.font = F(px, dam); var tu = String(t).split(' '), dong = '', a = []; for (var i = 0; i < tu.length; i++) { var thu = dong ? dong + ' ' + tu[i] : tu[i]; if (g.measureText(thu).width > rong && dong) { a.push(dong); dong = tu[i]; } else dong = thu; } if (dong) a.push(dong); return a; }
  function goi(t, x, yy, rong, px, mau, dam) { var cao = Math.round(px * 1.38); tach(t, rong, px, dam).forEach(function (d) { chu(d, x, yy, px, mau, dam); yy += cao; }); return yy; }
  function cat(t, rong, px, dam) { g.font = F(px, dam); if (g.measureText(t).width <= rong) return t; while (t.length > 1 && g.measureText(t + '…').width > rong) t = t.slice(0, -1); return t + '…'; }
  function hop(x, yy, w, h, mau, r) { g.fillStyle = mau; g.beginPath(); if (g.roundRect) g.roundRect(x, yy, w, h, r || 0); else g.rect(x, yy, w, h); g.fill(); }
  function ke(yy) { g.fillStyle = '#d5ded7'; g.fillRect(LE, yy, RONG, 1); }
  function muc(t) { y += 24; chu(t, LE, y, 13, '#0b7a3e', true); y += 7; g.fillStyle = '#0b7a3e'; g.fillRect(LE, y, RONG, 1.5); y += 1; }
  // 1) dau phieu: co so tinh nam o day (phieu khong co chu duoi chan)
  var n = new Date(), hai = function (x) { return (x < 10 ? '0' : '') + x; }, ngay = hai(n.getDate()) + '/' + hai(n.getMonth() + 1) + '/' + n.getFullYear() + ' ' + hai(n.getHours()) + ':' + hai(n.getMinutes());
  var td = k.lat.toFixed(6) + ', ' + k.lng.toFixed(6), cao1 = ghiChu ? 116 : 96;
  hop(0, 0, W, cao1, '#0b7a3e');
  var lgo = await new Promise(function (ok) { var i = new Image(), t = setTimeout(function () { ok(null); }, 4000); i.onload = function () { clearTimeout(t); ok(i); }; i.onerror = function () { clearTimeout(t); ok(null); }; i.src = 'icon-192.png'; });   // logo cung goc voi app: ve len canvas khong bi khoa xuat
  var xT = LE; if (lgo) { g.save(); g.beginPath(); if (g.roundRect) g.roundRect(LE, 9, 30, 30, 7); else g.rect(LE, 9, 30, 30); g.clip(); g.drawImage(lgo, LE, 9, 30, 30); g.restore(); g.lineWidth = 1; g.strokeStyle = 'rgba(255,255,255,.55)'; g.beginPath(); if (g.roundRect) g.roundRect(LE + 0.5, 9.5, 29, 29, 6.5); else g.rect(LE + 0.5, 9.5, 29, 29); g.stroke(); xT = LE + 38; }
  chu('ĐÁNH GIÁ MẶT BẰNG', xT, 31, 20, '#fff', true); chu('Soi Điểm · ' + ngay, R, 30, 11.5, 'rgba(255,255,255,.9)', false, 'right'); y = 56;
  if (ghiChu) { chu(cat(ghiChu, RONG, 15, true), LE, y, 15, '#fff', true); y += 20; }
  chu(cat((hc ? hc + ' · ' : '') + td, RONG, 12.5, !ghiChu), LE, y, 12.5, '#fff', !ghiChu); y += 19;
  chu(cat('Lượt bill dự kiến theo nhà quy đổi (500 m + 20% vành 500 m - 2 km)' + (k.sn && k.sn.td ? ' (đếm thực địa)' : '') + ' · GTB 100K · số tháng ' + DL.thang, RONG, 11, false), LE, y, 11, 'rgba(255,255,255,.88)'); y = cao1 + 10;
  // 2) nhan danh gia
  var dc = tach(dg.cau, RONG - 24, 13, false), caoNhan = 34 + dc.length * 18 + 4;
  hop(LE, y, RONG, caoNhan, MAU_DG[dg.muc[0]], 10); chu(dg.muc[1], LE + 12, y + 24, 17, '#fff', true); goi(dg.cau, LE + 12, y + 44, RONG - 24, 13, '#fff'); y += caoNhan + 8;
  // 3) ba so chinh: luot bill du kien, luot bill phai co, tien thue nen duoi; duoi la doanh thu du kien + thue / doanh thu
  if (sn) {
    var ow = (RONG - 12) / 3, O3 = [[tien(sn.dt), '#17251c', 'Doanh thu dự kiến', 'mỗi tháng'], [sn.ln == null ? '-' : (sn.ln < 0 ? '-' : '') + tien(Math.abs(sn.ln)), sn.ln == null ? '#17251c' : sn.ln >= 0 ? '#0b7a3e' : '#c62828', 'Lời dự kiến', sn.ln == null ? 'chưa nhập giá thuê' : pt(sn.lnPt) + ' doanh thu'], [tien(sn.de), '#17251c', 'Giá thuê đề nghị', 'dưới mức này (3% DT)']];
    O3.forEach(function (o, i) { var x = LE + i * (ow + 6); hop(x, y, ow, 70, '#f1f5f0', 9); chu(o[0], x + ow / 2, y + 27, 19, o[1], true, 'center'); chu(cat(o[2], ow - 6, 11, false), x + ow / 2, y + 46, 11, MO, false, 'center'); chu(cat(o[3], ow - 6, 11, false), x + ow / 2, y + 61, 11, MO, false, 'center'); });
    y += 70 + 6;
    var cu = dg.cua || [], caoSn = 40 + cu.length * 19; hop(LE, y, RONG, caoSn, '#f1f5f0', 9);
    chu(so(sn.bill) + ' lượt bill / ngày × GTB 100K × 30 ngày' + (sn.tlThue != null ? ' · thuê bằng ' + pt(sn.tlThue) + ' doanh thu (dưới 3% là tốt)' : ''), LE + 10, y + 18, 12, MO);
    chu('Điều kiện cần', LE + 10, y + 36, 12.5, null, true);
    cu.forEach(function (c, i) { var yy = y + 55 + i * 19; chu(c.ok === true ? '✓' : c.ok === false ? '✗' : '?', LE + 12, yy, 14, c.ok === true ? '#0b7a3e' : c.ok === false ? '#c62828' : MO, true); chu(c.ten, LE + 30, yy, 12.5); chu(c.gt, R - 10, yy, 12.5, null, true, 'right'); });
    y += caoSn + 8;
    if (sn.ln != null) {   // bang lai lo du kien
      var PL = [['Doanh thu', sn.dt, 1], ['Lãi gộp (19%)', sn.lg], ['   FMCG (74% DT × lãi 23%)', sn.lgM], ['   Fresh (26% DT × lãi 7,5%)', sn.lgF], ['Lương (21,5 tr + 4,5% DT)', -sn.luong], ['Điện (18 tr)', -sn.dien], ['Vật dụng, khấu hao, khác (7,3 tr + 2% DT)', -sn.khac], ['Tiền thuê', -k.thue], ['Lời', sn.ln, 1], ['Nếu lãi gộp chỉ 17%', sn.lnThap]];
      muc('LỜI LỖ DỰ KIẾN MỖI THÁNG'); y += 4;
      PL.forEach(function (d) { y += 18; chu(d[0], LE, y, 12.5, null, !!d[2]); chu((d[1] < 0 ? '-' : '') + tien(Math.abs(d[1])), R - 4, y, 12.5, d[0] === 'Lời' ? (d[1] >= 0 ? '#0b7a3e' : '#c62828') : null, !!d[2], 'right'); y += 6; ke(y); });
      y += 14; chu('Chi phí trung bình 36 shop mở năm 2026, T7 - T10/2026.', LE, y, 10.5, MO); y += 6;
    }
  }
  // 4) ban do
  await veBanDo(g, LE, y, RONG, 452, k); y += 452 + 15;
  var xg = LE; [['#e4572e', 'Nhà gần điểm này'], ['#506272', 'Nhà gần BHX khác'], ['#0b7a3e', 'BHX đang bán'], ['#d9680c', 'Mới / sắp mở'], ['#8a8f8c', 'Đã ngưng']].filter(function (a) { return a[1] !== 'Mới / sắp mở' || (DL.sm || []).length; }).forEach(function (a) { g.fillStyle = a[0]; g.fillRect(xg, y - 8, 8, 8); chu(a[1], xg + 11, y, 10.5, MO); xg += 11 + g.measureText(a[1]).width + 12; });
  // 6) luot bill du kien theo tung vong
  if (sn) {
    muc('LƯỢT BILL DỰ KIẾN'); y += 4;
    [[sn.td ? 'Nóc 500 m / vành 500 m - 2 km (thực địa)' : 'Nóc 500 m / vành 500 m - 2 km', so(sn.noc5) + ' / ' + so(sn.noc2k - sn.noc5)], ['Chợ gần nhất', sn.cho ? cat(sn.cho.ten, 190, 13.5) + ', ' + met(sn.cho.d) : 'không có trong 3 km']].forEach(function (d) { y += 19; chu(d[0], LE, y, 13); chu(d[1], R - 4, y, 13.5, null, false, 'right'); y += 7; ke(y); });
    hop(LE, y + 1, RONG, 27, '#e3f1e7'); y += 19; chu('Lượt bill dự kiến', LE + 4, y, 13, null, true); chu(so(sn.bill) + ' / ngày', R - 4, y, 13.5, null, true, 'right'); y += 9;
    y += 19; chu('Khoảng thường gặp', LE, y, 13); chu(so(sn.billLo) + ' - ' + so(sn.billHi) + ' / ngày', R - 4, y, 13.5, null, false, 'right'); y += 7; ke(y);
    y = goi(ghiChuVong(), LE, y + 16, RONG, 10.5, MO) - 16;
  }
  if (k.chinh) { y += 16; y = goi(cauChinh(k) + (k.chinh.bill ? ': thực tế tháng ' + DL.thang + ' là ' + so(k.chinh.bill) + ' bill / ngày, ' + so(k.chinh.dt, 1) + ' tr / ngày, GTB ' + so(k.chinh.gtb, 1) + ' nghìn (mở ' + thangNam(k.chinh.kt) + ').' : '.'), LE, y, RONG, 11.5, '#17251c', true) - 16; }
  // 8) rui ro, diem cong, luu y
  function ds(ten, a, cham) { if (!a.length) return; muc(ten); y += 4; a.forEach(function (t) { y += 16; g.fillStyle = cham; g.beginPath(); g.arc(LE + 4, y - 4.5, 2.4, 0, 2 * Math.PI); g.fill(); y = goi(t, LE + 14, y, RONG - 16, 13, '#17251c') - 18 + 4; }); }
  ds('RỦI RO', dg.rr, '#c62828'); ds('ĐIỂM CỘNG', dg.cong, '#0b7a3e'); ds('LƯU Ý', dg.ly, MO);
  // 5) DATA
  var C = [R - 231, R - 156, R - 80, R - 4], n4 = [k.n200].concat(k.n), r4 = [k.r200].concat(k.r), h4 = [k.h200].concat(k.hang);
  muc('DATA'); y += 16; ['200 m', '500 m', '1 km', '2 km'].forEach(function (t, i) { chu(t, C[i], y, 11.5, MO, true, 'right'); }); y += 6; ke(y);
  [['Nóc nhà', 'số dân ước chừng', n4.map(function (x) { return so(x); }), n4.map(function (x) { return '≈ ' + so(Math.round(x * DL.nguoi_noc / 100) * 100) + ' dân'; })],
   ['Nhà gần điểm này nhất', 'gần hơn mọi BHX khác', r4.map(function (x) { return so(x); }), r4.map(function (x, i) { return n4[i] ? pt(x / n4[i]) : ''; })],
   ['Đông nhà hơn', 'so với ' + m.so_tat + ' shop của miền', h4.map(function (x) { return x == null ? '-' : so(x * 100) + '%'; }), null]
  ].forEach(function (r) { y += 18; chu(r[0], LE, y, 13); r[2].forEach(function (t, i) { chu(t, C[i], y, 13.5, null, false, 'right'); }); y += 14; chu(r[1], LE, y, 10.5, MO); if (r[3]) r[3].forEach(function (t, i) { chu(t, C[i], y, 10.5, MO, false, 'right'); }); y += 6; ke(y); });
  // 7) shop lan can (ca shop da ngung ban trong 3 km)
  var E = [LE + 50, R - 144, R - 68, R - 4], lc = k.lc.slice(0, 6), dn = k.ngung.slice(0, 4);
  if (lc.length || k.smGan.length || dn.length) {
    muc('SHOP LÂN CẬN (số thật tháng ' + DL.thang + ')'); if (k.gan1) { y += 15; chu('BHX gần nhất cách ' + met(k.gan1.d) + '.' + (dn.length ? ' Shop đã ngưng: số 3 tháng cuối.' : ''), LE, y, 10.5, MO); y += 2; } y += 16; chu('Cách', LE, y, 11.5, MO, true); chu('Siêu thị', E[0], y, 11.5, MO, true); ['DT tr / ngày', 'Bill / ngày', 'GTB nghìn'].forEach(function (t, i) { chu(t, E[i + 1], y, 11.5, MO, true, 'right'); }); y += 6; ke(y);
    lc.forEach(function (s) {
      var chia = s.truoc > 50 && s.mat / s.truoc >= 0.005 ? s.mat / s.truoc : 0, phu = s.ma + ' · mở ' + thangNam(s.kt) + (s.nd < 28 ? ' · mới bán ' + s.nd + ' ngày' : '');
      y += 18; chu(met(s.d), LE, y, 13); chu(cat(s.ten, E[1] - E[0] - 62, 13, true), E[0], y, 13, null, true); chu(so(s.dt, 1), E[1], y, 13.5, null, false, 'right'); chu(so(s.bill), E[2], y, 13.5, null, false, 'right'); chu(so(s.gtb, 1), E[3], y, 13.5, null, false, 'right');
      y += 14; chu(phu, E[0], y, 10.5, MO); if (chia) { var w0 = g.measureText(phu).width; chu(' · bị lấy ' + pt(chia) + ' nhà ở gần', E[0] + w0, y, 10.5, chia >= 0.2 ? '#c62828' : MO, chia >= 0.2); }
      y += 6; ke(y);
    });
    k.smGan.slice(0, 6).forEach(function (s) { y += 18; chu(met(s.d), LE, y, 13); chu(cat(s.ten, RONG - 60, 13, true), E[0], y, 13, '#d9680c', true); y += 14; chu((s.ma ? s.ma + ' · ' : '') + nhanSm(s) + (s.truoc > 50 ? ' · bị lấy ' + pt(s.mat / s.truoc) + ' nhà ở gần' : ''), E[0], y, 10.5, MO); y += 6; ke(y); });
    if (k.smGan.length > 6) { y += 18; chu('Còn ' + (k.smGan.length - 6) + ' shop mới / sắp mở khác trong 3 km, xem trong app.', E[0], y, 11.5, MO); y += 7; ke(y); }
    dn.forEach(function (s) {
      y += 18; chu(met(s.d), LE, y, 13, MO); chu(cat(s.ten, E[1] - E[0] - 62, 13, true), E[0], y, 13, MO, true); chu(so(s.dt, 1), E[1], y, 13.5, MO, false, 'right'); chu(so(s.bill), E[2], y, 13.5, MO, false, 'right'); chu('-', E[3], y, 13.5, MO, false, 'right');
      y += 14; var p0 = s.ma + ' · mở ' + thangNam(s.kt) + ' · '; chu(p0, E[0], y, 10.5, MO); var w1 = g.measureText(p0).width; chu('ngưng bán tháng ' + thangNam(s.ngung), E[0] + w1, y, 10.5, '#c62828', true); y += 6; ke(y);
    });
    var du = lc.filter(function (s) { return s.nd >= 28; });
    if (du.length >= 2) { hop(LE, y + 1, RONG, 27, '#e3f1e7'); y += 19; chu('Mẫu số chung (mức giữa ' + du.length + ' shop đang bán)', LE + 4, y, 13, null, true); chu(so(giua(du.map(function (s) { return s.dt; })), 1), E[1], y, 13.5, null, true, 'right'); chu(so(giua(du.map(function (s) { return s.bill; }))), E[2], y, 13.5, null, true, 'right'); chu(so(giua(du.map(function (s) { return s.gtb; })), 1), E[3], y, 13.5, null, true, 'right'); y += 9; }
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
  if (navigator.canShare && navigator.canShare({ files: [ANH_XUAT.tep] })) { try { await navigator.share({ files: [ANH_XUAT.tep], title: 'Soi Điểm - đánh giá mặt bằng', text: ANH_XUAT.loi }); } catch (e) { if (e && e.name !== 'AbortError') $('xem_bao').textContent = 'Chưa chia sẻ được: bấm Tải ảnh rồi gửi từ thư viện ảnh.'; } }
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
  if (location.protocol === 'https:' && 'serviceWorker' in navigator) Promise.reject().catch(function () {});
  var cham = setTimeout(function () { if (!$('dang_mo').hidden) nutTaiLai('Mạng chậm, chưa tải xong dữ liệu. Chờ thêm hoặc bấm Tải lại.'); }, 12000);
  var d = await moBangKhoaLuu(); clearTimeout(cham); $('dang_mo').hidden = true;
  if (d && typeof d === 'object') await vao(d);
  else { $('khoa').hidden = false; $('loi_ma').textContent = d === 'doi' ? 'Mã truy cập đã đổi, nhập mã mới.' : d === 'mang' ? 'Chưa tải được dữ liệu. Kiểm tra mạng rồi nhập lại mã.' : ''; $('ma').focus(); }
  try { sessionStorage.removeItem('mb_tl'); } catch (x) {}
})().catch(function (e) { if (e && e.banDo) nutTaiLai(e.message); else lechBan(e); });
