const jwt = require('jsonwebtoken');
const {User, Store} = require('../models');
async function authenticate(req,res,next){
 try {
 const token = /^Bearer (\S+)$/.exec(req.headers.authorization || '')?.[1] || /(?:^|;\s*)stockflow_session=([^;]+)/.exec(req.headers.cookie || '')?.[1];
 if(!token) return res.status(401).json({message:'Authentication required'});
 let claims; try { claims=jwt.verify(token,process.env.JWT_SECRET,{algorithms:['HS256'],issuer:'stockflow',audience:'stockflow-api'}); } catch {return res.status(401).json({message:'Invalid or expired token'});}
 const user=await User.findById(claims.sub);
 if(!user?.active || !await Store.exists({_id:user.storeId,active:true})) return res.status(401).json({message:'Account unavailable'});
 if ((claims.sv ?? 0) !== (user.sessionVersion ?? 0)) return res.status(401).json({message:'Session revoked; sign in again'});
 req.user=user; next();
 } catch(err){next(err);}
}
const authorize=(...roles)=>(req,res,next)=>req.user && roles.includes(req.user.role)?next():res.status(403).json({message:'Permission denied'});
module.exports={authenticate,authorize};
