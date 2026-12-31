//! Descriptive comparison only. One caller, no implicit imputation.
//! Columns carry raw value, lower/upper bounds, orientation, weight, peer
//! count, then outputs: normalized points, weight %, contribution, omission.
//! Peer values begin at offset 10 and must be in the same order for fusion.
#![cfg_attr(target_arch = "wasm32", no_std)]
#[cfg(target_arch = "wasm32")]
#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! { core::arch::wasm32::unreachable() }
#[cfg(target_arch = "wasm32")]
extern "C" { fn log(x:f64) -> f64; }
#[cfg(target_arch = "wasm32")]
extern "C" { fn cbrt(x:f64)->f64; fn sqrt(x:f64)->f64; }
fn root(x:f64, cube:bool)->f64 {
    #[cfg(target_arch = "wasm32")]
    unsafe { if cube {cbrt(x)} else {sqrt(x)} }
    #[cfg(not(target_arch = "wasm32"))]
    if cube {x.cbrt()} else {x.sqrt()}
}
fn ln(x:f64)->f64 {
    #[cfg(target_arch = "wasm32")]
    unsafe { log(x) }
    #[cfg(not(target_arch = "wasm32"))]
    x.ln()
}
const N:usize=12;
const STEP:usize=1034;
const FIRST:usize=10;
fn component(row:&[f64])->Option<f64>{
    let (x,lo,hi,reverse,w,n)=(row[0],row[1],row[2],row[3],row[4],row[5]);
    if !x.is_finite() || !(0.0..=1e6).contains(&w) || w==0.0 ||
       !(reverse==0.0 || reverse==1.0) || n!=(row.len()-FIRST) as f64 {return None}
    let u=if n==0.0 {
        if !lo.is_finite() || !hi.is_finite() || hi<=lo || !(hi-lo).is_finite() || x<lo || x>hi {return None}
        (x-lo)/(hi-lo)
    } else {
        let peers=&row[FIRST..];
        if n<3.0 || peers.iter().any(|y|!y.is_finite()) || !peers.contains(&x) || peers.iter().all(|y| *y==x) {return None}
        let less=peers.iter().filter(|&&v|v<x).count();
        let same=peers.iter().filter(|&&v|v==x).count();
        (less as f64 + 0.5*(same-1) as f64)/(n-1.0)
    };
    Some(100.0*if reverse==1.0 {1.0-u} else {u})
}

// Compare an alternative weighting on fully paired columns only.
// Use signed correlations of direction-aligned, range-scaled columns.
// The original study's constant mean-rank factor cancels on normalization.
fn fusion(data:&[f64],count:usize,weights:&mut [f64;N])->Option<()>{
    let m=data[5] as usize;
    if m<3 || m>STEP-FIRST {return None}
    let mut means=[0.;N]; let mut sd=[0.;N]; let mut entropy=[0.;N];
    let mut low=[0.;N]; let mut span=[0.;N];
    let oriented=|i:usize,k:usize,l:f64,d:f64|{
        let u=(data[i*STEP+FIRST+k]-l)/d;
        if data[i*STEP+3]==1.0 {1.-u} else {u}
    };
    let size=m as f64;
    for i in 0..count {
        if data[i*STEP+5]!=size {return None}
        let a=&data[i*STEP+FIRST..i*STEP+FIRST+m];
        low[i]=a.iter().copied().fold(f64::INFINITY,f64::min);
        span[i]=a.iter().copied().fold(f64::NEG_INFINITY,f64::max)-low[i];
        if span[i]<=0.0 || !span[i].is_finite(){return None}
        let col=|| (0..m).map(|k|oriented(i,k,low[i],span[i]));
        let sum=col().sum::<f64>(); means[i]=sum/size;
        sd[i]=root(col().map(|v|{let t=v-means[i];t*t}).sum::<f64>()/size,false);
        entropy[i]=1.+col().filter(|v| *v>0.).map(|v|{let p=v/sum;p*ln(p)}).sum::<f64>()/ln(size);
    }
    for i in 0..count {
        let mut conflict=0.;
        for j in 0..count {
            if j==i {continue}
            let cross=(0..m).map(|k| (oriented(i,k,low[i],span[i])-means[i])*(oriented(j,k,low[j],span[j])-means[j])).sum::<f64>();
            let corr=(cross/(size*sd[i]*sd[j])).clamp(-1.,1.);
            conflict+=1.-corr;
        }
        let v=conflict*sd[i]*entropy[i];
        if !v.is_finite() || v<=1e-14 {return None}
        weights[i]=root(v,true);
    }
    Some(())
}

fn evaluate(data:&mut [f64],count:usize,alternative:bool) -> Option<f64> {
    if !(2..=N).contains(&count) || data.len()<STEP*count {return None}
    let mut weights=[0.;N]; let mut points=[0.;N];
    for i in 0..count {
        let row=&data[i*STEP..(i+1)*STEP]; let n=row[5] as usize;
        if n>STEP-FIRST {return None}
        weights[i]=row[4]; points[i]=component(&row[..FIRST+n])?;
    }
    if alternative {fusion(data,count,&mut weights)?}
    let total=weights.iter().sum::<f64>();
    if !total.is_finite() || total<=0. {return None}
    let mut score=0.0;
    for i in 0..count {
        let portion=weights[i]/total;
        let mut other=0.;let mut mass=0.;
        for j in 0..count {if j!=i {other+=weights[j]*points[j];mass+=weights[j];}}
        if mass<=0.0 {return None}
        data[i*STEP+6..i*STEP+FIRST].copy_from_slice(&[points[i],100.*portion,points[i]*portion,other/mass]);
        score+=points[i]*portion;
    }
    Some(score.clamp(0.,100.))
}

#[cfg(target_arch = "wasm32")]
static mut DATA:[f64;STEP*N]=[0.;STEP*N];
#[cfg(target_arch = "wasm32")]
#[no_mangle]
pub extern "C" fn buffer()->usize { core::ptr::addr_of_mut!(DATA) as *mut f64 as usize }
#[cfg(target_arch = "wasm32")]
#[no_mangle]
pub extern "C" fn score(n:usize,alt:u32)->f64 {
    let data=unsafe{&mut *core::ptr::addr_of_mut!(DATA)};
    evaluate(data,n,alt==1).unwrap_or(f64::NAN)
}
// The browser supplies the same one-decimal value as the visible reading.
// These are equal-width display intervals. They carry no alert semantics.
#[no_mangle]
pub extern "C" fn band(displayed:f64)->u32 {
    if !(0.0..=100.0).contains(&displayed) { return 4 }
    if displayed<25. {0} else if displayed<50. {1} else if displayed<75. {2} else {3}
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn display_intervals(){
        for (x,b) in [(0.,0),(1.6,0),(3.6,0),(24.9,0),(25.,1),(49.9,1),(50.,2),
            (74.9,2),(75.,3),(100.,3),(-1.,4),(101.,4),(f64::NAN,4)] {
            assert_eq!(band(x),b);
        }
    }
    fn sample()->Vec<f64>{
        let mut x=vec![0.;STEP*3];
        for (i,row) in x.chunks_mut(STEP).enumerate(){
            row[0..6].copy_from_slice(&[[20.,60.,100.][i],0.,100.,0.,[1.,2.,1.][i],0.]);
        }
        x
    }
    #[test] fn totals_and_omissions(){
        let mut x=sample();
        assert_eq!(evaluate(&mut x,3,false),Some(60.));
        assert_eq!(x[STEP+8],30.);assert!((x[9]-220./3.).abs()<1e-10);
        x[3]=1.;assert_eq!(evaluate(&mut x,3,false),Some(75.));
        x[0]=0.;x[STEP]=100.;assert_eq!(evaluate(&mut x,3,false),Some(100.));
        assert!(evaluate(&mut x,3,true).is_none());
    }
    #[test] fn unsupported_inputs(){
        for (i,v) in [(0,f64::NAN),(0,101.),(1,100.),(2,f64::INFINITY),(3,-1.),(4,0.),(5,1.),(5,1025.),(5,3.2)] {
            let mut x=sample(); x[i]=v;assert!(evaluate(&mut x,3,false).is_none());
        }
        for n in [0,1,4,13,usize::MAX] {assert!(evaluate(&mut sample(),n,false).is_none());}
    }
    #[test] fn aligned_peers_and_direction(){
        let mut x=sample();
        for (i,row) in x.chunks_mut(STEP).enumerate(){
            row[5]=4.;row[10..14].copy_from_slice(&[10.,20.,20.,40.]);row[0]=20.;
            if i==1 {row[3]=1.;}
        }
        assert_eq!(evaluate(&mut x,3,false),Some(50.));
        assert!((evaluate(&mut x,3,true).unwrap()-50.).abs()<1e-9);
        assert!(x[STEP+7]>x[7]);
        x[STEP+3]=0.;assert!(evaluate(&mut x,3,true).is_none());
        x[STEP+5]=3.;assert!(evaluate(&mut x,3,true).is_none());
        x[STEP+10]=f64::NAN;assert!(evaluate(&mut x,3,false).is_none());
        x[STEP+10]=20.;assert!(evaluate(&mut x,3,false).is_none());
        x[0]=50.;assert!(evaluate(&mut x,2,false).is_none());
    }
}
