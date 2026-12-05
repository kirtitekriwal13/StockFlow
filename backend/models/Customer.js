const mongoose = require('mongoose');
const { Schema } = mongoose;
const ref = (model, required = true) => ({ type: Schema.Types.ObjectId, ref: model, required });
const text = (required = true) => ({ type: String, trim: true, required, maxlength: 200 });
const integer = (min = 0) => ({ type: Number, required: true, min, validate: Number.isSafeInteger });

const schema = new Schema({
    storeId: ref('Store'),
    name: text(),
    phone: text(false),
    phoneKey: {type:String},
    email: text(false),
    address: text(false),
    active: {type:Boolean,
    default:true}
}, { timestamps: true });

schema.index({storeId:1,phoneKey:1},{unique:true,partialFilterExpression:{phoneKey:{$type:'string'}}});
module.exports = mongoose.model('Customer', schema);
