const router=require('express').Router();
const {Product,Sale}=require('../models');
const {authenticate,authorize}=require('../middleware/auth');
router.use(authenticate,authorize('admin','manager'));
router.get('/summary',async(req,res)=>{
 const storeId=req.user.storeId;
 const [inventory,sales,top,daily]=await Promise.all([
 Product.aggregate([{$match:{storeId,active:true}},{$group:{_id:null,products:{$sum:1},units:{$sum:'$stock'},inventoryValuePaise:{$sum:{$multiply:['$stock','$costPaise']}},lowStock:{$sum:{$cond:[{$lte:['$stock','$lowStockThreshold']},1,0]}}}}]),
 Sale.aggregate([{$match:{storeId}},{$group:{_id:null,revenuePaise:{$sum:'$totalPaise'},transactions:{$sum:1}}}]),
 Sale.aggregate([{$match:{storeId}},{$unwind:'$items'},{$group:{_id:'$items.productId',name:{$last:'$items.name'},units:{$sum:'$items.quantity'},grossPaise:{$sum:'$items.lineTotalPaise'}}},{$sort:{units:-1}},{$limit:10}]),
 Sale.aggregate([{$match:{storeId,createdAt:{$gte:new Date(Date.now()-30*86400000)}}},{$group:{_id:{$dateToString:{format:'%Y-%m-%d',date:'$createdAt',timezone:'Asia/Kolkata'}},revenuePaise:{$sum:'$totalPaise'},transactions:{$sum:1}}},{$sort:{_id:1}}])]);
 res.json({inventory:inventory[0]||{products:0,units:0,inventoryValuePaise:0,lowStock:0},sales:sales[0]||{revenuePaise:0,transactions:0},topProducts:top,dailySales:daily});
});
router.get('/analytics',async(req,res,next)=>{try{
 const {start,end}=req.query;
 const valid=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
 if(!valid(start)||!valid(end)||start>end)return res.status(400).json({message:'Invalid date range'});
 const from=new Date(start+'T00:00:00+05:30'),to=new Date(new Date(end+'T00:00:00+05:30').getTime()+86400000);
 if(to-from>366*86400000)return res.status(400).json({message:'Select at most 366 days'});
 const storeId=req.user.storeId,match={storeId,createdAt:{$gte:from,$lt:to}};
 const [result,inventory,stock]=await Promise.all([
 Sale.aggregate([{$match:match},{$facet:{
 totals:[{$group:{_id:null,revenuePaise:{$sum:'$totalPaise'},netPaise:{$sum:{$subtract:['$subtotalPaise','$discountPaise']}},taxPaise:{$sum:'$taxPaise'},discountPaise:{$sum:'$discountPaise'},transactions:{$sum:1}}}],
 daily:[{$group:{_id:{$dateToString:{format:'%Y-%m-%d',date:'$createdAt',timezone:'Asia/Kolkata'}},revenuePaise:{$sum:'$totalPaise'},transactions:{$sum:1}}},{$sort:{_id:1}}],
 payments:[{$group:{_id:'$paymentMethod',revenuePaise:{$sum:'$totalPaise'},transactions:{$sum:1}}}],
 products:[{$unwind:'$items'},{$group:{_id:'$items.productId',name:{$last:'$items.name'},units:{$sum:'$items.quantity'},grossPaise:{$sum:'$items.lineTotalPaise'}}},{$sort:{units:-1}},{$limit:20}],
 staff:[{$group:{_id:'$cashierId',revenuePaise:{$sum:'$totalPaise'},transactions:{$sum:1}}},{$lookup:{from:'users',localField:'_id',foreignField:'_id',as:'user',pipeline:[{$match:{storeId}},{$project:{name:1}}]}},{$project:{name:{$ifNull:[{$arrayElemAt:['$user.name',0]},'Unknown employee']},revenuePaise:1,transactions:1}},{$sort:{revenuePaise:-1}}]
 }}]),
 Product.aggregate([{$match:{storeId,active:true}},{$group:{_id:null,products:{$sum:1},units:{$sum:'$stock'},inventoryValuePaise:{$sum:{$multiply:['$stock','$costPaise']}},lowStock:{$sum:{$cond:[{$lte:['$stock','$lowStockThreshold']},1,0]}}}}]),
 Product.find({storeId,active:true}).select('name sku stock costPaise pricePaise lowStockThreshold').sort({name:1,_id:1}).limit(10001).lean()]);
 const r=result[0];res.json({...r,totals:r.totals[0]||{revenuePaise:0,netPaise:0,taxPaise:0,discountPaise:0,transactions:0},inventory:inventory[0]||{products:0,units:0,inventoryValuePaise:0,lowStock:0},stock:stock.slice(0,10000),stockTruncated:stock.length>10000});
 }catch(e){next(e);}});
module.exports=router;
