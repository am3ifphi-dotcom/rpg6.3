// World baker: heightfield + SDF colossi -> pixel-art G-buffer (albedo / normal+height / sun+ao+material)
// Oblique JRPG projection: screenRow = groundY - z
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <vector>
#include <string>
#include <algorithm>
#include <functional>
#include <thread>
using namespace std;
typedef float f;
struct V3 { f x, y, z; };
static inline V3 operator+(V3 a, V3 b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
static inline V3 operator-(V3 a, V3 b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
static inline V3 operator*(V3 a, f s) { return {a.x * s, a.y * s, a.z * s}; }
static inline V3 operator*(V3 a, V3 b) { return {a.x * b.x, a.y * b.y, a.z * b.z}; }
static inline f dot(V3 a, V3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline f len(V3 a) { return sqrtf(dot(a, a)); }
static inline V3 norm(V3 a) { f l = len(a); return l > 1e-6f ? a * (1.f / l) : V3{0, 0, 1}; }
static inline f cl(f v, f a = 0, f b = 1) { return v < a ? a : v > b ? b : v; }
static inline f mix(f a, f b, f t) { return a + (b - a) * t; }
static inline V3 mix(V3 a, V3 b, f t) { return a + (b - a) * t; }
static inline f sst(f a, f b, f x) { f t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); }
static inline uint32_t hs(int x, int y, int s) { uint32_t h = (uint32_t)x * 374761393u + (uint32_t)y * 668265263u + (uint32_t)s * 2147483647u + 0x9e3779b9u; h = (h ^ (h >> 13)) * 1274126177u; h ^= h >> 16; h *= 2246822519u; return h ^ (h >> 13); }
static inline f h01(int x, int y, int s) { return (hs(x, y, s) & 0xffffff) / 16777216.f; }
static f vn(f x, f y, int s) { int ix = floorf(x), iy = floorf(y); f fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); return mix(mix(h01(ix, iy, s), h01(ix + 1, iy, s), fx), mix(h01(ix, iy + 1, s), h01(ix + 1, iy + 1, s), fx), fy); }
static f fbm(f x, f y, int s, int o) { f a = .5f, v = 0, t = 0; for (int i = 0; i < o; i++) { v += a * vn(x, y, s + i * 17); t += a; x = x * 2.03f + 13.1f; y = y * 2.03f + 7.7f; a *= .5f; } return v / t; }
static f vn3(V3 p, int s) { int iz = floorf(p.z); f fz = p.z - iz; fz = fz * fz * (3 - 2 * fz); return mix(vn(p.x, p.y, s + iz * 57), vn(p.x, p.y, s + (iz + 1) * 57), fz); }
static f fbm3(V3 p, int s, int o) { f a = .5f, v = 0, t = 0; for (int i = 0; i < o; i++) { v += a * vn3(p, s + i * 31); t += a; p = p * 2.03f + V3{3.1f, 7.7f, 1.3f}; a *= .5f; } return v / t; }

struct Img { int w = 0, h = 0; vector<uint8_t> d; };
static Img loadRaw(const string &p) { Img m; FILE *fp = fopen(p.c_str(), "rb"); if (!fp) { printf("missing %s\n", p.c_str()); exit(1); } int32_t wh[2]; if (fread(wh, 4, 2, fp) != 2) exit(1); m.w = wh[0]; m.h = wh[1]; m.d.resize(m.w * m.h * 3); if (fread(m.d.data(), 1, m.d.size(), fp) != m.d.size()) exit(1); fclose(fp); return m; }
static void saveRaw(const string &p, const Img &m) { FILE *fp = fopen(p.c_str(), "wb"); int32_t wh[2] = {m.w, m.h}; fwrite(wh, 4, 2, fp); fwrite(m.d.data(), 1, m.d.size(), fp); fclose(fp); }
static void savePPM(const string &p, const Img &m) { FILE *fp = fopen(p.c_str(), "wb"); fprintf(fp, "P6\n%d %d\n255\n", m.w, m.h); fwrite(m.d.data(), 1, m.d.size(), fp); fclose(fp); }

// ---------- toroidal image quilting ----------
static Img quilt(const Img &src, int B, int O, int n, unsigned seed) {
  int st = B - O, N = st * n; Img out; out.w = out.h = N; out.d.assign(N * N * 3, 0); vector<uint8_t> fil(N * N, 0); srand(seed);
  for (int bi = 0; bi < n; bi++) for (int bj = 0; bj < n; bj++) {
    int X = bj * st, Y = bi * st; vector<array<int, 3>> pts;
    for (int v = 0; v < B; v += 2) for (int u = (v / 2) & 1; u < B; u += 2) { int i = ((Y + v) % N) * N + (X + u) % N; if (fil[i]) pts.push_back({u, v, i}); }
    vector<pair<f, pair<int, int>>> cand; int cw = src.w - B, ch = src.h - B; 
    int stp = 2; for (int sy = (rand() % stp); sy <= ch; sy += stp) for (int sx = (rand() % stp); sx <= cw; sx += stp) { long e = 0; for (auto &p : pts) { const uint8_t *a = &out.d[p[2] * 3], *b = &src.d[((sy + p[1]) * src.w + sx + p[0]) * 3]; int d0 = a[0] - b[0], d1 = a[1] - b[1], d2 = a[2] - b[2]; e += d0 * d0 + d1 * d1 + d2 * d2; } cand.push_back({(f)e, {sx, sy}}); }
    int pick = 0; if (pts.empty()) pick = rand() % cand.size(); else { int k = min<int>(cand.size(), 5); partial_sort(cand.begin(), cand.begin() + k, cand.end()); pick = rand() % k; }
    int sx = cand[pick].second.first, sy = cand[pick].second.second; vector<f> er(B * B, 0); vector<uint8_t> keep(B * B, 0);
    for (int v = 0; v < B; v++) for (int u = 0; u < B; u++) { int i = ((Y + v) % N) * N + (X + u) % N; if (!fil[i]) { er[v * B + u] = 0; continue; } f e = 0; for (int c = 0; c < 3; c++) { f d = (f)out.d[i * 3 + c] - src.d[((sy + v) * src.w + sx + u) * 3 + c]; e += d * d; } er[v * B + u] = e + 1; }
    auto cut = [&](bool vert, bool farSide) { // seam through strip of width O
      vector<f> c(B * O); vector<int> pr(B * O); auto E = [&](int l, int k) { int s = farSide ? B - O + k : k; return vert ? er[l * B + s] : er[s * B + l]; };
      for (int l = 0; l < B; l++) for (int k = 0; k < O; k++) { f b = 0; int bi2 = k; if (l) { b = 1e30f; for (int q = -1; q <= 1; q++) if (k + q >= 0 && k + q < O && c[(l - 1) * O + k + q] < b) { b = c[(l - 1) * O + k + q]; bi2 = k + q; } } c[l * O + k] = b + E(l, k); pr[l * O + k] = bi2; }
      int k = 0; for (int q = 1; q < O; q++) if (c[(B - 1) * O + q] < c[(B - 1) * O + k]) k = q;
      for (int l = B - 1; l >= 0; l--) { for (int q = 0; q < O; q++) { bool old = farSide ? q > k : q < k; int s = farSide ? B - O + q : q; if (old) keep[vert ? l * B + s : s * B + l] = 1; } k = pr[l * O + k]; } };
    if (bj > 0) cut(true, false); if (bi > 0) cut(false, false); if (bj == n - 1 && n > 1) cut(true, true); if (bi == n - 1 && n > 1) cut(false, true);
    for (int v = 0; v < B; v++) for (int u = 0; u < B; u++) { int i = ((Y + v) % N) * N + (X + u) % N; if (fil[i] && keep[v * B + u]) continue; memcpy(&out.d[i * 3], &src.d[((sy + v) * src.w + sx + u) * 3], 3); fil[i] = 1; }
  }
  return out;
}
enum { GRASS, DIRT, FLAG, CLIFF, IVORY, SAND, SKY, CLOUD, NT };
static Img T[NT];
static inline V3 tex(int id, f u, f v) { const Img &m = T[id]; int x = (int)floorf(u) % m.w, y = (int)floorf(v) % m.h; if (x < 0) x += m.w; if (y < 0) y += m.h; const uint8_t *p = &m.d[(y * m.w + x) * 3]; return {p[0] / 255.f, p[1] / 255.f, p[2] / 255.f}; }
static inline f lum(V3 c) { return c.x * .299f + c.y * .587f + c.z * .114f; }
struct Ramp { vector<pair<f, V3>> s; V3 at(f t) const { if (t <= s[0].first) return s[0].second; for (size_t i = 1; i < s.size(); i++) if (t <= s[i].first) return mix(s[i - 1].second, s[i].second, (t - s[i - 1].first) / (s[i].first - s[i - 1].first)); return s.back().second; } };
static V3 hex(uint32_t c) { return {((c >> 16) & 255) / 255.f, ((c >> 8) & 255) / 255.f, (c & 255) / 255.f}; }

enum Mat { M_GEN = 0, M_GRASS = 1, M_DIRT = 2, M_STONE = 3, M_IVORY = 4, M_SAND = 5, M_WOOD = 6, M_MARBLE = 7, M_WATER = 8, M_VOID = 9, M_CARPET = 10, M_GOLD = 11 };
struct Sf { V3 c; int m; f em; };
struct Obj { V3 lo, hi; function<f(V3)> d; function<Sf(V3, V3, f)> mat; bool solid; };
static f chainD(const vector<V3> &p, const vector<f> &r, V3 q, f *ax = nullptr) { f b = 1e9; for (size_t i = 0; i + 1 < p.size(); i++) { V3 ab = p[i + 1] - p[i], aq = q - p[i]; f t = cl(dot(aq, ab) / dot(ab, ab)); f d = len(aq - ab * t) - mix(r[i], r[i + 1], t); if (d < b) { b = d; if (ax) *ax = i + t; } } return b; }

struct Area {
  string name; int W, H, D; V3 L; int seed; int shadowLen = 520;
  function<f(f, f)> hf; // height (< -500 = void)
  function<Sf(f, f, f)> top; // x,y,z
  function<Sf(f, f, f, f)> wall; // x,y,z,topZ
  vector<Obj> objs; vector<f> h, hb1, hb2; f wallNoise = 1; int ncol = 96;
  f Hh(int x, int y) const { x = x < 0 ? 0 : x >= W ? W - 1 : x; y = y < 0 ? 0 : y >= D ? D - 1 : y; return h[y * W + x]; }
};
static const f ZMIN = -158, ZMAX = 350;
static vector<f> blur(const vector<f> &s, int W, int D, int r) { vector<f> a(s.size()), b(s.size()); for (int y = 0; y < D; y++) { double c = 0; for (int x = -r; x <= r; x++) c += max(-60.f, s[y * W + min(max(x, 0), W - 1)]); for (int x = 0; x < W; x++) { a[y * W + x] = c / (2 * r + 1); c += max(-60.f, s[y * W + min(x + r + 1, W - 1)]) - max(-60.f, s[y * W + max(x - r, 0)]); } } for (int x = 0; x < W; x++) { double c = 0; for (int y = -r; y <= r; y++) c += a[min(max(y, 0), D - 1) * W + x]; for (int y = 0; y < D; y++) { b[y * W + x] = c / (2 * r + 1); c += a[min(y + r + 1, D - 1) * W + x] - a[max(y - r, 0) * W + x]; } } return b; }
static void par(int n, function<void(int)> fn) { int nt = 2; vector<thread> t; for (int k = 0; k < nt; k++) t.emplace_back([=] { for (int i = k; i < n; i += nt) fn(i); }); for (auto &q : t) q.join(); }

struct RGBq { vector<V3> pal; vector<uint8_t> lut; };
static V3 oklab(V3 c) { c = {powf(c.x, 2.2f), powf(c.y, 2.2f), powf(c.z, 2.2f)}; f l = cbrtf(.4122f * c.x + .5363f * c.y + .0514f * c.z), m = cbrtf(.2119f * c.x + .6807f * c.y + .1074f * c.z), s = cbrtf(.0883f * c.x + .2817f * c.y + .63f * c.z); return {.2105f * l + .7936f * m - .0041f * s, 1.978f * l - 2.4286f * m + .4506f * s, .0259f * l + .7828f * m - .8087f * s}; }
static RGBq quantise(const vector<V3> &px, int k, int seed) { RGBq q; srand(seed); vector<pair<V3, V3>> s; for (int i = 0; i < 36000; i++) { V3 c = px[(size_t)((((uint64_t)rand() << 15) ^ rand()) % px.size())]; if (c.x < 0) continue; s.push_back({oklab(c), c}); } sort(s.begin(), s.end(), [](auto &a, auto &b) { return a.first.x < b.first.x; }); vector<V3> cL(k), cC(k); for (int i = 0; i < k; i++) { cL[i] = s[(i * 2 + 1) * s.size() / (2 * k)].first; cC[i] = s[(i * 2 + 1) * s.size() / (2 * k)].second; }
  auto ds = [](V3 a, V3 b) { V3 d = a - b; return d.x * d.x + 2.2f * d.y * d.y + 2.2f * d.z * d.z; };
  for (int it = 0; it < 12; it++) { vector<V3> aL(k, V3{0, 0, 0}), aC(k, V3{0, 0, 0}); vector<int> n(k, 0); for (auto &p : s) { int b = 0; f bd = 1e9; for (int i = 0; i < k; i++) { f d = ds(p.first, cL[i]); if (d < bd) { bd = d; b = i; } } aL[b] = aL[b] + p.first; aC[b] = aC[b] + p.second; n[b]++; } for (int i = 0; i < k; i++) if (n[i]) { cL[i] = aL[i] * (1.f / n[i]); cC[i] = aC[i] * (1.f / n[i]); } else { auto &p = s[rand() % s.size()]; cL[i] = p.first; cC[i] = p.second; } }
  q.pal = cC; q.lut.resize(64 * 64 * 64); par(64, [&](int r) { for (int g = 0; g < 64; g++) for (int b = 0; b < 64; b++) { V3 l = oklab({(r + .5f) / 64, (g + .5f) / 64, (b + .5f) / 64}); int bi = 0; f bd = 1e9; for (int i = 0; i < k; i++) { f d = ds(l, cL[i]); if (d < bd) { bd = d; bi = i; } } q.lut[(r * 64 + g) * 64 + b] = bi; } }); return q; }

static void bake(Area &A, const string &out) {
  int W = A.W, H = A.H, D = A.D; A.h.resize(W * D); par(D, [&](int y) { for (int x = 0; x < W; x++) A.h[y * W + x] = A.hf(x, y); });
  A.hb1 = blur(A.h, W, D, 7); A.hb2 = blur(A.h, W, D, 22);
  size_t N = (size_t)W * H; vector<f> Z(N, -1000), GY(N, -1000); vector<uint8_t> K(N, 0); vector<f> TZ(N, 0); vector<int16_t> OB(N, -1); vector<V3> NM(N, V3{0, 0, 1});
  par(W, [&](int x) { int lim = H; for (int y = D - 1; y >= 0; y--) { f h = A.Hh(x, y); f hsn = y + 1 < D ? A.Hh(x, y + 1) : h; if (h < -500) continue; if (h > hsn + 1.6f) { int r0 = (int)roundf(y + 1 - h), r1 = (int)roundf(y + 1 - max(hsn, ZMIN)); for (int r = min(lim, r1) - 1; r >= max(r0, 0); r--) { size_t i = (size_t)r * W + x; Z[i] = y + 1 - r; GY[i] = y + 1; K[i] = 2; TZ[i] = h; } lim = min(lim, max(r0, 0)); } int r = (int)roundf(y - h); while (lim > r && lim > 0) { lim--; size_t i = (size_t)lim * W + x; Z[i] = h; GY[i] = y; K[i] = 1; } } });
  // SDF colossi
  par(A.objs.size(), [&](int oi) { Obj &o = A.objs[oi]; int x0 = max(0, (int)o.lo.x - 2), x1 = min(W - 1, (int)o.hi.x + 2), r0 = max(0, (int)(o.lo.y - o.hi.z) - 2), r1 = min(H - 1, (int)(o.hi.y - o.lo.z) + 2); for (int r = r0; r <= r1; r++) for (int x = x0; x <= x1; x++) { f z = min(o.hi.z, o.hi.y - r) + 1, zl = max(o.lo.z, o.lo.y - r) - 1; for (int it = 0; it < 110 && z > zl; it++) { f d = o.d({(f)x, r + z, z}); if (d < .35f) { size_t i = (size_t)r * W + x; if (z > Z[i]) { V3 p{(f)x, r + z, z}; f e = 1.1f; V3 n = norm({o.d({p.x + e, p.y, p.z}) - o.d({p.x - e, p.y, p.z}), o.d({p.x, p.y + e, p.z}) - o.d({p.x, p.y - e, p.z}), o.d({p.x, p.y, p.z + e}) - o.d({p.x, p.y, p.z - e})}); Z[i] = z; GY[i] = r + z; K[i] = 3; OB[i] = oi; NM[i] = n; } break; } z -= max(.3f, d * .55f); } } });
  vector<V3> C(N, V3{-1, 0, 0}); vector<f> AO(N, 1), SUN(N, 1), EM(N, 0); vector<uint8_t> M(N, M_VOID);
  par(H, [&](int r) { for (int x = 0; x < W; x++) { size_t i = (size_t)r * W + x; if (!K[i]) continue; f z = Z[i], y = GY[i]; Sf s; V3 n{0, 0, 1}; f ao = 1; int gy = min(max((int)y, 0), D - 1);
      if (K[i] == 1) { s = A.top(x, y, z); f dx = (A.Hh(x + 4, gy) - A.Hh(x - 4, gy)) / 8, dy = (A.Hh(x, gy + 4) - A.Hh(x, gy - 4)) / 8; dx = cl(dx, -1, 1); dy = cl(dy, -1, 1); n = norm({-dx, -dy, 1}); f o1 = max(0.f, A.hb1[gy * W + x] - z), o2 = max(0.f, A.hb2[gy * W + x] - z); ao = cl(1 - o1 * .035f - o2 * .016f, .35f, 1); }
      else if (K[i] == 2) { s = A.wall(x, y, z, TZ[i]); int g2 = min(gy + 2, D - 1); f dx = A.hb1[g2 * W + min(x + 6, W - 1)] - A.hb1[g2 * W + max(x - 6, 0)], dy = A.hb1[min(g2 + 6, D - 1) * W + x] - A.hb1[max(g2 - 6, 0) * W + x]; V3 q = norm({-dx, max(2.f, -dy), 0}); n = norm({q.x, q.y, .28f}); f base = A.Hh(x, min(gy + 3, D - 1)); f dz = z - max(base, ZMIN); ao = base < -500 ? cl(1.05f + z / 190.f, .3f, 1) : cl(.58f + dz * .022f, .4f, 1); }
      else { Obj &o = A.objs[OB[i]]; n = NM[i]; V3 p{(f)x, y, z}; s = o.mat(p, n, r); f a = 0; for (int k = 1; k <= 3; k++) { f t = k * 5.f; a += cl(o.d(p + n * t) / t); } ao = cl(.25f + a / 3 * .78f, .25f, 1); f gh = A.Hh(x, gy); if (gh > -500) ao *= cl(.55f + (z - gh) * .02f, .5f, 1); }
      // contact darkening near colossi
      if (K[i] != 3) for (auto &o : A.objs) if (x > o.lo.x - 22 && x < o.hi.x + 22 && y > o.lo.y - 22 && y < o.hi.y + 22 && z > o.lo.z - 5 && z < o.hi.z + 22) { f d = o.d({(f)x, y, z + 3}); ao *= cl(.45f + d * .03f, .4f, 1); }
      // sun visibility
      f sun = 1; { V3 p = V3{(f)x, y, z} + n * 1.6f; if (dot(n, A.L) < -.05f) sun = 0; else { for (f t = 3; t < A.shadowLen; t += (t < 60 ? 2.f : 4.f)) { V3 q = p + A.L * t; if (q.z > 200) break; if (A.Hh((int)q.x, (int)q.y) > q.z) { sun = 0; break; } } if (sun > 0) for (auto &o : A.objs) { V3 lo = o.lo - V3{6, 6, 6}, hi = o.hi + V3{6, 6, 6}; f t0 = 1, t1 = 900; auto sl = [&](f a, f l, f h, f d) { if (fabsf(d) < 1e-5f) { if (a < l || a > h) t1 = -1; return; } f u = (l - a) / d, v = (h - a) / d; if (u > v) swap(u, v); t0 = max(t0, u); t1 = min(t1, v); }; sl(p.x, lo.x, hi.x, A.L.x); sl(p.y, lo.y, hi.y, A.L.y); sl(p.z, lo.z, hi.z, A.L.z); if (t0 >= t1) continue; f t = max(t0, 4.f); for (int it = 0; it < 60 && t < t1; it++) { f d = o.d(p + A.L * t); if (d < .3f) { sun = 0; break; } sun = min(sun, cl(d * 26 / (t + 30))); t += max(1.2f, d * .7f); } if (sun <= 0) break; } } }
      C[i] = s.c; M[i] = s.m; EM[i] = s.em; NM[i] = n; AO[i] = ao; SUN[i] = sun; if (s.m == M_WATER) AO[i] = cl(s.em); } });
  // edge highlight / outline
  vector<V3> C2 = C; par(H, [&](int r) { for (int x = 0; x < W; x++) { size_t i = (size_t)r * W + x; if (!K[i] || M[i] == M_WATER) continue; f y = GY[i]; auto dy = [&](int dx, int dr) { int X = x + dx, R = r + dr; if (X < 0 || R < 0 || X >= W || R >= H) return 0.f; size_t j = (size_t)R * W + X; return K[j] ? y - GY[j] : 200.f; }; f m = 1; f up = dy(0, -1), lf = dy(-1, 0), rt = dy(1, 0), dn = dy(0, 1); if (up > 7) m = 1.3f; else if (dy(0, -2) > 7) m = 1.14f; if (lf > 7) m = K[i] == 3 ? 1.12f : .86f; if (rt > 7) m = min(m, .58f); if (dn > 7) m = .55f; if (up < -9 || lf < -9 || rt < -9) m *= .7f; C2[i] = C[i] * m; } });
  C.swap(C2); RGBq q = quantise(C, A.ncol, 7);
  Img al, nr, ax, pv; al.w = nr.w = ax.w = pv.w = W; al.h = nr.h = ax.h = pv.h = H; al.d.assign(N * 3, 0); nr.d.assign(N * 3, 0); ax.d.assign(N * 3, 0); pv.d.assign(N * 3, 0);
  for (size_t i = 0; i < N; i++) { if (!K[i]) { ax.d[i * 3 + 2] = M_VOID * 16; nr.d[i * 3] = nr.d[i * 3 + 1] = 128; continue; } V3 c{cl(C[i].x), cl(C[i].y), cl(C[i].z)}; V3 p = q.pal[q.lut[(min(63, (int)(c.x * 64)) * 64 + min(63, (int)(c.y * 64))) * 64 + min(63, (int)(c.z * 64))]]; if (M[i] == M_WATER) p = {.05f, .1f, .25f}; al.d[i * 3] = p.x * 255; al.d[i * 3 + 1] = p.y * 255; al.d[i * 3 + 2] = p.z * 255; V3 n = NM[i]; auto qn = [](f v) { return (uint8_t)cl(roundf(v * 12) * 10 + 128, 0, 255); }; nr.d[i * 3] = qn(n.x); nr.d[i * 3 + 1] = qn(n.y); nr.d[i * 3 + 2] = (uint8_t)cl(roundf((Z[i] - ZMIN - 2) / 2), 0, 255); ax.d[i * 3] = (uint8_t)(roundf(SUN[i] * 7) * 36); ax.d[i * 3 + 1] = (uint8_t)(roundf(AO[i] * 15) * 17); ax.d[i * 3 + 2] = M[i] * 16 + (M[i] == M_WATER ? 0 : (int)(cl(EM[i]) * 15)); f li = .5f * AO[i] + .75f * max(0.f, dot(n, A.L)) * SUN[i]; for (int k = 0; k < 3; k++) { f v = (&p.x)[k] * (li * (k == 0 ? 1.f : k == 1 ? .95f : 1.1f)) + EM[i] * (&p.x)[k]; pv.d[i * 3 + k] = cl(v) * 255; } }
  // collision / ground map
  int cw = W / 4, ch = D / 4; Img cm; cm.w = cw; cm.h = ch; cm.d.assign(cw * ch * 3, 0); par(ch, [&](int cy) { for (int cx = 0; cx < cw; cx++) { int x = cx * 4 + 2, y = cy * 4 + 2; f h = A.Hh(x, y); size_t o = (cy * cw + cx) * 3; if (h < -500) { cm.d[o + 1] = M_VOID * 16; continue; } bool w = true; for (int k = 0; k < 4; k++) { f h2 = A.Hh(x + (k == 0) * 4 - (k == 1) * 4, y + (k == 2) * 4 - (k == 3) * 4); if (h2 < -500 || h2 > h + 6.5f) w = false; } for (auto &ob : A.objs) if (ob.solid && x > ob.lo.x - 8 && x < ob.hi.x + 8 && y > ob.lo.y - 8 && y < ob.hi.y + 8) for (f z : {4.f, 14.f, 26.f}) if (ob.d({(f)x, (f)y, h + z}) < 5) w = false; Sf s = A.top(x, y, h); f sun = 1; V3 p{(f)x, (f)y, h + 14}; for (f t = 3; t < A.shadowLen && sun > 0; t += 5) { V3 q2 = p + A.L * t; if (q2.z > 200) break; if (A.Hh((int)q2.x, (int)q2.y) > q2.z) sun = 0; } if (sun > 0) for (auto &ob : A.objs) { f t = 4; for (int it = 0; it < 50 && t < 700; it++) { V3 q2 = p + A.L * t; f bx = max(max(ob.lo.x - q2.x, q2.x - ob.hi.x), max(max(ob.lo.y - q2.y, q2.y - ob.hi.y), max(ob.lo.z - q2.z, q2.z - ob.hi.z))); f d = bx > 8 ? bx : ob.d(q2); if (d < .5f) { sun = 0; break; } t += max(2.f, d * .8f); } if (sun <= 0) break; } cm.d[o] = (uint8_t)cl((h - ZMIN) / 2, 0, 255); cm.d[o + 1] = s.m * 16 + (w ? 1 : 0); cm.d[o + 2] = sun * 255; } });
  savePPM(out + A.name + "_alb.ppm", al); savePPM(out + A.name + "_nrm.ppm", nr); savePPM(out + A.name + "_aux.ppm", ax); savePPM(out + A.name + "_col.ppm", cm); savePPM(out + A.name + "_prev.ppm", pv); printf("%s baked %dx%d objs=%zu\n", A.name.c_str(), W, H, A.objs.size()); fflush(stdout);
}
#include "areas.inc"
int main(int argc, char **argv) {
  string td = "/tmp/bk/", od = "/tmp/bk/out/"; const char *nm[NT] = {"grass", "dirt", "flag", "cliff", "ivory", "sand", "sky", "cloud"}; int B[NT] = {64, 64, 72, 88, 72, 80, 110, 104}, O[NT] = {20, 20, 24, 28, 24, 30, 38, 36}, nb[NT] = {11, 10, 11, 9, 11, 10, 9, 9};
  for (int i = 0; i < NT; i++) { string c = td + nm[i] + ".q"; FILE *fp = fopen(c.c_str(), "rb"); if (fp) { fclose(fp); T[i] = loadRaw(c); } else { Img s = loadRaw(td + nm[i] + ".raw"); T[i] = quilt(s, B[i], O[i], nb[i], 11 + i); saveRaw(c, T[i]); savePPM(od + "q_" + nm[i] + ".ppm", T[i]); printf("quilt %s %d\n", nm[i], T[i].w); fflush(stdout); } }
  for (int i = 1; i < argc; i++) { Area a = string(argv[i]) == "palm" ? areaPalm() : string(argv[i]) == "ribs" ? areaRibs() : string(argv[i]) == "sea" ? areaSea() : string(argv[i]) == "cliff" ? areaCliff() : areaTemple(); bake(a, od); }
}
