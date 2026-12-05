require('dotenv').config();
const mongoose=require('mongoose');
const bcrypt=require('bcryptjs');
const {Store,User}=require('../models');
async function main(){
 const email=process.env.ADMIN_EMAIL?.trim().toLowerCase(), password=process.env.ADMIN_PASSWORD;
 if(!email||!/^\S+@\S+\.\S+$/.test(email)||!password||password.length<12||Buffer.byteLength(password)>72) throw Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (12+ characters, max 72 bytes) in .env');
 await mongoose.connect(process.env.MONGODB_URI);
 await User.init();
 if(await User.exists({email})) throw Error('Email already exists; no account changed');
 const store=await Store.create({name:'StockFlow Demo Store'});
 try {await User.create({name:'Store Administrator',email,passwordHash:await bcrypt.hash(password,12),role:'admin',storeId:store._id});} catch(e){await Store.deleteOne({_id:store._id});throw e;}
 console.log('Demo store and administrator created successfully');
}
main().catch(e=>{console.error('Seed failed:',e.message);process.exitCode=1;}).finally(()=>mongoose.disconnect());
