const phoneKey=require('../utils/customerPhone');
const {authenticate,authorize}=require('../middleware/auth');
const mongoose=require('mongoose');
module.exports=function(Model, supplier=false){
 const router=require('express').Router();
 router.use(authenticate,authorize(...(supplier?['admin','manager']:['admin','manager','cashier'])));
 const {Sale}=require('../models');
 const scope=req=>({storeId:req.user.storeId});
 if(!supplier){
 router.get('/directory',async(req,res)=>{const status=req.query.status;const filter={...scope(req),...(status==='all'?{}:{active:status!=='inactive'})};const q=String(req.query.q||'').slice(0,200).trim();if(q){const literal=q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');filter.$or=['name','phone','email'].map(k=>({[k]:{$regex:literal,$options:'i'}}));}const page=Math.max(1,Math.min(100000,parseInt(req.query.page)||1));res.json({items:await Model.find(filter).sort({name:1,_id:1}).skip((page-1)*50).limit(50),total:await Model.countDocuments(filter)});});
 router.get('/:id/history',async(req,res)=>{if(!mongoose.isValidObjectId(req.params.id))return res.status(400).json({message:'Invalid ID'});const customer=await Model.findOne({...scope(req),_id:req.params.id});if(!customer)return res.status(404).json({message:'Not found'});const filter={...scope(req),customerId:customer._id};const [stats]=await Sale.aggregate([{$match:filter},{$group:{_id:null,totalSpent:{$sum:'$totalPaise'},count:{$sum:1},lastPurchase:{$max:'$createdAt'}}}]);const page=Math.max(1,Math.min(100000,parseInt(req.query.page)||1));res.json({customer,stats:stats||{totalSpent:0,count:0,lastPurchase:null},sales:await Sale.find(filter).sort({createdAt:-1,_id:-1}).skip((page-1)*25).limit(25)});});
 router.post('/:id/restore',authorize('admin','manager'),async(req,res)=>{if(!mongoose.isValidObjectId(req.params.id))return res.status(400).json({message:'Invalid ID'});const doc=await Model.findOneAndUpdate({...scope(req),_id:req.params.id,active:false},{$set:{active:true}},{returnDocument:'after'});return doc?res.json(doc):res.status(404).json({message:'Not found'});});
 }
 async function checkPhone(req,data,id){if(supplier||!('phone' in data))return true;if(!data.phone){data.phoneKey=undefined;return true;}data.phoneKey=phoneKey(data.phone);return !await Model.exists({...scope(req),phoneKey:data.phoneKey,...(id?{_id:{$ne:id}}:{})});}
 const fields=['name','phone','email','address',...(supplier?['company']:[])];
 function payload(body,create){const out={};for(const k of fields){if(body[k]!==undefined){if(typeof body[k]!=='string'||body[k].trim().length>200)throw Object.assign(new Error('Invalid '+k),{status:400});out[k]=body[k].trim();}}if((create||'name' in out)&&!out.name)throw Object.assign(new Error('Name required'),{status:400});return out;}
 router.get('/',async(req,res)=>res.json(await Model.find({storeId:req.user.storeId,active:true}).sort({name:1}).limit(1000)));
 router.post('/',async(req,res)=>{const data=payload(req.body,true);if(!await checkPhone(req,data))return res.status(409).json({message:'Phone already registered'});res.status(201).json(await Model.create({...data,storeId:req.user.storeId}));});
 router.patch('/:id',async(req,res)=>{if(!mongoose.isValidObjectId(req.params.id))return res.status(400).json({message:'Invalid ID'});const data=payload(req.body,false);if(!await checkPhone(req,data,req.params.id))return res.status(409).json({message:'Phone already registered'});const doc=await Model.findOneAndUpdate({_id:req.params.id,storeId:req.user.storeId,active:true},{$set:data,...(!supplier&&data.phone===''?{$unset:{phoneKey:1}}:{})},{returnDocument:'after',runValidators:true});return doc?res.json(doc):res.status(404).json({message:'Not found'});});
 router.delete('/:id',authorize('admin','manager'),async(req,res)=>{if(!mongoose.isValidObjectId(req.params.id))return res.status(400).json({message:'Invalid ID'});const doc=await Model.findOneAndUpdate({_id:req.params.id,storeId:req.user.storeId,active:true},{$set:{active:false}});return doc?res.json({message:'Archived'}):res.status(404).json({message:'Not found'});});
 return router;
};
