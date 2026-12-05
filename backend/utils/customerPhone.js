function phoneKey(value){if(typeof value!=='string'||!/^\+?[0-9 ()-]+$/.test(value.trim()))throw Object.assign(new Error('Invalid phone number'),{status:400});let n=value.replace(/\D/g,'');if(n.length===12&&n.startsWith('91'))n=n.slice(2);if(!/^\d{7,15}$/.test(n))throw Object.assign(new Error('Invalid phone number'),{status:400});return n;}
module.exports=phoneKey;
