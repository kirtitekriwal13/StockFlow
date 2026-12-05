const router=require('express').Router();
const {Category}=require('../models');
const {authenticate,authorize}=require('../middleware/auth');
router.use(authenticate);
router.get('/',async(req,res,next)=>{try{res.json(await Category.find({storeId:req.user.storeId}).sort({name:1}));}catch(e){next(e);}});
router.post('/',authorize('admin','manager'),async(req,res,next)=>{try{const name=req.body.name;if(typeof name!=='string'||!name.trim()||name.trim().length>200)return res.status(400).json({message:'Invalid category name'});res.status(201).json(await Category.create({storeId:req.user.storeId,name:name.trim()}));}catch(e){if(e.code===11000)return res.status(409).json({message:'Category already exists'});next(e);}});
module.exports=router;
