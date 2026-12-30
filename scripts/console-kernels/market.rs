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
                for j in 0..count {
                    if i == j {
                        continue;
                    }
                    let y = &right[j * m..(j + 1) * m];
                    let z = strength(dot(x, y), lead_ss[i] * follow_ss[j]);
                    let pos = i * count + j;
                    if k <= LAGS {
                        draw[pos] += z;
                    }
                    if peaks && z > peak[pos] {
                        peak[pos] = z;
                        lag[pos] = k as f64;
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
