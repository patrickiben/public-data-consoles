//! Deterministic console calculations. Inputs and outputs live in a single
//! caller-owned Wasm instance, used synchronously by one document.
#![cfg_attr(target_arch = "wasm32", no_std)]
#[cfg(target_arch = "wasm32")]
#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! { core::arch::wasm32::unreachable() }
#[cfg(spatial)]
mod spatial;
#[cfg(market)]
mod market;

#[cfg(target_arch = "wasm32")]
const CAP: usize = if cfg!(any(market,spatial)) {262144} else {65536};
#[cfg(target_arch = "wasm32")]
static mut WORK: [f64; CAP] = [0.0; CAP];

// Only single-threaded wasm exports access WORK. No host call, memory
// growth or nested export is permitted while a mutable slice is live.
#[cfg(target_arch = "wasm32")]
fn scratch() -> &'static mut [f64] {
    unsafe { &mut *core::ptr::addr_of_mut!(WORK) }
}
#[cfg(target_arch = "wasm32")]
#[no_mangle]
pub extern "C" fn offset() -> usize { core::ptr::addr_of_mut!(WORK) as *mut f64 as usize }
#[cfg(target_arch = "wasm32")]
#[no_mangle]
pub extern "C" fn capacity() -> usize { CAP }

fn sift(x:&mut [f64], mut i:usize) {
    while i < x.len()/2 {
        let mut j = 2*i+1;
        if j+1 < x.len() && x[j+1] > x[j] { j+=1; }
        if x[i]>=x[j] {return}
        x.swap(i,j);
        i=j;
    }
}

fn order(x:&mut [f64]){
    if x.windows(2).all(|v|v[0]<=v[1]) {return}
    for i in (0..x.len()/2).rev(){sift(x,i);}
    for end in (1..x.len()).rev(){ x.swap(0,end); sift(&mut x[..end],0); }
}

// Merge the two sorted empirical CDFs directly. Coalesce all ties before
// charging the next interval, matching the original operation order.
pub fn distance(a:&mut [f64], b:&mut [f64])->f64{
    if a.is_empty() || b.is_empty() || a.iter().chain(b.iter()).any(|v|!v.is_finite()){return f64::NAN}
    order(a); order(b);
    let (mut i,mut j,mut area)=(0,0,0.0);
    let mut left=a[0].min(b[0]);
    loop {
        while i<a.len() && a[i]<=left {i+=1;}
        while j<b.len() && b[j]<=left {j+=1;}
        let right=match (a.get(i),b.get(j)) {
            (Some(&x),Some(&y))=>x.min(y),
            (Some(&x),None)|(None,Some(&x))=>x,
            (None,None)=>break
        };
        area+=(i as f64/a.len() as f64-j as f64/b.len() as f64).abs()*(right-left);
        left=right;
    }
    area
}
#[cfg(target_arch = "wasm32")]
#[no_mangle]
pub extern "C" fn w1(n:usize,m:usize)->f64 {
    if n>CAP || m>CAP-n {return f64::NAN}
    let(a,b)=scratch()[..n+m].split_at_mut(n);
    distance(a,b)
}

#[cfg(test)]
mod checks {
    use super::*;
    #[test] fn rejects_invalid(){
        assert!(distance(&mut[],&mut[1.]).is_nan());
        for x in [f64::INFINITY, f64::NAN, f64::NEG_INFINITY] {
            assert!(distance(&mut[0.,x],&mut[1.]).is_nan());
        }
    }
    #[test] fn tied_and_unbalanced(){
        assert_eq!(distance(&mut[2.,0.,0.,2.],&mut[1.]),1.);
        assert_eq!(distance(&mut[-3.,1.,-3.],&mut[1.,-3.,-3.]),0.);
        assert_eq!(distance(&mut[-1.],&mut[1.,3.]),3.);
        assert_eq!(distance(&mut[-0.],&mut[0.]),0.);
    }
    #[test] fn compare_quantile_integrals(){
        for n in 1..33 { for m in 1..34 {
            let mut a=(0..n).map(|x| ((x*7+5)%17) as f64-5.).collect::<Vec<_>>();
            let mut b=(0..m).map(|x| ((x*11)%13) as f64-7.).collect::<Vec<_>>();
            let (mut p,mut q)=(a.clone(),b.clone());
            p.sort_by(f64::total_cmp);q.sort_by(f64::total_cmp);
            let expected=(0..n*m).map(|i| (p[i/m]-q[i/n]).abs()).sum::<f64>()/(n*m) as f64;
            assert!((distance(&mut a,&mut b)-expected).abs()<1e-12);
            assert_eq!(a,p);assert_eq!(b,q);
        }}
    }
}

// Index the ten canonical diagnostics in a single pass. A duplicate must
// withhold that dimension, even when its values happen to agree.
pub fn metric_index(ids:&[f64])->[i32;10] {
    let mut index=[-1;10];
    for (i,&id) in ids.iter().enumerate(){
        if id>=1.0 && id<=10.0 && id as usize as f64 == id {
            let entry=&mut index[id as usize-1];
            *entry=if *entry == -1 {i as i32} else {-2};
        }
    }
    index
}
#[cfg(target_arch="wasm32")]
#[no_mangle]
pub extern "C" fn index_metrics(n:usize)->i32{
    if n>CAP{return 0}
    let values=scratch();
    let index=metric_index(&values[..n]);
    for (dest,k) in values.iter_mut().zip(index) { *dest=k as f64; }
    1
}
#[test]
fn ambiguous_metrics_are_never_selected() {
    assert_eq!(metric_index(&[4.,3.,2.,4.,-1.,1.8,10.,f64::NAN,4.,0.,11.]),[-1,2,1,-2,-1,-1,-1,-1,-1,6]);
    assert_eq!(metric_index(&[]),[-1;10]);
}
