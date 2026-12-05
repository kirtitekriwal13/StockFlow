const router = require('express').Router();
const mongoose = require('mongoose');
const { randomBytes } = require('crypto');
const { Product, Category, Supplier, StockMovement } = require('../models');
const { authenticate, authorize } = require('../middleware/auth');
router.use(authenticate);
const manage = authorize('admin','manager');
const fail = (status,message) => Object.assign(new Error(message),{status});
const wrap = fn => async (req,res,next) => {try {await fn(req,res);} catch(e){if(e.code===11000)return res.status(409).json({message:'SKU or barcode already exists'});if(e.name==='ValidationError'||e.name==='CastError')return res.status(400).json({message:'Invalid product data'});if(e.status)return res.status(e.status).json({message:e.message});next(e);}};
const scope = req => ({storeId:req.user.storeId});
const id = value => typeof value==='string' && /^[a-f0-9]{24}$/i.test(value);
const integer = (v,min=0) => Number.isSafeInteger(v)&&v>=min&&v<=1000000000;
const text = v => typeof v==='string'&&v.trim().length>0&&v.trim().length<=200;
async function fields(body,storeId,creating){
 const out={};
 for(const k of ['name','sku','barcode']) if(body[k]!==undefined){if(!text(body[k]))throw fail(400,`Invalid ${k}`);out[k]=body[k].trim();}
 if(creating){if(!out.name||!out.sku)throw fail(400,'Name and SKU required');out.barcode ||= 'SF'+randomBytes(8).toString('hex').toUpperCase();}
 if(out.barcode&&!/^[\x20-\x7E]{1,64}$/.test(out.barcode))throw fail(400,'Barcode must contain 1–64 printable ASCII characters');
 for(const k of ['pricePaise','costPaise','lowStockThreshold']) if(body[k]!==undefined){if(!integer(body[k]))throw fail(400,`Invalid ${k}`);out[k]=body[k];}
 if(creating&&(!integer(out.pricePaise)||!integer(out.costPaise)))throw fail(400,'Price and cost in integer paise required');
 for(const [k,Model] of [['categoryId',Category],['supplierId',Supplier]]) if(body[k]!==undefined){if(body[k]===null){out[k]=null;continue;}if(!id(body[k])||!await Model.exists({_id:body[k],storeId,...(k==='supplierId'?{active:true}:{})}))throw fail(400,`Invalid ${k}`);out[k]=body[k];}
 return out;
}
router.get('/',wrap(async(req,res)=>{const filter={...scope(req),active:true};if(req.query.q){if(typeof req.query.q!=='string'||req.query.q.length>100)throw fail(400,'Invalid search');const regex=new RegExp(req.query.q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i');filter.$or=['name','sku','barcode'].map(k=>({[k]:regex}));}if(req.query.lowStock==='true')filter.$expr={$lte:['$stock','$lowStockThreshold']};const page=Number(req.query.page||1);if(!integer(page,1)||page>10000)throw fail(400,'Invalid page');const [items,total]=await Promise.all([Product.find(filter).sort({name:1,_id:1}).skip((page-1)*100).limit(100).lean(),Product.countDocuments(filter)]);res.json({items,total,page});}));
router.get('/barcode/:barcode',wrap(async(req,res)=>{const product=await Product.findOne({...scope(req),active:true,barcode:req.params.barcode});if(!product)throw fail(404,'Product not found');res.json(product);}));
router.post('/',manage,wrap(async(req,res)=>{const storeId=req.user.storeId;const data=await fields(req.body,storeId,true);const stock=req.body.stock??0;if(!integer(stock))throw fail(400,'Invalid opening stock');let product;await mongoose.connection.transaction(async session=>{[product]=await Product.create([{...data,storeId,stock}],{session});if(stock)await StockMovement.create([{storeId,productId:product._id,userId:req.user._id,type:'opening',quantityDelta:stock,stockAfter:stock,reason:'Opening inventory'}],{session});});res.status(201).json(product);}));
router.patch('/:id',manage,wrap(async(req,res)=>{if(!id(req.params.id))throw fail(400,'Invalid ID');if('stock' in req.body)throw fail(400,'Use stock adjustment endpoint');const data=await fields(req.body,req.user.storeId,false);if(!Object.keys(data).length)throw fail(400,'No editable fields');const product=await Product.findOneAndUpdate({...scope(req),_id:req.params.id,active:true},{$set:data},{new:true,runValidators:true});if(!product)throw fail(404,'Product not found');res.json(product);}));
router.post('/:id/stock',manage,wrap(async(req,res)=>{const {quantityDelta,reason}=req.body;if(!id(req.params.id)||!Number.isSafeInteger(quantityDelta)||!quantityDelta||Math.abs(quantityDelta)>1000000000||!text(reason))throw fail(400,'Valid quantity delta and reason required');let product;await mongoose.connection.transaction(async session=>{product=await Product.findOneAndUpdate({...scope(req),_id:req.params.id,active:true,stock:{$gte:Math.max(0,-quantityDelta),$lte:1000000000-Math.max(0,quantityDelta)}},{$inc:{stock:quantityDelta}},{new:true,session});if(!product)throw fail(409,'Product unavailable or stock adjustment exceeds limits');await StockMovement.create([{...scope(req),productId:product._id,userId:req.user._id,type:'adjustment',quantityDelta,stockAfter:product.stock,reason:reason.trim()}],{session});});res.json(product);}));
router.get('/:id/movements',manage,wrap(async(req,res)=>{if(!id(req.params.id))throw fail(400,'Invalid ID');res.json(await StockMovement.find({...scope(req),productId:req.params.id}).sort({createdAt:-1}).limit(100));}));
router.delete('/:id',authorize('admin'),wrap(async(req,res)=>{if(!id(req.params.id))throw fail(400,'Invalid ID');const product=await Product.findOneAndUpdate({...scope(req),_id:req.params.id,active:true,stock:0},{$set:{active:false}},{new:true});if(!product)throw fail(409,'Product must exist and have zero stock before archiving');res.json({message:'Product archived'});}));
module.exports=router;
