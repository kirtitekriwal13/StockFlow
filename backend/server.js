require('dotenv').config();
const express=require('express');
const mongoose=require('mongoose');
const cors=require('cors');
const helmet=require('helmet');
const path=require('node:path');
const fs=require('node:fs');
const app=express();
if(process.env.TRUST_PROXY_HOPS) app.set('trust proxy',Number(process.env.TRUST_PROXY_HOPS));
app.use(helmet());
const frontendOrigin=process.env.FRONTEND_ORIGIN||'http://localhost:5173';
app.use(cors({origin:frontendOrigin,credentials:true}));
app.use((req,res,next)=>{if(!['GET','HEAD','OPTIONS'].includes(req.method)){const origin=req.headers.origin;const hasSession=/(?:^|;\s*)stockflow_session=/.test(req.headers.cookie||'');if((origin&&origin!==frontendOrigin)||(hasSession&&origin!==frontendOrigin))return res.status(403).json({message:'Untrusted request origin'});}next();});
app.use(express.json({limit:'100kb'}));
app.get('/api/health',(req,res)=>{const connected=mongoose.connection.readyState===1;res.status(connected?200:503).json({application:'StockFlow',status:connected?'healthy':'unavailable',database:connected?'Connected':'Disconnected'});});
app.use('/api/auth',require('./routes/auth'));
app.use('/api/products',require('./routes/products'));
app.use('/api/categories',require('./routes/categories'));
app.use('/api/sales',require('./routes/sales'));
app.use('/api/suppliers',require('./routes/contacts')(require('./models').Supplier,true));
app.use('/api/customers',require('./routes/contacts')(require('./models').Customer));
app.use('/api/reports',require('./routes/reports'));
app.use('/api/settings',require('./routes/settings'));
app.use('/api/users',require('./routes/users'));
app.use('/api',(req,res)=>res.status(404).json({message:'API endpoint not found'}));
if(process.env.NODE_ENV==='production'){
 const dist=path.resolve(__dirname,'../frontend/dist');
 if(!fs.existsSync(path.join(dist,'index.html'))) throw new Error('Build frontend before starting production server');
 app.use(express.static(dist));
 app.get('/{*path}',(req,res)=>res.sendFile(path.join(dist,'index.html')));
}
app.use((err,req,res,next)=>{console.error('Request failed:',err.name);res.status(err.status===400?400:500).json({message:err.status===400?(err.message==='Invalid phone number'?'Invalid phone number':'Invalid request'):'Internal server error'});});
async function start(){try{if(process.env.NODE_ENV==='production'&&!process.env.FRONTEND_ORIGIN?.startsWith('https://'))throw Error('Set FRONTEND_ORIGIN to the public HTTPS origin');if(!process.env.JWT_SECRET||process.env.JWT_SECRET.length<32)throw Error('Set a strong JWT_SECRET in .env');await mongoose.connect(process.env.MONGODB_URI);await Promise.all(Object.values(require('./models')).map(model=>model.init()));console.log('MongoDB connected successfully!');app.listen(process.env.PORT||5000,()=>console.log(`StockFlow server running on port ${process.env.PORT||5000}`));}catch(e){console.error('Startup failed:',e.message);process.exit(1);}}
start();
