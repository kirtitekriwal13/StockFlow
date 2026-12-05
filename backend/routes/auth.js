const router=require('express').Router();
const bcrypt=require('bcryptjs');
const jwt=require('jsonwebtoken');
const {rateLimit}=require('express-rate-limit');
const {User,Store}=require('../models');
const {authenticate,authorize}=require('../middleware/auth');
const profile=u=>({id:u.id,name:u.name,email:u.email,role:u.role,storeId:u.storeId});
router.post('/register',rateLimit({windowMs:60*60*1000,limit:10, message:{message:'Too many registration attempts. Try again later.'}}),async(req,res,next)=>{
 const {name,storeName,email,password}=req.body||{};
 if(![name,storeName,email,password].every(v=>typeof v==='string')||!name.trim()||name.trim().length>200||!storeName.trim()||storeName.trim().length>200||email.length>200||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email.trim())||password.length<12||Buffer.byteLength(password)>72) return res.status(400).json({message:'Enter valid names, email and a password of at least 12 characters (maximum 72 bytes).'});
 const normalized=email.trim().toLowerCase();
 let session;
 try {
 const passwordHash=await bcrypt.hash(password,12);
 session=await User.startSession();
 await session.withTransaction(async()=>{
 const [store]=await Store.create([{name:storeName.trim(),email:normalized}],{session});
 await User.create([{name:name.trim(),email:normalized,passwordHash,role:'admin',storeId:store._id}],{session});
 });
 return res.status(201).json({message:'Workspace created. Sign in to continue.'});
 }catch(err){if(err.code===11000)return res.status(409).json({message:'An account with this email already exists.'});next(err);}finally{if(session)await session.endSession();}
});
router.post('/login',rateLimit({windowMs:15*60*1000,limit:20}),async(req,res,next)=>{
 try {
 const {email,password}=req.body||{};
 if(typeof email!=='string'||typeof password!=='string'||email.length>254||Buffer.byteLength(password)>72) return res.status(400).json({message:'Invalid credentials format'});
 const user=await User.findOne({email:email.trim().toLowerCase(),active:true}).select('+passwordHash');
 if(!user||!await bcrypt.compare(password,user.passwordHash)||!await Store.exists({_id:user.storeId,active:true})) return res.status(401).json({message:'Invalid email or password'});
 await User.updateOne({_id:user._id},{$set:{lastLoginAt:new Date()}});
 const token=jwt.sign({sv:user.sessionVersion ?? 0},process.env.JWT_SECRET,{subject:user.id,expiresIn:'8h',algorithm:'HS256',issuer:'stockflow',audience:'stockflow-api'});
 res.cookie('stockflow_session',token,{httpOnly:true,sameSite:'strict',secure:process.env.NODE_ENV==='production',maxAge:8*60*60*1000,path:'/api'});
 res.json({token,user:profile(user)});
 }catch(err){next(err);}
});
router.post('/logout',(req,res)=>{res.clearCookie('stockflow_session',{httpOnly:true,sameSite:'strict',secure:process.env.NODE_ENV==='production',path:'/api'});res.json({message:'Signed out'});});
router.get('/me',authenticate,(req,res)=>res.json({user:profile(req.user)}));
router.get('/admin-check',authenticate,authorize('admin'),(req,res)=>res.json({message:'Admin access granted'}));
module.exports=router;
