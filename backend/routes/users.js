const router=require('express').Router();
const bcrypt=require('bcryptjs');
const {User}=require('../models');
const {authenticate,authorize}=require('../middleware/auth');
router.use(authenticate,authorize('admin'));
router.get('/',async(req,res)=>res.json(await User.find({storeId:req.user.storeId}).select('name email role active lastLoginAt').sort({name:1})));
router.post('/',async(req,res)=>{const {name,email,password,role}=req.body;if(typeof name!=='string'||!name.trim()||name.length>200||typeof email!=='string'||email.length>200||!/^\S+@\S+\.\S+$/.test(email)||typeof password!=='string'||password.length<12||Buffer.byteLength(password)>72||!['manager','cashier'].includes(role))return res.status(400).json({message:'Invalid user details'});try{const u=await User.create({name,email,passwordHash:await bcrypt.hash(password,12),role,storeId:req.user.storeId});res.status(201).json({_id:u._id,name:u.name,email:u.email,role:u.role,active:u.active});}catch(e){if(e.code===11000)return res.status(409).json({message:'Email already registered'});throw e;}});
router.patch('/:id',async(req,res)=>{
 const {name,email,role,active,password}=req.body||{};
 if(!/^[a-f0-9]{24}$/i.test(req.params.id))return res.status(400).json({message:'Invalid account ID'});
 const filter={_id:req.params.id,storeId:req.user.storeId,role:{$in:['manager','cashier']}};
 const user=await User.findOne(filter);
 if(!user)return res.status(404).json({message:'Account not found or protected administrator'});
 const set={};
 if(name!==undefined){if(typeof name!=='string'||!name.trim()||name.length>200)return res.status(400).json({message:'Invalid name'});set.name=name.trim();}
 if(email!==undefined){if(typeof email!=='string'||email.length>200||!/^\S+@\S+\.\S+$/.test(email.trim()))return res.status(400).json({message:'Invalid email'});set.email=email.trim().toLowerCase();}
 if(role!==undefined){if(!['manager','cashier'].includes(role))return res.status(400).json({message:'Invalid role'});set.role=role;}
 if(active!==undefined){if(typeof active!=='boolean')return res.status(400).json({message:'Invalid status'});set.active=active;}
 if(password!==undefined){if(typeof password!=='string'||password.length<12||Buffer.byteLength(password)>72)return res.status(400).json({message:'Password must be at least 12 characters and at most 72 bytes'});set.passwordHash=await bcrypt.hash(password,12);}
 if(!Object.keys(set).length)return res.status(400).json({message:'No changes supplied'});
 const revoke=password!==undefined||['role','active','email'].some(k=>k in set&&set[k]!==user[k]);
 try{const updated=await User.findOneAndUpdate(filter,{$set:set,...(revoke?{$inc:{sessionVersion:1}}:{})},{returnDocument:'after',runValidators:true}).select('name email role active lastLoginAt');if(!updated)return res.status(404).json({message:'Account unavailable'});res.json(updated);}catch(e){if(e.code===11000)return res.status(409).json({message:'Email already registered'});throw e;}
});
module.exports=router;
