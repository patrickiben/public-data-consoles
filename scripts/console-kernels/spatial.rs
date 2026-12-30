// Geographic diagnostics for Coastal and Community. Distances in km are
// packed once by the browser using the exact existing haversine primitive.
// No coordinate or screen state survives an invocation of this kernel.
const MAX_POINTS: usize = 700;

fn representative(mut i: usize, parents: &mut [usize]) -> usize {
    while parents[i] != i {
        parents[i] = parents[parents[i]];
        i = parents[i];
    }
    i
}

// Scratch layout: 3 outputs, n group flags (1 = screened), then d(i,j)
// in order i = 0..n, j = i+1..n. Reject invalid input before writing any
// output. -1 is a private "undefined" marker, never a measured zero.
fn summarize(buf: &mut [f64], n: usize, radius: f64, lo: f64, hi: f64) -> bool {
    if n == 0 || n > MAX_POINTS || !radius.is_finite() || radius <= 0.0
        || !lo.is_finite() || !hi.is_finite() || lo < 0.0 || hi <= lo
        || buf.len() < 3 + n + n * (n - 1) / 2
    {
        return false;
    }
    let (out, input) = buf.split_at_mut(3);
    let (flags, distances) = input.split_at(n);
    let mut parents = [0usize; MAX_POINTS];
    let mut within = [f64::INFINITY; MAX_POINTS];
    let mut frontier = [f64::INFINITY; MAX_POINTS];
    let mut size = [0usize; 2];
    for (i, &group) in flags.iter().enumerate() {
        if group != 0.0 && group != 1.0 {
            return false;
        }
        size[group as usize] += 1;
        parents[i] = i;
    }
    let mut components = size[1];
    let mut k = 0;
    for i in 0..n {
        for j in i + 1..n {
            let d = distances[k];
            k += 1;
            if !d.is_finite() || d < 0.0 {
                return false;
            }
            if flags[i] != flags[j] {
                let other = if flags[i] == 0.0 { i } else { j };
                frontier[other] = frontier[other].min(d);
                continue;
            }
            within[i] = within[i].min(d);
            within[j] = within[j].min(d);
            if flags[i] == 1.0 && d <= radius {
                let a = representative(i, &mut parents);
                let b = representative(j, &mut parents);
                if a != b {
                    parents[b] = a;
                    components -= 1;
                }
            }
        }
    }

    // Retain the original station order for each group's floating sums.
    let mut sum = [0.0; 2];
    let mut auc = 0.0;
    for i in 0..n {
        sum[flags[i] as usize] += within[i];
        if flags[i] == 0.0 && size[1] != 0 {
            auc += ((hi - lo.max(frontier[i])) / (hi - lo)).clamp(0.0, 1.0);
        }
    }
    out[0] = -1.0;
    if size[0] > 1 && size[1] > 1 && sum[0] > 0.0 && sum[1] > 0.0 {
        let a = 1.0 / (sum[1] / size[1] as f64);
        let b = 1.0 / (sum[0] / size[0] as f64);
        let symmetry = 1.0 - (a - b).abs() / (a + b);
        if symmetry.is_finite() {
            out[0] = symmetry;
        }
    }
    out[1] = components as f64;
    out[2] = if size[0] != 0 && size[1] != 0 {
        auc / size[0] as f64
    } else {
        -1.0
    };
    true
}

#[cfg(target_arch = "wasm32")]
#[no_mangle]
pub extern "C" fn spatial(n: i32, radius: f64, lo: f64, hi: f64) -> i32 {
    summarize(crate::scratch(), n as usize, radius, lo, hi) as i32
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn interleaved_groups_and_inclusive_radius() {
        // 0 and 2 screened. Within means 1.5 and 3, components join at
        // exactly 1.5. The other sites' nearest distances are 0.5 and 2.75.
        let mut b = [0., 0., 0., 1., 0., 1., 0., 0.5, 1.5, 3., 1., 3., 2.75];
        assert!(summarize(&mut b, 4, 1.5, 0.5, 5.0));
        assert_eq!(&b[..3], &[1.0 - 1.0 / 3.0, 1.0, 0.75]);
        assert!(summarize(&mut b, 4, 1.499, 0.5, 5.0));
        assert_eq!(b[1], 2.0);
        b[3..7].copy_from_slice(&[0., 1., 0., 1.]);
        assert!(summarize(&mut b, 4, 1.5, 0.5, 5.0));
        assert_eq!(b[1], 2.0);
        assert_eq!(b[2], (1.0 + 4.0 / 4.5) / 2.0);
    }

    #[test]
    fn transitive_component_and_empty_groups() {
        let mut b = [0., 0., 0., 1., 1., 1., 1., 2., 1.];
        assert!(summarize(&mut b, 3, 1., 0., 1.));
        assert_eq!(&b[..3], &[-1., 1., -1.]);
        b[3..6].fill(0.);
        assert!(summarize(&mut b, 3, 1., 0., 1.));
        assert_eq!(&b[..3], &[-1., 0., -1.]);
        b[4] = 1.;
        assert!(summarize(&mut b, 3, 1., 0., 1.));
        assert_eq!(&b[..3], &[-1., 1., 0.]);
    }

    #[test]
    fn rejects_invalid_abi_without_returning_partial_output() {
        let mut b = [7., 8., 9., 1., 0., 0.];
        assert!(!summarize(&mut b, 0, 1., 0., 1.));
        assert!(!summarize(&mut b, MAX_POINTS + 1, 1., 0., 1.));
        assert!(!summarize(&mut b[..5], 2, 1., 0., 1.));
        assert!(!summarize(&mut b, 2, 1., 1., 1.));
        assert!(!summarize(&mut b, 2, f64::NAN, 0., 1.));
        b[3] = 2.;
        assert!(!summarize(&mut b, 2, 1., 0., 1.));
        b[3] = 1.;
        for d in [-1., f64::INFINITY, f64::NAN] {
            b[5] = d;
            assert!(!summarize(&mut b, 2, 1., 0., 1.));
            assert_eq!(&b[..3], &[7., 8., 9.]);
        }
    }
}
