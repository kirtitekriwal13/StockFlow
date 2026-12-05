const phoneKey=require('../utils/customerPhone');
const {createHash}=require('crypto');
const router = require('express').Router();
const mongoose = require('mongoose');
const { randomUUID } = require('crypto');
const { Sale, Product, Customer, StockMovement } = require('../models');
const { authenticate } = require('../middleware/auth');
router.use(authenticate);
const fail = (status,message) => Object.assign(new Error(message),{status});
const wrap = fn => async(req,res,next)=>{try{await fn(req,res);}catch(e){if(e.status)return res.status(e.status).json({message:e.message});if(e.name==='ValidationError'||e.name==='CastError')return res.status(400).json({message:'Invalid sale data'});next(e);}};
const id = v => typeof v==='string' && /^[a-f0-9]{24}$/i.test(v);
const integer = (v,min,max) => Number.isSafeInteger(v)&&v>=min&&v<=max;
const tax = (amount,bps) => Number((BigInt(amount)*BigInt(bps)+5000n)/10000n);
router.post('/checkout',wrap(async(req,res)=>{
 const {items,checkoutKey,paymentMethod,customerId,customerDetails,discountPaise=0,taxBps=0}=req.body;
 if(typeof checkoutKey!=='string'||!/^[a-zA-Z0-9_-]{16,100}$/.test(checkoutKey)||!['cash','upi','card'].includes(paymentMethod)||!Array.isArray(items)||!items.length||items.length>100||!integer(discountPaise,0,1e12)||!integer(taxBps,0,10000)|| (customerId!=null&&!id(customerId)))throw fail(400,'Invalid checkout data');
 if(req.user.role==='cashier'&&(discountPaise!==0||taxBps!==0))throw fail(403,'Manager required for discount or tax override');
 let details=null; if(customerDetails!=null){if(customerId||typeof customerDetails!=='object'||Array.isArray(customerDetails))throw fail(400,'Choose one customer');const {name,phone,email=''}=customerDetails;if(typeof name!=='string'||!name.trim()||name.length>200||typeof email!=='string'||email.length>200|| (email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))throw fail(400,'Invalid customer details');details={name:name.trim(),phone:phoneKey(phone),email:email.trim()};}const requestKey=details?createHash('sha256').update(JSON.stringify(details)).digest('hex'):undefined;
 const quantities=new Map();
 for(const item of items){if(!item||!id(item.productId)||!integer(item.quantity,1,10000))throw fail(400,'Invalid item');const key=item.productId.toLowerCase();const qty=(quantities.get(key)||0)+item.quantity;if(qty>10000)throw fail(400,'Quantity exceeds limit');quantities.set(key,qty);}
 const storeId=req.user.storeId;const scope={storeId,checkoutKey};let sale;let replay=false;
 const matches = existing => String(existing.cashierId)===String(req.user._id)&&(details?existing.customerRequestKey===requestKey:!existing.customerRequestKey&&String(existing.customerId||'')===String(customerId||''))&&existing.paymentMethod===paymentMethod&&existing.discountPaise===discountPaise&&existing.taxPaise===tax(existing.subtotalPaise-discountPaise,taxBps)&&existing.items.length===quantities.size&&existing.items.every(i=>quantities.get(String(i.productId))===i.quantity);
 const checkReplay = existing => {if(!matches(existing))throw fail(409,'Checkout key already used for different sale');sale=existing;replay=true;};
 try{await mongoose.connection.transaction(async session=>{
 replay=false;const existing=await Sale.findOne(scope).session(session);if(existing){checkReplay(existing);return;}
 let contact=null;if(customerId){contact=await Customer.findOne({_id:customerId,storeId,active:true}).session(session);if(!contact)throw fail(400,'Invalid customer');}if(details){contact=await Customer.findOne({storeId,phoneKey:details.phone}).session(session);if(contact&&!contact.active)throw fail(409,'Customer archived; ask a manager to restore the profile');if(!contact){[contact]=await Customer.create([{storeId,...details,phoneKey:details.phone}],{session});}}
 const lines=[];const movements=[];let subtotalPaise=0;
 for(const [productId,quantity] of [...quantities].sort(([a],[b])=>a.localeCompare(b))){
 const p=await Product.findOneAndUpdate({_id:productId,storeId,active:true,stock:{$gte:quantity}},{$inc:{stock:-quantity}},{returnDocument:"after",session});
 if(!p)throw fail(409,'Product unavailable or insufficient stock');
 const lineTotalPaise=p.pricePaise*quantity;subtotalPaise+=lineTotalPaise;
 lines.push({productId:p._id,name:p.name,sku:p.sku,quantity,unitPricePaise:p.pricePaise,lineTotalPaise});
 movements.push({storeId,productId:p._id,userId:req.user._id,type:'sale',quantityDelta:-quantity,stockAfter:p.stock,reason:'POS checkout'});
 }
 if(subtotalPaise>1e12||discountPaise>subtotalPaise)throw fail(400,'Invalid sale total or discount');
 const taxPaise=tax(subtotalPaise-discountPaise,taxBps);
 [sale]=await Sale.create([{storeId,cashierId:req.user._id,customerId:contact?._id,customerSnapshot:contact?{name:contact.name,phone:contact.phone,email:contact.email}:undefined,customerRequestKey:requestKey,checkoutKey,invoiceNo:'SF-'+randomUUID(),items:lines,subtotalPaise,discountPaise,taxPaise,totalPaise:subtotalPaise-discountPaise+taxPaise,paymentMethod}],{session});
 await StockMovement.create(movements.map(m=>({...m,saleId:sale._id})),{session,ordered:true});
 });}catch(e){if(e.code!==11000)throw e;const existing=await Sale.findOne(scope);if(!existing)throw fail(409,"Concurrent customer or sale creation; retry checkout");checkReplay(existing);}
 res.status(replay?200:201).json(sale);
}));
router.get('/',wrap(async(req,res)=>{const filter={storeId:req.user.storeId,...(req.user.role==='cashier'?{cashierId:req.user._id}:{})};const page=Number(req.query.page||1);if(!integer(page,1,10000))throw fail(400,'Invalid page');const [items,total]=await Promise.all([Sale.find(filter).sort({createdAt:-1,_id:-1}).skip((page-1)*100).limit(100),Sale.countDocuments(filter)]);res.json({items,total,page});}));
router.get('/:id',wrap(async(req,res)=>{if(!id(req.params.id))throw fail(400,'Invalid ID');const sale=await Sale.findOne({_id:req.params.id,storeId:req.user.storeId,...(req.user.role==='cashier'?{cashierId:req.user._id}:{})});if(!sale)throw fail(404,'Sale not found');res.json(sale);}));
module.exports=router;
