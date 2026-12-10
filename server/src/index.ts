import 'dotenv/config'
import express, {type Request,type Response} from 'express'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import {PrismaClient} from '@prisma/client'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import {z} from 'zod'
import {createHash} from 'node:crypto'
const app=express(),db=new PrismaClient(),port=Number(process.env.PORT||4000),secret=process.env.JWT_SECRET
if(!secret)throw new Error('JWT_SECRET is required')
app.use(helmet());app.use(cors({origin:process.env.CLIENT_ORIGIN||'http://localhost:5173'}));app.use(express.json({limit:'1mb'}))
app.use('/api/auth',rateLimit({windowMs:900000,limit:10,standardHeaders:true,legacyHeaders:false}))
const wrap=(fn:any)=>(req:any,res:any,next:any)=>Promise.resolve(fn(req,res,next)).catch(next)
const auth=wrap(async(req:any,res:any,next:any)=>{const token=req.headers.authorization?.replace(/^Bearer /,'');if(!token)return res.status(401).json({message:'Authentication required'});try{req.user=jwt.verify(token,secret)}catch{return res.status(401).json({message:'Invalid or expired token'})}next()})
const manager=(req:any,res:any,next:any)=>['OWNER','MANAGER'].includes(req.user?.role)?next():res.status(403).json({message:'Insufficient permissions'})
app.get('/api/health',(_q,res)=>res.json({status:'ok'}))
app.post('/api/auth/register',wrap(async(req:Request,res:Response)=>{const v=z.object({name:z.string().min(2),email:z.string().email(),password:z.string().min(8)}).parse(req.body);const count=await db.user.count();if(count>0)return res.status(403).json({message:'Public registration is disabled after initial owner setup'});const exists=await db.user.findUnique({where:{email:v.email}});if(exists)return res.status(409).json({message:'Email already registered'});const user=await db.user.create({data:{name:v.name,email:v.email,passwordHash:await bcrypt.hash(v.password,12),role:'OWNER'},select:{id:true,name:true,email:true,role:true}});res.status(201).json({user,token:jwt.sign({sub:user.id,role:user.role},secret,{expiresIn:'8h'})})}))
app.post('/api/auth/login',wrap(async(req:Request,res:Response)=>{const v=z.object({email:z.string().email(),password:z.string().min(1)}).parse(req.body);const user=await db.user.findUnique({where:{email:v.email}});if(!user||!(await bcrypt.compare(v.password,user.passwordHash)))return res.status(401).json({message:'Invalid email or password'});res.json({user:{id:user.id,name:user.name,email:user.email,role:user.role},token:jwt.sign({sub:user.id,role:user.role},secret,{expiresIn:'8h'})})}))

const publicOrderSchema=z.object({tableToken:z.string().min(1),customerName:z.string().min(1).max(80),notes:z.string().max(500).optional(),items:z.array(z.object({menuItemId:z.string().min(1),quantity:z.number().int().min(1).max(30),notes:z.string().max(200).optional()})).min(1).max(30)})
app.get('/api/public/menu',wrap(async(_q:Request,res:Response)=>{const [items,categories]=await Promise.all([db.menuItem.findMany({where:{availability:'Available'},orderBy:{name:'asc'}}),db.menuCategory.findMany({orderBy:{sortOrder:'asc'}})]);res.json({items,categories})}))
app.get('/api/public/tables/:token',wrap(async(q:Request,res:Response)=>{const table=await db.restaurantTable.findUnique({where:{token:q.params.token},select:{id:true,name:true,isActive:true}});if(!table||!table.isActive)return res.status(404).json({message:'Table QR is invalid or inactive'});res.json(table)}))
app.get('/api/public/orders/:id',wrap(async(q:Request,res:Response)=>{const order=await db.order.findUnique({where:{id:q.params.id},select:{id:true,orderNumber:true,total:true,status:true,createdAt:true,payment:{select:{status:true,method:true,paidAt:true}},review:true}});if(!order)return res.status(404).json({message:'Order not found'});res.json(order)}))
app.post('/api/public/orders',rateLimit({windowMs:60000,limit:8,standardHeaders:true,legacyHeaders:false}),wrap(async(q:Request,res:Response)=>{
 const input=publicOrderSchema.parse(q.body)
 const table=await db.restaurantTable.findUnique({where:{token:input.tableToken}})
 if(!table||!table.isActive)return res.status(404).json({message:'Table is unavailable'})
 const ids=[...new Set(input.items.map(i=>i.menuItemId))]
 const menu=await db.menuItem.findMany({where:{id:{in:ids},availability:'Available'}})
 if(menu.length!==ids.length)return res.status(400).json({message:'One or more menu items are unavailable'})
 const order=await db.$transaction(async tx=>{
  const items=input.items.map(i=>{const m=menu.find(x=>x.id===i.menuItemId)!;return {menuItemId:m.id,itemName:m.name,unitPrice:m.price,quantity:i.quantity,notes:i.notes}})
  const total=items.reduce((sum,i)=>sum+i.unitPrice*i.quantity,0)
  return tx.order.create({data:{orderNumber:'RO-'+Date.now().toString(36).toUpperCase()+'-'+randomOrderSuffix(),customerName:input.customerName,total,notes:input.notes,tableId:table.id,items:{create:items}},include:{items:true,table:true}})
 })
 res.status(201).json(order)
}))
function randomOrderSuffix(){return Math.random().toString(36).slice(2,6).toUpperCase()}
app.get('/api/tables',auth,wrap(async(_q:Request,res:Response)=>res.json(await db.restaurantTable.findMany({include:{_count:{select:{orders:true}}},orderBy:{createdAt:'desc'}}))))
app.post('/api/tables',auth,manager,wrap(async(q:Request,res:Response)=>{const v=z.object({name:z.string().min(1).max(40),capacity:z.coerce.number().int().min(1).max(30).default(2)}).parse(q.body);res.status(201).json(await db.restaurantTable.create({data:v}))}))
app.patch('/api/tables/:id',auth,manager,wrap(async(q:Request,res:Response)=>{const v=z.object({name:z.string().min(1).max(40).optional(),capacity:z.coerce.number().int().min(1).max(30).optional(),isActive:z.boolean().optional()}).parse(q.body);res.json(await db.restaurantTable.update({where:{id:q.params.id},data:v}))}))
app.get('/api/orders/:id',auth,wrap(async(q:Request,res:Response)=>{const order=await db.order.findUnique({where:{id:q.params.id},include:{items:true,table:true,payment:true,review:true}});if(!order)return res.status(404).json({message:'Order not found'});res.json(order)}))
app.get('/api/payments',auth,wrap(async(_q:Request,res:Response)=>res.json(await db.payment.findMany({include:{order:{select:{orderNumber:true,customerName:true,total:true}}},orderBy:{createdAt:'desc'}}))))
app.patch('/api/payments/:id/confirm',auth,manager,wrap(async(q:Request,res:Response)=>{const payment=await db.payment.findUnique({where:{id:q.params.id}});if(!payment)return res.status(404).json({message:'Payment not found'});if(payment.method!=='CASH')return res.status(400).json({message:'Only cash payments can be confirmed manually'});const updated=await db.payment.update({where:{id:payment.id},data:{status:'PAID',paidAt:new Date()}});res.json(updated)}))
app.post('/api/orders/:id/payment',wrap(async(q:Request,res:Response)=>{
 const method=z.enum(['QRIS','BANK_TRANSFER','CASH']).parse(q.body.method)
 const order=await db.order.findUnique({where:{id:q.params.id},include:{payment:true}})
 if(!order)return res.status(404).json({message:'Order not found'})
 if(order.payment?.status==='PAID')return res.status(409).json({message:'Order is already paid'})
 const payment=await db.payment.upsert({where:{orderId:order.id},create:{orderId:order.id,method,amount:order.total},update:{method,amount:order.total,status:'PENDING'}})
 if(method==='CASH')return res.status(200).json({payment,mode:'manual',message:'Silakan lakukan pembayaran di kasir. Staf restoran akan mengonfirmasi pembayaran.'})
 const serverKey=process.env.MIDTRANS_SERVER_KEY
 if(!serverKey){return res.status(200).json({payment,mode:'manual',message:'Payment gateway is not configured. Configure MIDTRANS_SERVER_KEY for sandbox checkout.'})}
 const authHeader=Buffer.from(serverKey+':').toString('base64')
 const production=process.env.MIDTRANS_IS_PRODUCTION==='true'
 const endpoint=production?'https://app.midtrans.com/snap/v1/transactions':'https://app.sandbox.midtrans.com/snap/v1/transactions'
 const response=await fetch(endpoint,{method:'POST',headers:{'content-type':'application/json',authorization:'Basic '+authHeader},body:JSON.stringify({transaction_details:{order_id:order.orderNumber,gross_amount:order.total},customer_details:{first_name:order.customerName},enabled_payments:method==='QRIS'?['qris']:method==='BANK_TRANSFER'?['bank_transfer']:['qris','bank_transfer'],callbacks:{finish:process.env.PAYMENT_FINISH_URL||'http://localhost:5173/'}})})
 const payload:any=await response.json()
 if(!response.ok)throw Object.assign(new Error(payload.error_messages?.join(', ')||'Payment provider error'),{status:502})
 const updated=await db.payment.update({where:{id:payment.id},data:{providerReference:order.orderNumber,checkoutUrl:payload.redirect_url}})
 res.json({payment:updated,mode:'midtrans',token:payload.token,redirectUrl:payload.redirect_url})
}))
app.post('/api/payments/midtrans/webhook',wrap(async(q:Request,res:Response)=>{
 const body=q.body
 const key=process.env.MIDTRANS_SERVER_KEY
 if(!key)return res.status(503).json({message:'Payment gateway is not configured'})
 const expected=createHash('sha512').update(String(body.order_id)+String(body.status_code)+String(body.gross_amount)+key).digest('hex')
 if(expected!==body.signature_key)return res.status(401).json({message:'Invalid payment signature'})
 const paid=['settlement','capture'].includes(body.transaction_status)&&body.fraud_status!=='deny'
 const failed=['deny','cancel','expire'].includes(body.transaction_status)
 const payment=await db.payment.findFirst({where:{providerReference:body.order_id}})
 if(!payment)return res.status(404).json({message:'Payment not found'})
 if(Number(body.gross_amount)!==payment.amount)return res.status(400).json({message:'Payment amount mismatch'})
 const status=paid?'PAID':failed?(body.transaction_status==='expire'?'EXPIRED':'FAILED'):'PENDING'
 await db.payment.update({where:{id:payment.id},data:{status,paidAt:paid?new Date():null,rawNotification:body}})
 if(paid)await db.order.update({where:{id:payment.orderId},data:{status:'PENDING'}})
 res.json({received:true})
}))
app.post('/api/orders/:id/review',wrap(async(q:Request,res:Response)=>{
 const v=z.object({rating:z.number().int().min(1).max(5),comment:z.string().max(500).optional()}).parse(q.body)
 const order=await db.order.findUnique({where:{id:q.params.id},include:{payment:true}})
 if(!order||order.payment?.status!=='PAID')return res.status(403).json({message:'Only paid orders can be reviewed'})
 const review=await db.review.upsert({where:{orderId:order.id},create:{orderId:order.id,rating:v.rating,comment:v.comment},update:{rating:v.rating,comment:v.comment}})
 res.status(201).json(review)
}))
app.get('/api/menu/ratings',auth,wrap(async(_q:Request,res:Response)=>res.json(await db.review.groupBy({by:['menuItemId'],_avg:{rating:true},_count:{rating:true}}))))
app.get('/api/reports/summary',auth,manager,wrap(async(_q:Request,res:Response)=>{
 const since=new Date();since.setDate(since.getDate()-7)
 const [orders,revenue,pending,popular]=await Promise.all([db.order.count({where:{createdAt:{gte:since}}}),db.payment.aggregate({where:{status:'PAID',createdAt:{gte:since}},_sum:{amount:true}}),db.order.count({where:{status:{in:['PENDING','PREPARING']}}}),db.orderItem.groupBy({by:['menuItemId','itemName'],_sum:{quantity:true},_count:{_all:true},orderBy:{_sum:{quantity:'desc'}},take:5})])
 res.json({orders,revenue:revenue._sum.amount||0,pending,popular})
}))
app.get('/api/menu/categories',auth,wrap(async(_q:Request,res:Response)=>res.json(await db.menuCategory.findMany({orderBy:{sortOrder:'asc'}}))))
app.post('/api/menu/categories',auth,manager,wrap(async(q:Request,res:Response)=>{const v=z.object({name:z.string().min(1).max(40)}).parse(q.body);res.status(201).json(await db.menuCategory.create({data:v}))}))

app.get('/api/dashboard',auth,wrap(async(_q:Request,res:Response)=>{
 const today=new Date()
 const weekStart=new Date(today)
 weekStart.setHours(0,0,0,0)
 weekStart.setDate(weekStart.getDate()-6)
 const previousWeekStart=new Date(weekStart)
 previousWeekStart.setDate(previousWeekStart.getDate()-7)
 const [orders,revenue,menuItems,lowStock,recentOrders,weeklyOrders,previousRevenue,weeklyItems]=await Promise.all([
  db.order.count(),
  db.order.aggregate({where:{status:'COMPLETED'},_sum:{total:true}}),
  db.menuItem.count(),
  db.inventoryItem.count({where:{quantity:{lte:0}}}),
  db.order.findMany({orderBy:{createdAt:'desc'},take:6}),
  db.order.findMany({where:{status:'COMPLETED',createdAt:{gte:weekStart}},select:{createdAt:true,total:true}}),
  db.order.aggregate({where:{status:'COMPLETED',createdAt:{gte:previousWeekStart,lt:weekStart}},_sum:{total:true}}),
  db.orderItem.findMany({where:{order:{status:'COMPLETED',createdAt:{gte:weekStart}}},select:{itemName:true,quantity:true,unitPrice:true,menuItem:{select:{category:true}}}})
 ])
 const dailyTotals=new Map<string,number>()
 for(let offset=0;offset<7;offset++){
  const date=new Date(weekStart)
  date.setDate(weekStart.getDate()+offset)
  dailyTotals.set(date.toISOString().slice(0,10),0)
 }
 for(const order of weeklyOrders){
  const key=order.createdAt.toISOString().slice(0,10)
  dailyTotals.set(key,(dailyTotals.get(key)||0)+order.total)
 }
 const popularMap=new Map<string,{name:string,category:string,sold:number,revenue:number}>()
 for(const item of weeklyItems){
  const current=popularMap.get(item.itemName)||{name:item.itemName,category:item.menuItem.category,sold:0,revenue:0}
  current.sold+=item.quantity
  current.revenue+=item.unitPrice*item.quantity
  popularMap.set(item.itemName,current)
 }
 const weeklyRevenue=weeklyOrders.reduce((sum,order)=>sum+order.total,0)
 const previousWeekTotal=previousRevenue._sum.total||0
 const revenueChangePercent=previousWeekTotal>0?Math.round(((weeklyRevenue-previousWeekTotal)/previousWeekTotal)*100):null
 res.json({
  orders,revenue:revenue._sum.total||0,menuItems,lowStock,recentOrders,
  weeklySales:[...dailyTotals.entries()].map(([date,sales])=>({date,sales})),
  weeklyRevenue,revenueChangePercent,
  popularItems:[...popularMap.values()].sort((a,b)=>b.sold-a.sold).slice(0,3)
 })
}))
app.get('/api/orders',auth,wrap(async(_q:Request,res:Response)=>res.json(await db.order.findMany({orderBy:{createdAt:'desc'}}))))
app.post('/api/orders',auth,manager,wrap(async(req:Request,res:Response)=>{const v=z.object({orderNumber:z.string().min(1),customerName:z.string().min(1),total:z.coerce.number().int().nonnegative()}).parse(req.body);res.status(201).json(await db.order.create({data:v}))}))
app.patch('/api/orders/:id',auth,wrap(async(req:Request,res:Response)=>{const status=z.enum(['PENDING','PREPARING','READY','COMPLETED','CANCELLED']).parse(req.body.status);res.json(await db.order.update({where:{id:req.params.id},data:{status}}))}))
function crud(path:string,model:any,schema:any){app.get('/api/'+path,auth,wrap(async(_q:Request,res:Response)=>res.json(await model.findMany({orderBy:{createdAt:'desc'}}))));app.post('/api/'+path,auth,manager,wrap(async(q:Request,res:Response)=>res.status(201).json(await model.create({data:schema.parse(q.body)}))));app.put('/api/'+path+'/:id',auth,manager,wrap(async(q:Request,res:Response)=>res.json(await model.update({where:{id:q.params.id},data:schema.partial().parse(q.body)}))));app.delete('/api/'+path+'/:id',auth,manager,wrap(async(q:Request,res:Response)=>{await model.delete({where:{id:q.params.id}});res.status(204).end()}))}
crud('menu',db.menuItem,z.object({name:z.string().min(1),category:z.string().min(1),price:z.coerce.number().int().nonnegative(),description:z.string().optional(),imageUrl:z.string().optional(),availability:z.string().default('Available')}))
crud('inventory',db.inventoryItem,z.object({name:z.string().min(1),sku:z.string().min(1),quantity:z.coerce.number().nonnegative(),unit:z.string().min(1),reorderLevel:z.coerce.number().nonnegative()}))
app.get('/api/staff',auth,wrap(async(_q:Request,res:Response)=>res.json(await db.user.findMany({select:{id:true,name:true,email:true,role:true,phone:true,createdAt:true},orderBy:{createdAt:'desc'}}))))
app.post('/api/staff',auth,manager,wrap(async(q:Request,res:Response)=>{const v=z.object({name:z.string().min(2),email:z.string().email(),role:z.enum(['OWNER','MANAGER','CASHIER','KITCHEN']),phone:z.string().optional(),password:z.string().min(8)}).parse(q.body);const {password,...profile}=v;const passwordHash=await bcrypt.hash(password,12);res.status(201).json(await db.user.create({data:{...profile,passwordHash},select:{id:true,name:true,email:true,role:true,phone:true}}))}))
app.put('/api/staff/:id',auth,manager,wrap(async(q:Request,res:Response)=>{const v=z.object({name:z.string().min(2).optional(),email:z.string().email().optional(),role:z.enum(['OWNER','MANAGER','CASHIER','KITCHEN']).optional(),phone:z.string().optional(),password:z.string().min(8).optional()}).parse(q.body);const {password,...profile}=v;const data=password?{...profile,passwordHash:await bcrypt.hash(password,12)}:profile;res.json(await db.user.update({where:{id:q.params.id},data,select:{id:true,name:true,email:true,role:true,phone:true}}))}))
app.delete('/api/staff/:id',auth,manager,wrap(async(q:Request,res:Response)=>{if(q.params.id===String((q as any).user.sub))return res.status(400).json({message:'You cannot delete your own account'});await db.user.delete({where:{id:q.params.id}});res.status(204).end()}))
app.use((err:any,_q:any,res:any,_next:any)=>{if(err instanceof z.ZodError)return res.status(400).json({message:'Validation failed',errors:err.issues});if(err.code==='P2025')return res.status(404).json({message:'Record not found'});if(err.code==='P2002')return res.status(409).json({message:'A record with this value already exists'});console.error(err);res.status(500).json({message:'Internal server error'})})
app.listen(port,()=>console.log('RestaurantOS API listening on '+port))
