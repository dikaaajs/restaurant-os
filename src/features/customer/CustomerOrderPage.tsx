import {useEffect,useMemo,useState} from 'react'
import {useParams} from 'react-router-dom'
import {usePublicMenuQuery,usePublicTableQuery,usePlacePublicOrderMutation,useCreatePaymentMutation,usePublicOrderStatusQuery,useSubmitReviewMutation} from '../../services/api'
import {formatCurrency} from '../../lib/format'
type CartLine={menuItemId:string;name:string;price:number;quantity:number;notes:string}
export function CustomerOrderPage(){
 const {tableToken=''}=useParams()
 const {data:table,isLoading:tableLoading}=usePublicTableQuery(tableToken)
 const {data:menuData,isLoading:menuLoading}=usePublicMenuQuery()
 const [placeOrder,{isLoading:placing}]=usePlacePublicOrderMutation()
 const [createPayment]=useCreatePaymentMutation()
 const [submitReview]=useSubmitReviewMutation()
 const statusQuery=usePublicOrderStatusQuery(order?.id||'',{skip:!order?.id})
 const [cart,setCart]=useState<CartLine[]>([])
 const [customerName,setCustomerName]=useState('')
 const [notes,setNotes]=useState('')
 const [order,setOrder]=useState<any>(null)
 const [message,setMessage]=useState('')
 const [category,setCategory]=useState('All')
 const [search,setSearch]=useState('')
 const [paymentMethod,setPaymentMethod]=useState('QRIS')
 const [rating,setRating]=useState(5)
 const [reviewComment,setReviewComment]=useState('')
 const [paymentUrl,setPaymentUrl]=useState('')
 const categories=['All',...(menuData?.categories||[]).map((c:any)=>c.name),...new Set((menuData?.items||[]).map((i:any)=>i.category).filter((c:string)=>!(menuData?.categories||[]).some((x:any)=>x.name===c)))]
 const items=(menuData?.items||[]).filter((i:any)=>(category==='All'||i.category===category)&&i.name.toLowerCase().includes(search.toLowerCase()))
 const total=useMemo(()=>cart.reduce((s,i)=>s+i.price*i.quantity,0),[cart])
 function add(item:any){setCart(prev=>{const found=prev.find(x=>x.menuItemId===item.id);return found?prev.map(x=>x.menuItemId===item.id?{...x,quantity:x.quantity+1}:x):[...prev,{menuItemId:item.id,name:item.name,price:item.price,quantity:1,notes:''}]})}
 function change(id:string,delta:number){setCart(prev=>prev.map(x=>x.menuItemId===id?{...x,quantity:x.quantity+delta}:x).filter(x=>x.quantity>0))}
 async function submit(){try{const result=await placeOrder({tableToken,customerName,notes,items:cart.map(x=>({menuItemId:x.menuItemId,quantity:x.quantity,notes:x.notes}))}).unwrap();setOrder(result);setCart([]);setMessage('Pesanan berhasil dikirim ke restoran.');}catch(e:any){setMessage(e?.data?.message||'Pesanan gagal dikirim. Coba lagi.')}}
 async function pay(){try{const result=await createPayment({id:order.id,method:paymentMethod}).unwrap();if(result.redirectUrl){setPaymentUrl(result.redirectUrl);window.location.href=result.redirectUrl}else setMessage(result.message||'Instruksi pembayaran belum tersedia.')}catch(e:any){setMessage(e?.data?.message||'Tidak dapat membuat pembayaran.')}}
 if(tableLoading||menuLoading)return <main className="customer-shell"><p>Memuat menu...</p></main>
 if(!table||!table.isActive)return <main className="customer-shell"><h1>QR meja tidak valid</h1><p>Silakan minta bantuan staf restoran.</p></main>
 return <main className="customer-shell"><header className="customer-header"><div><p className="eyebrow">RESTAURANT MENU</p><h1>Selamat datang!</h1><p>Meja {table.name} · Pesan langsung dari meja Anda</p></div><span className="customer-table">Meja {table.name}</span></header>
 {message&&<p className="customer-message">{message}</p>}
 {order?<section className="customer-order-success"><h2>Pesanan {order.orderNumber}</h2><p>Total {formatCurrency(order.total)}</p>
<p>Status pesanan: {statusQuery.data?.status||order.status} · Pembayaran: {statusQuery.data?.payment?.status||'BELUM DIBUAT'}</p>
<button className="secondary-button" onClick={()=>void statusQuery.refetch()}>Perbarui status</button>
{statusQuery.data?.payment?.status==='PAID'&&!statusQuery.data?.review&&<div className="customer-review"><h3>Bagaimana pengalaman Anda?</h3><label className="form-field">Rating<select value={rating} onChange={e=>setRating(Number(e.target.value))}>{[5,4,3,2,1].map(n=><option key={n} value={n}>{n} / 5</option>)}</select></label><label className="form-field">Ulasan<textarea rows={3} value={reviewComment} onChange={e=>setReviewComment(e.target.value)} placeholder="Tulis ulasan (opsional)"/></label><button className="primary-button" onClick={async()=>{try{await submitReview({id:order.id,rating,comment:reviewComment}).unwrap();await statusQuery.refetch();setMessage('Terima kasih atas ulasan Anda.')}catch{setMessage('Ulasan gagal dikirim.')}}}>Kirim ulasan</button></div>}
{statusQuery.data?.review&&<p>Terima kasih! Ulasan Anda: {statusQuery.data.review.rating}/5</p>}
<label className="form-field">Metode pembayaran<select value={paymentMethod} onChange={e=>setPaymentMethod(e.target.value)}><option value="QRIS">QRIS</option><option value="BANK_TRANSFER">Transfer bank</option><option value="CASH">Bayar di kasir</option></select></label><button className="primary-button" onClick={()=>void pay()}>Lanjutkan pembayaran</button>{paymentUrl&&<a href={paymentUrl}>Buka halaman pembayaran</a>}</section>:<><div className="customer-toolbar"><input className="search-input" placeholder="Cari menu..." value={search} onChange={e=>setSearch(e.target.value)}/><div className="customer-categories">{categories.map((c:any)=><button key={c} className={category===c?'category-active':''} onClick={()=>setCategory(c)}>{c}</button>)}</div></div><section className="customer-menu-grid">{items.map((item:any)=><article className="customer-menu-card" key={item.id}>{item.imageUrl?<img src={item.imageUrl} alt={item.name}/>:<div className="customer-image-placeholder">Menu</div>}<div className="customer-menu-content"><small>{item.category}</small><h3>{item.name}</h3><p>{item.description||'Nikmati menu pilihan restoran kami.'}</p><div><strong>{formatCurrency(item.price)}</strong><button className="primary-button" onClick={()=>add(item)}>Tambah</button></div></div></article>)}</section><section className="customer-cart"><h2>Keranjang ({cart.reduce((s,x)=>s+x.quantity,0)})</h2>{cart.map(item=><div className="customer-cart-row" key={item.menuItemId}><span>{item.name}</span><div><button onClick={()=>change(item.menuItemId,-1)}>-</button><b>{item.quantity}</b><button onClick={()=>change(item.menuItemId,1)}>+</button></div><strong>{formatCurrency(item.price*item.quantity)}</strong></div>)}<label className="form-field">Nama pemesan<input value={customerName} onChange={e=>setCustomerName(e.target.value)} placeholder="Nama Anda"/></label><label className="form-field">Catatan pesanan<textarea value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Contoh: tidak pedas"/></label><div className="customer-total"><span>Total</span><strong>{formatCurrency(total)}</strong></div><button className="primary-button customer-submit" disabled={!cart.length||!customerName.trim()||placing} onClick={()=>void submit()}>{placing?'Mengirim...':'Pesan sekarang'}</button></section></>}
 </main>
}