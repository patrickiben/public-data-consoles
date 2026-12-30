// Nested test module of market.rs. No shared Wasm arena in the tests.
use super::calculate;
use super::std::vec;
use super::std::vec::Vec;

// Direct implementation of the original per-pair Pearson and Fisher
// transforms. It deliberately does not center or cache a matrix of rows.
fn reference_strength(x: &[f64], y: &[f64], lag: usize) -> f64 {
    let m = x.len() - lag;
    if m <= 4 {
        return 0.0;
    }
    let mut sx = 0.0;
    let mut sy = 0.0;
    for k in 0..m {
        sx += x[k];
        sy += y[k + lag];
    }
    let mut xy = 0.0;
    let mut xx = 0.0;
    let mut yy = 0.0;
    for k in 0..m {
        let u = x[k] - sx / m as f64;
        let v = y[k + lag] - sy / m as f64;
        xy += u * v;
        xx += u * u;
        yy += v * v;
    }
    let denom = (xx * yy).sqrt();
    let r = if denom > 0.0 { xy / denom } else { 0.0 };
    let r = r.clamp(-0.999, 0.999);
    (0.5 * ((1.0 + r) / (1.0 - r)).ln()).abs()
}

fn reference_d(x: &[f64], y: &[f64]) -> f64 {
    let mut sum = 0.0;
    for lag in 1..=4 {
        sum += reference_strength(x, y, lag);
    }
    sum / 4.0
}

#[test]
fn direct_network_and_full_sorted_null_match() {
    for n in [12, 19, 20, 252] {
        let count = 3;
        let cells = count * count;
        let first: Vec<f64> = (0..n)
            .map(|k| ((k * k + 7 * k + 13) % 29) as f64 / 97.0 - 0.1)
            .collect();
        let mut delayed = first.clone();
        delayed.rotate_right(2);
        let inputs = [first, delayed, vec![0.025; n]];
        let mut arena = vec![f64::NAN; 262_144];
        for (i, row) in inputs.iter().enumerate() {
            arena[i * n..(i + 1) * n].copy_from_slice(row);
        }
        assert!(calculate(&mut arena, count, n));
        let mut nulls = vec![vec![]; cells];
        let mut seed = 20_260_616.0_f64;
        for _ in 0..160 {
            let mut shifted = inputs.clone();
            for row in &mut shifted {
                // Positive, integral doubles, exactly the low 31 bits
                // retained by the host after its rounded multiply-add.
                seed = (seed * 1_103_515_245.0 + 12_345.0) % 2_147_483_648.0;
                let off = 4 + (seed / 2_147_483_647.0 * (n - 8) as f64).floor() as usize;
                row.rotate_left(off);
            }
            for i in 0..count {
                for j in 0..count {
                    if i != j {
                        let forward = reference_d(&shifted[i], &shifted[j]);
                        let reverse = reference_d(&shifted[j], &shifted[i]);
                        nulls[i * count + j].push((forward - reverse).abs());
                    }
                }
            }
        }
        let mut total_d = 0.0;
        let mut total_a = 0.0;
        let base = 4 * cells;
        for i in 0..count {
            let (mut net, mut to, mut from) = (0.0, 0.0, 0.0);
            for j in 0..count {
                if i == j {
                    continue;
                }
                let pos = i * count + j;
                let d = reference_d(&inputs[i], &inputs[j]);
                let rev = reference_d(&inputs[j], &inputs[i]);
                let a = d - rev;
                let mut lag = 0;
                if n >= 20 {
                    let mut peak = -1.0;
                    for k in 1..=8 {
                        let value = reference_strength(&inputs[i], &inputs[j], k);
                        if value > peak {
                            lag = k;
                            peak = value;
                        }
                    }
                }
                nulls[pos].sort_by(f64::total_cmp);
                assert_eq!(arena[pos], d);
                assert_eq!(arena[cells + pos], a);
                assert_eq!(arena[2 * cells + pos], nulls[pos][152]);
                assert_eq!(arena[3 * cells + pos], lag as f64);
                net += a;
                to += d;
                from += rev;
                total_a += a.abs();
                total_d += d;
            }
            assert_eq!(arena[base + i], net);
            assert_eq!(arena[base + count + i], to);
            assert_eq!(arena[base + 2 * count + i], from);
        }
        assert_eq!(arena[base + 3 * count], total_a / total_d);
        assert_eq!(arena[base + 3 * count + 1], seed);
        if n >= 20 {
            assert_eq!(arena[3 * cells + 1], 2.0);
        }
    }
}

#[test]
fn constant_rows_and_tied_lags_do_not_invent_leads() {
    let mut arena = vec![0.0; 262_144];
    assert!(calculate(&mut arena, 2, 20));
    assert_eq!(&arena[..12], &[0.0; 12]);
    assert_eq!(&arena[12..16], &[0.0, 1.0, 1.0, 0.0]);
    assert_eq!(&arena[16..23], &[0.0; 7]);
}

#[test]
fn unsupported_windows_or_invalid_rows_decline_before_overwriting_input() {
    let mut arena = vec![0.0; 262_144];
    for (count, n) in [(0, 20), (1, 20), (52, 252), (51, 253), (2, 11), (usize::MAX, usize::MAX)] {
        assert!(!calculate(&mut arena, count, n));
    }
    assert!(!calculate(&mut arena[..24], 2, 12));
    for invalid in [f64::NAN, f64::INFINITY, f64::NEG_INFINITY, 1.0e100] {
        arena[0] = 0.75;
        arena[23] = invalid;
        assert!(!calculate(&mut arena, 2, 12));
        assert_eq!(arena[0], 0.75);
    }
}

#[test]
fn retained_tail_handles_ties_and_unsorted_updates() {
    let mut tail = [0.0; 8];
    for v in [8., 6., 3., 9., 7., 7., 7., 3., 9., 4., 4., 5., 2.] {
        super::retain_tail(&mut tail, v);
    }
    assert_eq!(tail, [9., 9., 8., 7., 7., 7., 6., 5.]);
}
