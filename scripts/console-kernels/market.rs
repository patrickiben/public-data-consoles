//! Directed market network for the aligned daily-return matrix.
//! The host provides the same elementary functions as the browser fallback.

const MAX_ASSETS: usize = 51;
const WINDOW: usize = 252;
const LAGS: usize = 4;
const DRAWS: usize = 160;
// Index floor(0.95 * 160) in ascending order is the eighth largest value.
const TAIL: usize = 8;

#[cfg(target_arch = "wasm32")]
#[link(wasm_import_module = "env")]
extern "C" {
    #[link_name = "log"]
    fn browser_log(x: f64) -> f64;
    #[link_name = "sqrt"]
    fn browser_sqrt(x: f64) -> f64;
}

#[cfg(not(target_arch = "wasm32"))]
extern crate std;

#[inline(always)]
fn strength(cov: f64, ss: f64) -> f64 {
    // SAFETY: the imports are the built-in, synchronous, unary Math functions.
    #[cfg(target_arch = "wasm32")]
    let denom = unsafe { browser_sqrt(ss) };
    #[cfg(not(target_arch = "wasm32"))]
    let denom = ss.sqrt();
    if denom <= 0.0 {
        return 0.0;
    }
    let r = (cov / denom).clamp(-0.999, 0.999);
    let odds = (1.0 + r) / (1.0 - r);
    #[cfg(target_arch = "wasm32")]
    let z = unsafe { browser_log(odds) };
    #[cfg(not(target_arch = "wasm32"))]
    let z = odds.ln();
    0.5 * z.abs()
}

// Center each lagged row just once per draw. Do not normalize each vector
// separately: the reference multiplies its sums of squares before sqrt.
#[inline]
fn center(src: &[f64], dst: &mut [f64]) -> f64 {
    let mut sum = 0.0;
    for &v in src {
        sum += v;
    }
    let mean = sum / src.len() as f64;
    let mut ss = 0.0;
    for (&v, d) in src.iter().zip(dst) {
        let x = v - mean;
        *d = x;
        ss += x * x;
    }
    ss
}

#[inline(always)]
fn dot(a: &[f64], b: &[f64]) -> f64 {
    let mut xy = 0.0;
    for (&x, &y) in a.iter().zip(b) {
        xy += x * y;
    }
    xy
}

#[inline]
fn retain_tail(tail: &mut [f64], v: f64) {
    if v <= tail[TAIL - 1] {
        return;
    }
    let mut pos = TAIL - 1;
    while pos > 0 && v > tail[pos - 1] {
        tail[pos] = tail[pos - 1];
        pos -= 1;
    }
    tail[pos] = v;
}

// JS multiplies and adds in binary64 before ToInt32 and the bit mask.
// The product fits u64. A wrapping integer LCG would change the draws.
#[inline]
fn rotation(seed: &mut f64, n: usize) -> usize {
    *seed = ((*seed * 1_103_515_245.0 + 12_345.0) as u64 & 0x7fff_ffff) as f64;
    LAGS + (*seed / 2_147_483_647.0 * (n - 2 * LAGS) as f64) as usize
}

// On entry the first count*n doubles are returns in instrument-major order.
// On success overwrite from offset zero with row-major D, A, gates, peak lag,
// then NET, TO, FROM, the aggregate ratio and the final generator seed.
// Missing peak lags are zero sentinels and never enter a browser result.
fn calculate(buf: &mut [f64], count: usize, n: usize) -> bool {
    if !(2..=MAX_ASSETS).contains(&count) || !(3 * LAGS..=WINDOW).contains(&n) {
        return false;
    }
    let cells = count * count;
    let size = count * n;
    let out_len = 4 * cells + 3 * count + 2;
    let needed = 4 * size + out_len + (2 + TAIL) * cells;
    if buf.len() < needed {
        return false;
    }
    let (input, work) = buf.split_at_mut(size);
    // Reject malformed or numerically unsafe inputs for this return domain.
    if input.iter().any(|v| !v.is_finite() || v.abs() > 1.0e50) {
        return false;
    }
    let (out, work) = work.split_at_mut(out_len);
    out.fill(0.0);
    let (d, out) = out.split_at_mut(cells);
    let (a, out) = out.split_at_mut(cells);
    let (gates, out) = out.split_at_mut(cells);
    let (lag, out) = out.split_at_mut(cells);
    let (net, out) = out.split_at_mut(count);
    let (to, out) = out.split_at_mut(count);
    let (from, summary) = out.split_at_mut(count);
    let (rotated, work) = work.split_at_mut(size);
    let (left, work) = work.split_at_mut(size);
    let (right, work) = work.split_at_mut(size);
    let (peak, work) = work.split_at_mut(cells);
    let (draw, work) = work.split_at_mut(cells);
    let tails = &mut work[..TAIL * cells];
    tails.fill(0.0);
    peak.fill(-1.0);
    let mut lead_ss = [0.0; MAX_ASSETS];
    let mut follow_ss = [0.0; MAX_ASSETS];
    let mut seed = 20_260_616.0;

    for b in 0..=DRAWS {
        let data: &[f64] = if b == 0 {
            input
        } else {
            for (src, dst) in input.chunks_exact(n).zip(rotated.chunks_exact_mut(n)) {
                let shift = rotation(&mut seed, n);
                dst[..n - shift].copy_from_slice(&src[shift..]);
                dst[n - shift..].copy_from_slice(&src[..shift]);
            }
            rotated
        };
        draw.fill(0.0);
        let peaks = b == 0 && n >= 20;
        let max_lag = if peaks { 8 } else { LAGS };
        for k in 1..=max_lag {
            let m = n - k;
            for (i, row) in data.chunks_exact(n).enumerate() {
                let start = i * m;
                lead_ss[i] = center(&row[..m], &mut left[start..start + m]);
                follow_ss[i] = center(&row[k..], &mut right[start..start + m]);
            }
            for i in 0..count {
                let x = &left[i * m..(i + 1) * m];
                // Four independent target rows reuse the same lead series.
                // Each covariance still accumulates in chronological order.
                for j in (0..count).step_by(4) {
                    let width = 4.min(count - j);
                    let mut sums = [0.0; 4];
                    if width == 4 {
                        let (a, rest) = right[j*m..(j+4)*m].split_at(m);
                        let (b, rest) = rest.split_at(m);
                        let (c, d) = rest.split_at(m);
                        for t in 0..m {
                            let kx = x[t];
                            sums[0] += kx * a[t];
                            sums[1] += kx * b[t];
                            sums[2] += kx * c[t];
                            sums[3] += kx * d[t];
                        }
                    } else {
                        for (p, s) in sums[..width].iter_mut().enumerate() {
                            *s = dot(x, &right[(j+p)*m..(j+p+1)*m]);
                        }
                    }
                    for (p, &sum) in sums[..width].iter().enumerate() {
                        let target = j+p;
                        if target == i { continue; }
                        let z = strength(sum, lead_ss[i] * follow_ss[target]);
                        let pos = i * count + target;
                        if k <= LAGS { draw[pos] += z; }
                        if peaks && z > peak[pos] {
                            peak[pos] = z;
                            lag[pos] = k as f64;
                        }
                    }
                }
            }
        }
        for z in draw.iter_mut() {
            *z /= LAGS as f64;
        }
        if b == 0 {
            d.copy_from_slice(draw);
        } else {
            // |Dij - Dji| is the same for the two orientations.
            for i in 0..count {
                for j in i + 1..count {
                    let pos = i * count + j;
                    let diff = (draw[pos] - draw[j * count + i]).abs();
                    retain_tail(&mut tails[pos * TAIL..(pos + 1) * TAIL], diff);
                }
            }
        }
    }

    let (mut sum_a, mut sum_d) = (0.0, 0.0);
    for i in 0..count {
        for j in 0..count {
            if i == j {
                continue;
            }
            let pos = i * count + j;
            let rev = j * count + i;
            a[pos] = d[pos] - d[rev];
            gates[pos] = tails[(pos.min(rev) + 1) * TAIL - 1];
            net[i] += a[pos];
            to[i] += d[pos];
            from[i] += d[rev];
            sum_a += a[pos].abs();
            sum_d += d[pos];
        }
    }
    summary[0] = if sum_d > 0.0 { sum_a / sum_d } else { 0.0 };
    summary[1] = seed;
    buf.copy_within(size..size + out_len, 0);
    true
}

#[cfg(target_arch = "wasm32")]
#[no_mangle]
pub extern "C" fn market_network(count: usize, n: usize) -> i32 {
    i32::from(calculate(crate::scratch(), count, n))
}
#[cfg(all(test, not(target_arch = "wasm32")))]
#[path = "market_tests.rs"] mod tests;

// The spillover bootstrap fits the same model with many different rows.
// Keep the accumulation order for each output, including the explicit
// residual pass. Forming the covariance by subtraction loses precision.
#[inline(always)]
fn accumulate(dst: &mut [f64], scale: f64, src: &[f64]) {
    let n = dst.len();
    let src = &src[..n];
    let mut j = 0;
    while j + 4 <= n {
        dst[j] += scale * src[j];
        dst[j + 1] += scale * src[j + 1];
        dst[j + 2] += scale * src[j + 2];
        dst[j + 3] += scale * src[j + 3];
        j += 4;
    }
    while j < n {
        dst[j] += scale * src[j];
        j += 1;
    }
}

fn fit_var(buffer: &mut [f64], t: usize, n: usize) -> bool {
    if !(1..=MAX_ASSETS).contains(&n) || t < 2 || t > buffer.len() / n {
        return false;
    }
    let cells = n*n;
    let size = t*n;
    if buffer.len() - size < 5*cells { return false; }
    let (x, work) = buffer.split_at_mut(size);
    if x.iter().any(|v| !v.is_finite() || v.abs() > 1.0e30) { return false; }
    let workspace = &mut work[..5*cells];
    workspace.fill(0.0);
    let (phi, w) = workspace.split_at_mut(cells);
    let (sig, w) = w.split_at_mut(cells);
    let (cross, aug) = w.split_at_mut(cells);
    let stride = 2*n;
    for (prev, next) in x.chunks_exact(n).zip(x[n..].chunks_exact(n)) {
        for (a, (g, m)) in aug.chunks_exact_mut(stride).zip(cross.chunks_exact_mut(n)).enumerate() {
            accumulate(&mut g[a..n], prev[a], &prev[a..]);
            accumulate(m, prev[a], next);
        }
    }
    let mut trace = 0.;
    for i in 0..n {
        trace += aug[i*stride+i];
        for j in 0..i { aug[i*stride+j] = aug[j*stride+i]; }
    }
    let ridge = 0.05*trace/n as f64;
    for i in 0..n {
        aug[i*stride+i] += if ridge == 0. { 1e-6 } else { ridge };
        aug[i*stride+i+n] = 1.;
    }
    // Gauss-Jordan elimination, strict comparison keeps the first tied pivot.
    for c in 0..n {
        let mut p = c;
        for row in c+1..n {
            if aug[row*stride+c].abs() > aug[p*stride+c].abs() { p=row; }
        }
        let d = aug[p*stride+c];
        if !d.is_finite() || d.abs()<1e-12 { return false; }
        for j in 0..stride {
            aug.swap(c*stride+j,p*stride+j);
            aug[c*stride+j] /= d;
        }
        for r in 0..n {
            if r==c { continue; }
            let f = aug[r*stride+c];
            for j in 0..stride { aug[r*stride+j] -= f*aug[c*stride+j]; }
        }
    }
    let mut temp = [0.; MAX_ASSETS];
    for a in 0..n {
        temp[..n].fill(0.);
        for j in 0..n {
            let mult = aug[a*stride+n+j];
            if mult!=0. { accumulate(&mut temp[..n],mult,&cross[j*n..j*n+n]); }
        }
        for i in 0..n { phi[i*n+a] = temp[i]; }
    }
    for (prev, next) in x.chunks_exact(n).zip(x[n..].chunks_exact(n)) {
        for (i, p) in phi.chunks_exact(n).enumerate() {
            temp[i] = next[i] - dot(p,prev);
        }
        for (a,row) in sig.chunks_exact_mut(n).enumerate() {
            accumulate(&mut row[a..],temp[a],&temp[a..n]);
        }
    }
    let df = (t-2).max(1) as f64;
    for i in 0..n {
        for j in i..n {
            sig[i*n+j] /= df;
            sig[j*n+i] = sig[i*n+j];
        }
    }
    if !phi.iter().chain(sig.iter()).all(|v|v.is_finite()) { return false; }
    buffer.copy_within(size..size+2*cells,0);
    true
}

#[cfg(target_arch = "wasm32")]
#[no_mangle]
pub extern "C" fn market_var(t: usize, n: usize) -> i32 {
    i32::from(fit_var(crate::scratch(),t,n))
}

#[test]
fn var_orientation_bounds_and_reuse() {
    // Two orthogonal lag rows give G = I and X'Y = [[0,1],[2,3]].
    let mut b = [9.0;26];
    b[..6].copy_from_slice(&[1.,0.,0.,1.,2.,3.]);
    assert!(!fit_var(&mut b[..25],3,2));
    assert!(!fit_var(&mut b,usize::MAX,2));
    assert!(!fit_var(&mut b,3,0));
    assert!(!fit_var(&mut b,3,52));
    assert!(!fit_var(&mut b,1,1));
    assert!(fit_var(&mut b,3,2));
    let q=1./1.05;
    let (a,c,d)=(2.-2.*q,1.-q,3.-3.*q);
    assert_eq!(b[..8],[0.,2.*q,q,3.*q,a*a,a*d,d*a,c*c+d*d]);
    b[..6].fill(0.);
    assert!(fit_var(&mut b,3,2));
    assert_eq!(b[..8],[0.;8]);
    b[0]=f64::NAN;
    assert!(!fit_var(&mut b,3,2));
    b[0]=f64::INFINITY;
    assert!(!fit_var(&mut b,3,2));
}

// Market fragility. Reuse the exact residuals and the sample variance within
// each window. Rolling updates of these sums would change floating-point order.
const FRAG_TREND: usize = 60;
const FRAG_SCALES: [usize; 7] = [8, 11, 15, 21, 29, 41, 57];

#[inline(always)]
fn frag_sqrt(x: f64) -> f64 {
    #[cfg(target_arch = "wasm32")]
    // SAFETY: the host binds this import to the synchronous built-in Math.sqrt.
    unsafe { browser_sqrt(x) }
    #[cfg(not(target_arch = "wasm32"))]
    x.sqrt()
}

#[inline(always)]
fn frag_log(x: f64) -> f64 {
    #[cfg(target_arch = "wasm32")]
    // SAFETY: the host binds this import to the synchronous built-in Math.log.
    unsafe { browser_log(x) }
    #[cfg(not(target_arch = "wasm32"))]
    x.ln()
}

// Least-squares line on x=0..n-1. These integer moments are exact for n<=60.
#[inline]
fn frag_line(y: &[f64], sign: f64) -> (f64, f64) {
    let n = y.len() as f64;
    let sx = n * (n - 1.0) / 2.0;
    let sxx = sx * (2.0 * n - 1.0) / 3.0;
    let mut sy = 0.0;
    let mut sxy = 0.0;
    for (i, &v) in y.iter().enumerate() {
        let value = sign * v;
        sy += value;
        sxy += i as f64 * value;
    }
    let b = (n * sxy - sx * sy) / (n * sxx - sx * sx);
    ((sy - b * sx) / n, b)
}

fn frag_dfa(centered: &[f64; WINDOW], log_scales: &[f64; 7]) -> f64 {
    let mut path = [0.0; WINDOW];
    let mut level = 0.0;
    for (v, &x) in path.iter_mut().zip(centered) {
        level += x;
        *v = level;
    }
    let (mut sx, mut sy, mut sxx, mut sxy) = (0.0, 0.0, 0.0, 0.0);
    for (&scale, &x) in FRAG_SCALES.iter().zip(log_scales) {
        let mut ss = 0.0;
        // As in the original, discard only the trailing incomplete segment.
        for seg in path.chunks_exact(scale) {
            let (a, b) = frag_line(seg, 1.0);
            for (k, &v) in seg.iter().enumerate() {
                let r = v - (a + b * k as f64);
                ss += r * r;
            }
        }
        let count = WINDOW / scale * scale;
        let y = frag_log(frag_sqrt(ss / count as f64));
        sx += x;
        sy += y;
        sxx += x * x;
        sxy += x * y;
    }
    let n = FRAG_SCALES.len() as f64;
    (n * sxy - sx * sy) / (n * sxx - sx * sx)
}

fn frag_trend(src: &[f64], dst: &mut [f64], sign: f64) {
    dst[..src.len().min(FRAG_TREND)].fill(0.0);
    let (mut sum, mut squares) = (0.0, 0.0);
    for (i, slot) in dst.iter_mut().enumerate().skip(FRAG_TREND) {
        // The first fitted slope ends at index 60 and uses indices 1..=60.
        let v = frag_line(&src[i + 1 - FRAG_TREND..=i], sign).1;
        sum += v;
        squares += v * v;
        let count = i + 1 - FRAG_TREND;
        *slot = if count <= 2 {
            v
        } else {
            let m = sum / count as f64;
            (v - m) / frag_sqrt((squares / count as f64 - m * m).max(1e-12))
        };
    }
}

// Keep the input in the first n slots. Then write seven level arrays and
// seven trend arrays, each n-252 long, in ac1, recov, rvol, skew, kurt,
// bimod, dfa order. Only recovery and skew reverse direction for trends.
fn frag_channels(buf: &mut [f64], n: usize) -> bool {
    if n <= WINDOW || n > buf.len() || n - WINDOW > (buf.len() - n) / 14 {
        return false;
    }
    let m = n - WINDOW;
    let (returns, rest) = buf.split_at_mut(n);
    if returns.iter().any(|x| !x.is_finite() || x.abs() > 1.0e50) {
        return false;
    }
    let (levels, tail) = rest.split_at_mut(7 * m);
    let trends = &mut tail[..7 * m];
    let log_scales = FRAG_SCALES.map(|scale| frag_log(scale as f64));
    let n_win = WINDOW as f64;
    let correction = 3.0 * (n_win - 1.0) * (n_win - 1.0)
        / ((n_win - 2.0) * (n_win - 3.0));
    let mut centered = [0.0; WINDOW];
    let mut residuals = [0.0; WINDOW];
    let mut dfa = 0.5;
    // ret[0] is excluded even for simulations with a nonzero initial value.
    for (i, win) in returns[1..].windows(WINDOW).enumerate() {
        let variance = center(win, &mut centered) / (n_win - 1.0);
        let sd = frag_sqrt(variance);
        let mut v = variance;
        let (mut sum, mut s3, mut s4) = (0.0, 0.0, 0.0);
        for (&x, e) in centered.iter().zip(&mut residuals) {
            *e = x / frag_sqrt(v.max(1e-12));
            sum += *e;
            v = 0.94 * v + (1.0 - 0.94) * x * x;
            if sd > 0.0 {
                let z = x / sd;
                let cube = z * z * z;
                s3 += cube;
                s4 += cube * z;
            }
        }
        let mean = sum / n_win;
        let (mut num, mut den) = (0.0, 0.0);
        let mut prev = 0.0;
        for (j, &e) in residuals.iter().enumerate() {
            let x = e - mean;
            den += x * x;
            if j != 0 {
                num += prev * x;
            }
            prev = x;
        }
        let ac = if den > 0.0 { num / den } else { 0.0 };
        let skew = s3 / n_win;
        let kurt = if sd > 0.0 { s4 / n_win - 3.0 } else { 0.0 };
        let denom = (kurt + 3.0) + correction;
        if i % 3 == 0 {
            dfa = frag_dfa(&centered, &log_scales);
            // Flat detrended series or overflowing data retain host behavior.
            if !dfa.is_finite() {
                return false;
            }
        }
        levels[i] = ac;
        levels[m + i] = -frag_log(ac.clamp(0.001, 0.999));
        levels[2 * m + i] = frag_sqrt(n_win * variance);
        levels[3 * m + i] = skew;
        levels[4 * m + i] = kurt;
        levels[5 * m + i] = if denom > 0.0 { (skew * skew + 1.0) / denom } else { 0.0 };
        levels[6 * m + i] = dfa;
    }
    for (k, (src, dst)) in levels.chunks_exact(m).zip(trends.chunks_exact_mut(m)).enumerate() {
        frag_trend(src, dst, if k == 1 || k == 3 { -1.0 } else { 1.0 });
    }
    levels.iter().chain(trends.iter()).all(|v|v.is_finite())
}

#[cfg(target_arch = "wasm32")]
#[no_mangle]
pub extern "C" fn market_fragility(n: usize) -> i32 {
    i32::from(frag_channels(crate::scratch(), n))
}

#[cfg(all(test, not(target_arch = "wasm32")))]
mod fragility_tests {
    use super::{frag_channels, frag_trend, std::vec, FRAG_SCALES, WINDOW};

    #[test]
    fn market_fragility_trend_boundaries_and_direction() {
        let mut data = [0.0; 63];
        data[0] = 1e10;
        for (i, x) in data.iter_mut().enumerate().skip(1) {
            *x = i as f64;
        }
        for sign in [1.0, -1.0] {
            let mut out = [f64::NAN; 63];
            frag_trend(&data, &mut out, sign);
            assert_eq!(out[..60], [0.0; 60]);
            assert_eq!(out[60..], [sign, sign, 0.0]);
        }
    }

    #[test]
    fn market_fragility_declines_unsupported_and_flat_series() {
        let mut buf = [0.0; 300];
        for n in [0, WINDOW, WINDOW + 1, usize::MAX] {
            assert!(!frag_channels(&mut buf, n));
        }
        assert!(!frag_channels(&mut buf[..266], 253));
        buf[252] = f64::INFINITY;
        assert!(!frag_channels(&mut buf, 253));
    }

    #[test]
    fn market_fragility_alignment_sample_variance_and_dfa_cadence() {
        let m = 80;
        let n = WINDOW + m;
        let mut buf = vec![f64::NAN; n + 14 * m];
        for (i, v) in buf[..n].iter_mut().enumerate() {
            *v = ((i * 71 + i * i) % 103) as f64 - 51.0;
        }
        buf[0] = 999.0;
        assert!(frag_channels(&mut buf, n));
        let input = &buf[..n];
        let out = &buf[n..];
        assert!(out.iter().all(|x| x.is_finite()));
        for i in 0..m {
            let win = &input[i + 1..=i + WINDOW];
            let mean = win.iter().sum::<f64>() / 252.0;
            let ss: f64 = win.iter().map(|v| (v - mean) * (v - mean)).sum();
            assert_eq!(out[2 * m + i], (252.0 * (ss / 251.0)).sqrt());
            assert_eq!(out[6 * m + i], out[6 * m + (i / 3) * 3]);
        }
        let mut scale = 8;
        for actual in FRAG_SCALES {
            assert_eq!(actual, scale);
            scale = (scale as f64 * 1.4).round() as usize;
        }
        assert!(scale > WINDOW / 4);
        let saved = out.to_vec();
        buf[0] = -111.0;
        assert!(frag_channels(&mut buf, n));
        assert_eq!(&buf[n..], &saved[..]);
    }
}


// Multiply four rows in parallel. Each output still sums columns from 0 to n-1.
// Splitting a single block up front keeps per-column range checks out of the loop.
#[inline]
fn market_matvec(m: &[f64], v: &[f64], w: &mut [f64]) {
    let n = v.len();
    let mut blocks = m.chunks_exact(4 * n);
    let mut results = w.chunks_exact_mut(4);
    for (block, dst) in blocks.by_ref().zip(results.by_ref()) {
        let (a, rest) = block.split_at(n);
        let (b, rest) = rest.split_at(n);
        let (c, d) = rest.split_at(n);
        let d = &d[..n];
        let (mut s0, mut s1, mut s2, mut s3) = (0.0, 0.0, 0.0, 0.0);
        for j in 0..n {
            let x = v[j];
            s0 += a[j] * x;
            s1 += b[j] * x;
            s2 += c[j] * x;
            s3 += d[j] * x;
        }
        dst.copy_from_slice(&[s0, s1, s2, s3]);
    }
    for (row, dst) in blocks.remainder().chunks_exact(n).zip(results.into_remainder()) {
        *dst = dot(row, v);
    }
}

#[inline(always)]
fn market_root(value: f64) -> f64 {
    // SAFETY: the imported sqrt is the synchronous browser Math.sqrt.
    #[cfg(target_arch = "wasm32")]
    unsafe { browser_sqrt(value) }
    #[cfg(not(target_arch = "wasm32"))]
    { value.sqrt() }
}

// Scratch starts with the mutable n-by-n row-major input. The next k*(n+1)
// doubles receive [lambda, v0, ..., v(n-1)] records. Never retain a view
// across calls. A false result means discard the scratch and use the original.
fn market_eigenpairs(buf: &mut [f64], n: usize, k: usize) -> bool {
    if !(1..=MAX_ASSETS).contains(&n) || !(1..=n).contains(&k) {
        return false;
    }
    let cells = n * n;
    let needed = cells + k * (n + 1);
    if buf.len() < needed {
        return false;
    }
    let (matrix, out) = buf[..needed].split_at_mut(cells);
    if matrix.iter().any(|x| !x.is_finite()) {
        return false;
    }
    let initial = 1.0 / market_root(n as f64);
    let mut work = [0.0; MAX_ASSETS];
    let w = &mut work[..n];
    for record in out.chunks_exact_mut(n + 1) {
        let (lam, v) = record.split_first_mut().unwrap();
        v.fill(initial);
        for _ in 0..90 {
            market_matvec(matrix, v, w);
            let ss = dot(w, w);
            if !ss.is_finite() {
                return false;
            }
            let norm = market_root(ss);
            let denom = if norm == 0.0 { 1.0 } else { norm };
            for (vi, &wi) in v.iter_mut().zip(w.iter()) {
                *vi = wi / denom;
            }
        }
        market_matvec(matrix, v, w);
        *lam = dot(v, w);
        if !lam.is_finite() {
            return false;
        }
        for (row, &vi) in matrix.chunks_exact_mut(n).zip(v.iter()) {
            let scale = *lam * vi;
            for (entry, &vj) in row.iter_mut().zip(v.iter()) {
                *entry -= scale * vj;
            }
        }
    }
    true
}

#[cfg(target_arch = "wasm32")]
#[no_mangle]
pub extern "C" fn market_topk(n: usize, k: usize) -> i32 {
    i32::from(market_eigenpairs(crate::scratch(), n, k))
}

#[cfg(all(test, not(target_arch = "wasm32")))]
mod topk_tests {
    use super::market_eigenpairs;
    use super::std::{vec, vec::Vec};

    // Independent scalar indexing. Compare every eigenvector component,
    // eigenvalue, and deflated matrix entry, including the signs of zero.
    fn reference(mut matrix: Vec<f64>, n: usize, k: usize) -> Vec<f64> {
        let mut v = vec![0.0; n];
        let mut w = vec![0.0; n];
        let mut out = vec![];
        for _ in 0..k {
            v.fill(1.0 / (n as f64).sqrt());
            for _ in 0..90 {
                for i in 0..n {
                    let mut s = 0.0;
                    for j in 0..n {
                        s += matrix[i * n + j] * v[j];
                    }
                    w[i] = s;
                }
                let mut ss: f64 = 0.0;
                for &x in &w {
                    ss += x * x;
                }
                let norm = ss.sqrt();
                for i in 0..n {
                    v[i] = w[i] / if norm == 0.0 { 1.0 } else { norm };
                }
            }
            let mut lam = 0.0;
            for i in 0..n {
                let mut s = 0.0;
                for j in 0..n {
                    s += matrix[i * n + j] * v[j];
                }
                lam += v[i] * s;
            }
            out.push(lam);
            out.extend_from_slice(&v);
            for i in 0..n {
                for j in 0..n {
                    matrix[i * n + j] -= lam * v[i] * v[j];
                }
            }
        }
        matrix.extend(out);
        matrix
    }

    fn compare(input: Vec<f64>, n: usize, k: usize) {
        let expected = reference(input.clone(), n, k);
        let mut buf = input;
        buf.resize(expected.len() + 1, -17.0);
        assert!(market_eigenpairs(&mut buf, n, k));
        assert_eq!(buf.pop(), Some(-17.0));
        for (slot, (&x, &y)) in buf.iter().zip(&expected).enumerate() {
            assert_eq!(x.to_bits(), y.to_bits(), "n={n}, k={k}, slot={slot}");
        }
    }

    #[test]
    fn market_topk_exact_rows_and_remainders() {
        for n in [1_usize, 2, 3, 4, 5, 6, 7, 8, 47, 48, 49, 50, 51] {
            let mut m = vec![0.0; n * n];
            for i in 0..n {
                for j in 0..n {
                    m[i * n + j] = if i == j {
                        1.0
                    } else {
                        let z = ((i + 1) * (j + 1) + 7 * (i + j)) % 67;
                        (z as f64 - 33.0) / 179.0
                    };
                }
            }
            compare(m, n, n.min(10));
        }
        compare(vec![0.0; 25], 5, 5);
        compare(vec![1.0, -1.0, -1.0, 1.0], 2, 2);
        compare(vec![1.0, 0.0, 0.0, -1.0], 2, 2);
        compare(vec![-1.0], 1, 1);
        compare(vec![1.0e-200; 16], 4, 4);
        compare(vec![0.0; 51 * 51], 51, 51);
    }

    #[test]
    fn market_topk_rejects_invalid_inputs() {
        let mut buf = [0.0; 10];
        for (n, k) in [(0, 1), (2, 0), (2, 3), (52, 1), (usize::MAX, 1), (2, usize::MAX)] {
            assert!(!market_eigenpairs(&mut buf, n, k));
        }
        assert!(!market_eigenpairs(&mut buf[..9], 2, 2));
        assert!(market_eigenpairs(&mut buf, 2, 2));
        for x in [f64::INFINITY, f64::NEG_INFINITY, f64::NAN, f64::MAX] {
            buf[0] = x;
            assert!(!market_eigenpairs(&mut buf, 2, 2));
        }
    }
}
