const mongoose = require('mongoose');
const { Schema } = mongoose;
const ref = (model, required = true) => ({ type: Schema.Types.ObjectId, ref: model, required });
const text = (required = true) => ({ type: String, trim: true, required, maxlength: 200 });
const integer = (min = 0) => ({ type: Number, required: true, min, validate: Number.isSafeInteger });

const schema = new Schema({
    name: text(),
    email: {type:String,
    required:true,
    trim:true,
    lowercase:true,
    unique:true},
    passwordHash: {type:String,
    required:true,
    select:false},
    role: {type:String,
    enum:['admin','manager','cashier'],
    required:true},
    storeId: ref('Store'),
    sessionVersion: {type:Number, default:0, min:0},
    lastLoginAt: Date,
    active: {type:Boolean,
    default:true}
}, { timestamps: true });

module.exports = mongoose.model('User', schema);
