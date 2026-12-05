const router=require('express').Router();
const {Store}=require('../models');
const {authenticate,authorize}=require('../middleware/auth');
router.use(authenticate);
const fields=['name','address','phone','email','gstin','invoiceFooter'];
const view=s=>Object.fromEntries(fields.map(k=>[k,s[k]||'']));
router.get('/',async(req,res,next)=>{try{const s=await Store.findById(req.user.storeId);if(!s)return res.status(404).json({message:'Store not found'});res.json(view(s));}catch(e){next(e);}});
router.patch('/',authorize('admin'),async(req,res,next)=>{try{const update={};for(const k of fields){if(!Object.hasOwn(req.body||{},k))continue;const v=req.body[k];if(typeof v!=='string'||v.trim().length>200)return res.status(400).json({message:`Invalid ${k}`});update[k]=v.trim();}if(update.name==='')return res.status(400).json({message:'Store name is required'});if(update.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(update.email))return res.status(400).json({message:'Invalid email'});if(update.gstin){update.gstin=update.gstin.toUpperCase();if(!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(update.gstin))return res.status(400).json({message:'Invalid GSTIN format'});}const s=await Store.findOneAndUpdate({_id:req.user.storeId,active:true},{$set:update},{returnDocument:'after',runValidators:true});if(!s)return res.status(404).json({message:'Store not found'});res.json(view(s));}catch(e){next(e);}});
module.exports=router;
